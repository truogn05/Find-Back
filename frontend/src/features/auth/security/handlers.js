import { handle, click } from '../../../components/panel-events.js';
import { setSession } from '../../../services/api.js';
import { header } from '../../../layouts/header.js';
import { clearSettingsCache, t, writeSettingsCache } from '../../../utils/preferences.js';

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
            toast(t('auth.secTwoFaUpdated'));
        } catch (err) {
            twoFa.checked = !twoFa.checked;
            toast(err.message);
        }
    }, { signal });

    handle(panelRoot, ctx, async (f, b) => {
        if (f.id === 'password') {
            if (b.password !== b.confirmPassword) throw Error(t('auth.pwMismatch'));
            await post('/account/password/change', b);
            pwApi.resetStrength();
            pwApi.closePwModal();
            if (!hasPassword) {
                const nextSettings = { ...s, hasPassword: true };
                writeSettingsCache(ctx.user?.id, { settings: nextSettings });
                toast(t('auth.secPwSet'));
                await remount({ settings: nextSettings, sessions, mfa });
            } else {
                toast(t('auth.secPwUpdated'));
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
            if (b.password !== b.confirmPassword) throw Error(t('auth.pwMismatch'));
            await post('/account/password/recovery-reset', {
                resetToken: activeResetToken,
                password: b.password,
                confirmPassword: b.confirmPassword,
            });
            activeResetToken = '';
            pwApi.closeNewPwModal();
            return toast(t('auth.secPwReset'));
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
            return toast(t('auth.secRecoveryAdded'));
        }
        if (f.id === 'delete-account-form' && !delApi.isConfirmDisabled()) {
            await post('/account/delete-request', {
                password: b.password || '',
                reason: b.reason || t('auth.secDeleteReasonDefault'),
            });
            delApi.closeDeleteDialog();
            clearSettingsCache();
            setSession(null, null);
            ctx.user = null;
            header();
            toast(t('auth.secAccountDeleted'));
            nav('/', true);
        }
    }, { signal });

    click(panelRoot, ctx, async (b) => {
        if (b.dataset.v2 === 'revoke-others') {
            const others = sessions.filter((x) => !x.current);
            if (!others.length) return toast(t('auth.secNoOtherSessions'));
            for (const x of others) await api('/account/sessions/' + x.id, 'DELETE');
            toast(t('auth.secRevokedOthers'));
            await remount(null);
        } else if (b.dataset.v2 === 'mfa-disable') {
            toast(t('auth.secMfaDisableNote'));
        }
    }, { signal });
}
