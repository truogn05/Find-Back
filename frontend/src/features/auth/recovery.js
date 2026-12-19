import { handle, click } from '../../components/panel-events.js';
import { link } from '../../components/ui.js';
import { accountFrame, passwordField } from './login-page.js';

function renderForgotMarkup() {
    return accountFrame(
        `<h1>Quên mật khẩu</h1>
        <p class="account-description">Khôi phục bằng liên kết qua email chính hoặc mã OTP gửi tới email khôi phục dự phòng.</p>
        <div class="settings-segment recover-segment" role="tablist">
            <button type="button" class="settings-segment-btn recover-segment-btn is-active" data-recover-mode="primary">Email chính</button>
            <button type="button" class="settings-segment-btn recover-segment-btn" data-recover-mode="backup">Email khôi phục (OTP)</button>
        </div>
        <form class="account-form" id="forgot-primary-form">
            <label>Email tài khoản<input name="email" type="email" required maxlength="254" autocomplete="email" placeholder="name@example.com"></label>
            <button type="submit" class="primary account-submit">Gửi liên kết đặt lại mật khẩu</button>
        </form>
        <form class="account-form" id="forgot-backup-form" hidden>
            <label>Email khôi phục đã xác minh
                <div class="recovery-inline-row recovery-inline-row--spaced">
                    <input id="forgot-rec-email" name="recoveryEmail" type="email" required maxlength="254" placeholder="backup@example.com" class="recovery-inline-input">
                    <button type="button" class="secondary" id="forgot-send-rec-otp">Gửi OTP</button>
                </div>
            </label>
            <p class="auth-hint" id="forgot-rec-hint" hidden></p>
            <label>Mã OTP 6 chữ số<input name="otp" inputmode="numeric" pattern="\\d{6}" maxlength="6" required placeholder="Nhập 6 chữ số"></label>
            ${passwordField('password', 'Mật khẩu mới', 'new-password')}
            ${passwordField('confirmPassword', 'Xác nhận mật khẩu mới', 'new-password')}
            <button type="submit" class="primary account-submit">Đổi mật khẩu mới</button>
        </form>
        <p class="account-switch">${link('/login', 'Quay lại đăng nhập')}</p>`,
        'login'
    );
}

function bindForgotInteractions(root, ctx) {
    const { post, toast, nav } = ctx;
    const primaryForm = root.querySelector('#forgot-primary-form');
    const backupForm = root.querySelector('#forgot-backup-form');
    const sendRecOtpBtn = root.querySelector('#forgot-send-rec-otp');
    const recEmailInput = root.querySelector('#forgot-rec-email');
    const recHint = root.querySelector('#forgot-rec-hint');

    root.addEventListener('click', (ev) => {
        const modeBtn = ev.target.closest('[data-recover-mode]');
        if (!modeBtn) return;
        const isBackup = modeBtn.dataset.recoverMode === 'backup';
        for (const b of root.querySelectorAll('[data-recover-mode]')) {
            b.classList.toggle('is-active', b === modeBtn);
        }
        if (primaryForm) primaryForm.hidden = isBackup;
        if (backupForm) backupForm.hidden = !isBackup;
    });

    sendRecOtpBtn?.addEventListener('click', async () => {
        const email = (recEmailInput?.value || '').trim().toLowerCase();
        if (!email || !/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) {
            toast('Vui lòng nhập email khôi phục hợp lệ.');
            recEmailInput?.focus();
            return;
        }
        sendRecOtpBtn.disabled = true;
        try {
            const res = await post('/account/password/recovery-otp', { recoveryEmail: email });
            if (recHint) {
                recHint.hidden = false;
                recHint.className = 'auth-hint is-success';
                recHint.textContent = res.devCode
                    ? `Mã OTP thử nghiệm (dev): ${res.devCode}`
                    : `Nếu email khôi phục hợp lệ, mã OTP đã được gửi tới ${email}.`;
            }
            toast('Đã gửi yêu cầu mã OTP.');
        } catch (err) {
            toast(err.message);
        } finally {
            sendRecOtpBtn.disabled = false;
        }
    });

    handle(root, ctx, async (f, b) => {
        if (f.id === 'forgot-backup-form') {
            if (b.password !== b.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
            await post('/account/password/recovery-reset', b);
            toast('Đã đổi mật khẩu. Vui lòng đăng nhập lại.');
            nav('/login', true);
            return;
        }
        await post('/account/password/request', b);
        f.innerHTML =
            '<p role="status">Nếu email thuộc tài khoản hợp lệ, bạn sẽ nhận được liên kết đặt lại mật khẩu. Hãy kiểm tra cả thư rác.</p>';
    });
}

function mountVerifyEmail(root, ctx, code) {
    const { post, toast, nav } = ctx;
    root.innerHTML = accountFrame(
        '<h1>Xác thực email</h1><p>Hoàn tất xác thực địa chỉ email của tài khoản hiện có.</p><button data-v2="verify" class="primary">Xác nhận địa chỉ email</button>'
    );
    click(root, ctx, async () => {
        await post('/account/verify', { token: code });
        toast('Email đã được xác thực.');
        nav('/settings?tab=security');
    });
}

function mountResetPassword(root, ctx, code) {
    const { post, toast, nav } = ctx;
    root.innerHTML = accountFrame(
        `<h1>Đặt lại mật khẩu</h1><p class="account-description">Chọn mật khẩu mới. Liên kết chỉ sử dụng một lần và có hiệu lực 30 phút.</p>
        <form class="account-form">${passwordField('password', 'Mật khẩu mới', 'new-password') + passwordField('confirmPassword', 'Xác nhận mật khẩu', 'new-password')}<button type="submit" class="primary account-submit">Lưu mật khẩu mới</button></form><p class="account-switch">${link('/login', 'Quay lại đăng nhập')}</p>`,
        'login'
    );
    handle(root, ctx, async (_f, b) => {
        if (b.password !== b.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
        await post('/account/password/reset', {
            password: b.password,
            confirmPassword: b.confirmPassword,
            token: code,
        });
        toast('Đã đổi mật khẩu. Vui lòng đăng nhập lại.');
        nav('/login', true);
    });
}

export async function recover(root, ctx, path) {
    const code = location.hash.slice(1);
    if (path === '/verify-email') {
        mountVerifyEmail(root, ctx, code);
        return;
    }
    if (path !== '/forgot-password') {
        mountResetPassword(root, ctx, code);
        return;
    }
    root.innerHTML = renderForgotMarkup();
    bindForgotInteractions(root, ctx);
}
