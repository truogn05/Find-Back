import { esc, link } from '../../components/ui.js';
import { registration } from './registration-state.js';

export function accountFrame(content, mode = '') {
    return `<section class="account-layout">
        <aside class="account-intro">
            <img src="/images/findback-community.svg" alt="Minh họa cộng đồng và vị trí đồ thất lạc" width="550" height="350">
            <h2>Cùng FindBack đưa đồ thất lạc trở về với chủ nhân</h2>
            <p>Tìm kiếm bằng hình ảnh, kết nối qua bản đồ và trao đổi an toàn với cộng đồng.</p>
            <div class="account-values"><span>✓ Kết nối</span><span>✓ Bảo vệ thông tin</span><span>✓ Xác minh bàn giao</span></div>
        </aside>
        <div class="account-card">
            <nav class="account-tabs" aria-label="Tài khoản">
                <a data-nav href="/login" ${mode === 'login' ? 'aria-current="page"' : ''}>Đăng nhập</a>
                <a data-nav href="/register" ${mode === 'register' ? 'aria-current="page"' : ''}>Đăng ký</a>
            </nav>
            <div class="account-content">${content}</div>
        </div>
    </section>`;
}
export function passwordField(name, title, autocomplete, min = 8) {
    return `<label>${title}<span class="password-wrap"><input name="${name}" type="password" required minlength="${min}" maxlength="128" autocomplete="${autocomplete}" placeholder="${title}"><button class="password-toggle" type="button" data-password-toggle aria-label="Hiện mật khẩu" aria-pressed="false">Hiện</button></span></label>`;
}
export function auth(reg) {
    const heading = reg ? 'Tạo tài khoản' : 'Chào mừng trở lại';
    const description = reg
        ? 'Đăng ký để tham gia FindBack. Chúng tôi sẽ gửi mã xác thực đến email của bạn.'
        : 'Đăng nhập để quản lý tin đăng và yêu cầu nhận đồ.';
    return accountFrame(
        `<h1>${heading}</h1><p class="account-description">${description}</p>
        <form class="account-form" data-form="${reg ? 'register' : 'login'}">
            <label>Email<input name="email" type="email" required maxlength="254" autocomplete="email" placeholder="name@example.com"></label>
            ${reg ? `<label>Tên người dùng<input name="username" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9_]{3,30}" autocomplete="username" placeholder="Ví dụ: minh_an"><small>3–30 ký tự, chữ không dấu, số và dấu gạch dưới.</small></label><label>Họ và tên<input name="displayName" required minlength="2" maxlength="80" autocomplete="name" placeholder="Nguyễn Văn An"></label>` : ''}
            ${passwordField('password', 'Mật khẩu', reg ? 'new-password' : 'current-password', reg ? 8 : 1)}
            ${reg ? passwordField('confirmPassword', 'Xác nhận mật khẩu', 'new-password') + '<div id="turnstile-box"></div>' : `<div id="legacy-mfa" hidden><label>Mã xác thực của tài khoản đã bật bảo mật hai bước<input name="mfaCode" autocomplete="one-time-code" maxlength="20" disabled></label></div><div class="account-options"><label class="remember"><input type="checkbox" name="remember"> Ghi nhớ đăng nhập</label>${link('/forgot-password', 'Quên mật khẩu?')}</div>`}
            <p class="account-error" role="alert" hidden></p>
            <button type="submit" class="primary account-submit">${reg ? 'Gửi mã xác thực' : 'Đăng nhập'} <span aria-hidden="true">→</span></button>
        </form>
        ${reg && registration() ? `<p class="account-switch">${link('/register/verify', 'Tiếp tục xác thực email đang chờ')}</p>` : ''}
        <p class="account-switch">${reg ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} ${link(reg ? '/login' : '/register', reg ? 'Đăng nhập' : 'Đăng ký ngay')}</p>`,
        reg ? 'register' : 'login'
    );
}
export function verificationPage() {
    const challenge = registration();
    if (!challenge)
        return accountFrame(
            `<h1>Xác thực email</h1><p>Không có yêu cầu đăng ký đang chờ. Vui lòng đăng ký lại.</p>${link('/register', 'Quay lại đăng ký', 'btn primary')}`,
            'register'
        );
    return accountFrame(
        `<h1>Xác thực email</h1><p class="account-description">Nhập mã 6 chữ số đã gửi đến <strong>${esc(challenge.email)}</strong>. Mã có hiệu lực trong 10 phút.</p>
        <form class="account-form" data-form="register-verify">
            <label>Mã xác thực<input class="otp-input" name="code" type="text" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" minlength="6" autocomplete="one-time-code" required placeholder="000000"></label>
            <p class="account-error" role="alert" hidden></p><button type="submit" class="primary account-submit">Xác thực và tạo tài khoản</button>
        </form>
        <form class="account-form resend-form" data-form="register-resend"><p class="account-error" role="alert" hidden></p><button class="secondary" type="submit" id="resend-code">Gửi lại mã</button></form>
        <p class="account-switch">${link('/register', 'Đổi thông tin đăng ký')}</p>`,
        'register'
    );
}
export function startVerificationTimer() {
    const button = document.querySelector('#resend-code');
    if (!button) return;
    const update = () => {
        const seconds = Math.max(
            0,
            Math.ceil(((registration()?.resendAt || 0) - Date.now()) / 1000)
        );
        button.disabled = seconds > 0 || button.dataset.busy === 'true';
        button.textContent = seconds > 0 ? `Gửi lại mã sau ${seconds} giây` : 'Gửi lại mã';
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
}
