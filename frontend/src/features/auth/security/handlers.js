import { handle, click } from '../../../components/panel-events.js';
import { setSession } from '../../../services/api.js';
import { header } from '../../../layouts/header.js';
import { clearSettingsCache, writeSettingsCache } from '../../../utils/preferences.js';

export function wireSecurityHandlers(
    panelRoot,
    { ctx, s, sessions, mfa, hasPassword, pwApi, recApi, delApi, setRecoveryEmails, getRecoveryEmails, remount, signal }
) {
    const { post, api, toast, nav } = ctx;
    let activeResetToken = '';

    const twoFa = panelRoot.querySelector('#sec-2fa-toggle');
    twoFa?.addEventListener('change', async () => {
        try {
            const updated = await api('/account/settings', 'PATCH', { twoFactorEmail: twoFa.checked });
            writeSettingsCache(ctx.user?.id, { settings: updated.data });
            toast('Đã cập nhật trạng thái xác thực hai lớp.');
        } catch (err) {
            twoFa.checked = !twoFa.checked;
            toast(err.message);
        }
    }, { signal });

    handle(panelRoot, ctx, async (f, b) => {
        if (f.id === 'password') {
            if (b.password !== b.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
            await post('/account/password/change', b);
            pwApi.resetStrength();
            pwApi.closePwModal();
            if (!hasPassword) {
                const nextSettings = { ...s, hasPassword: true };
                writeSettingsCache(ctx.user?.id, { settings: nextSettings });
                toast('Đã thiết lập mật khẩu thành công.');
                await remount({ settings: nextSettings, sessions, mfa });
            } else {
                toast('Đã cập nhật mật khẩu mới.');
            }
            return;
        }
        if (f.id === 'pw-forgot-otp-form') {
            const res = await post('/account/password/recovery-otp/verify', {
                recoveryEmail: b.recoveryEmail,
                otp: b.otp,
            });
            activeResetToken = res.resetToken;
            pwApi.closePwModal();
            return pwApi.openNewPwModal();
        }
        if (f.id === 'new-password-form') {
            if (b.password !== b.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
            await post('/account/password/recovery-reset', {
                resetToken: activeResetToken,
                password: b.password,
                confirmPassword: b.confirmPassword,
            });
            activeResetToken = '';
            pwApi.closeNewPwModal();
            return toast('Đã đặt lại mật khẩu mới.');
        }
        if (f.id === 'recovery-otp-modal-form') {
            const res = await post('/account/recovery-email/verify', {
                recoveryEmail: recApi.getPendingEmail(),
                otp: b.otp,
            });
            setRecoveryEmails(Array.isArray(res.recoveryEmails) ? res.recoveryEmails : getRecoveryEmails());
            recApi.clearInput();
            recApi.refreshList();
            recApi.closeRecModal();
            return toast('Đã thêm tài khoản khôi phục.');
        }
        if (f.id === 'delete-account-form' && !delApi.isConfirmDisabled()) {
            await post('/account/delete-request', {
                password: b.password || '',
                reason: b.reason || 'Người dùng tự xóa tài khoản',
            });
            delApi.closeDeleteDialog();
            clearSettingsCache();
            setSession(null, null);
            ctx.user = null;
            header();
            toast('Tài khoản của bạn đã được xóa và đăng xuất.');
            nav('/', true);
        }
    }, { signal });

    click(panelRoot, ctx, async (b) => {
        if (b.dataset.v2 === 'revoke-others') {
            const others = sessions.filter((x) => !x.current);
            if (!others.length) return toast('Không có phiên đăng nhập nào khác.');
            for (const x of others) await api('/account/sessions/' + x.id, 'DELETE');
            toast('Đã đăng xuất tất cả thiết bị khác.');
            await remount(null);
        } else if (b.dataset.v2 === 'mfa-disable') {
            toast('Tính năng tắt MFA đang được xử lý tại xác thực hai bước.');
        }
    }, { signal });
}
