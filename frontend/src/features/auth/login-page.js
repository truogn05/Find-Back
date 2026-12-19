import { esc } from '../../components/ui.js';

const ICONS = {
    shieldCheck:
        '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    mail: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    lock: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
    shield: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>',
    user: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
    at: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8"/></svg>',
    phone: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
    pin: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
    calendar: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>',
    eyeOff: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/></svg>',
};

const REQ_MARK = '<span class="auth-required-mark">*</span>';

function renderSocialFooter(isReg, showSocial) {
    if (!showSocial) return '';
    const prompt = isReg
        ? 'Đã có tài khoản? <a href="/login" data-nav>Đăng nhập ngay</a>'
        : 'Chưa có tài khoản? <a href="/register" data-nav>Đăng ký ngay</a>';
    return `<div class="auth-divider"><span>Hoặc tiếp tục bằng</span></div><div id="google-login"></div><div class="auth-card-footer">${prompt}</div>`;
}

export function accountFrame(content, mode = '', { showSocial = false } = {}) {
    const isReg = mode === 'register' || mode === true;
    const isLogin = mode === 'login' || mode === false;
    return `<section class="account-layout">
        <aside class="account-intro">
            <img src="/images/findback-community.svg" alt="Minh họa cộng đồng và vị trí đồ thất lạc" width="550" height="350">
            <h2>Cùng FindBack đưa đồ thất lạc trở về với chủ nhân</h2>
            <p>Tìm kiếm bằng hình ảnh, kết nối qua bản đồ và trao đổi an toàn với cộng đồng.</p>
            <div class="account-values"><span>✓ Kết nối</span><span>✓ Bảo vệ thông tin</span><span>✓ Xác minh bàn giao</span></div>
        </aside>
        <div class="auth-card">
            <div class="auth-tabs" role="tablist">
                <a href="/login" data-nav role="tab" aria-selected="${isLogin}" class="auth-tab ${isLogin ? 'is-active' : ''}">ĐĂNG NHẬP</a>
                <a href="/register" data-nav role="tab" aria-selected="${isReg}" class="auth-tab ${isReg ? 'is-active' : ''}">ĐĂNG KÝ</a>
            </div>
            <div class="auth-card-body">
                ${content}
                ${renderSocialFooter(isReg, showSocial)}
            </div>
        </div>
    </section>`;
}

export function passwordField(
    name,
    title,
    autocomplete = 'current-password',
    min = 8,
    placeholder = title
) {
    return `<div class="auth-field"><label class="auth-field-label" for="auth-${name}">${title}</label><div class="auth-input-wrap has-trailing"><span class="auth-input-icon">${ICONS.lock}</span><input id="auth-${name}" name="${name}" type="password" required minlength="${min}" maxlength="128" autocomplete="${autocomplete}" placeholder="${placeholder}"><button type="button" class="auth-eye-btn" data-toggle-pw="auth-${name}" aria-label="Hiện hoặc ẩn mật khẩu">${ICONS.eyeOff}</button></div></div>`;
}

function loginFields() {
    return `<div class="auth-card-header"><h1>Chào mừng trở lại</h1><p>Đăng nhập để quản lý tin đăng và yêu cầu nhận đồ.</p></div><form class="auth-form" data-form="login" novalidate><div class="auth-field"><label class="auth-field-label" for="auth-identifier">Email/Username</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.mail}</span><input id="auth-identifier" name="identifier" type="text" required maxlength="254" autocomplete="username" placeholder="Nhập email hoặc tên đăng nhập của bạn"></div></div>${passwordField('password', 'Mật khẩu', 'current-password', 1, 'Nhập mật khẩu')}<div id="mfa-fallback-box"></div><div class="auth-utility-row"><label class="auth-checkbox"><input type="checkbox" name="remember"><span>Ghi nhớ đăng nhập</span></label><a href="/forgot-password" data-nav class="auth-link">Quên mật khẩu?</a></div><p class="account-error" role="alert" hidden></p><button type="submit" class="auth-cta">Đăng nhập</button></form>`;
}

function registerFields() {
    return `<div class="auth-card-header"><h1>Tạo tài khoản mới</h1><p>Xác thực email bằng mã OTP để tiếp tục hoàn tất thông tin tài khoản.</p></div><form class="auth-form" data-form="register" novalidate><div class="auth-field"><label class="auth-field-label" for="auth-reg-email">Email</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.mail}</span><input id="auth-reg-email" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="Nhập email của bạn"></div></div><div class="auth-field"><label class="auth-field-label" for="auth-otp">Mã xác nhận OTP qua email</label><div class="auth-otp-row"><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.shield}</span><input id="auth-otp" name="otpCode" type="text" inputmode="numeric" pattern="\\d{6}" maxlength="6" minlength="6" required autocomplete="one-time-code" placeholder="Nhập mã 6 chữ số OTP"></div><button type="button" class="auth-otp-btn" id="send-register-otp">Gửi mã OTP</button></div><div class="auth-hint" id="otp-status">Nhấn "Gửi mã OTP" để nhận mã xác thực qua email của bạn.</div></div><div id="turnstile-box"></div><p class="account-error" role="alert" hidden></p><button type="submit" class="auth-cta">Tiếp tục</button></form>`;
}

function registerLocationFields(today) {
    return `<div class="onboarding-grid-2">
        <div class="auth-field"><label class="auth-field-label" for="reg-birth">Ngày sinh ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.calendar}</span><input id="reg-birth" name="birthDate" type="date" required max="${today}" value="2000-01-01" autocomplete="bday"></div></div>
        <div class="auth-field"><label class="auth-field-label" for="reg-province-select">Tỉnh / Thành phố ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.pin}</span><select id="reg-province-select" name="provinceId" required><option value="">-- Chọn Tỉnh / Thành phố --</option></select></div></div>
    </div>
    <div class="auth-field ward-picker"><label class="auth-field-label" for="reg-ward-search">Phường / Xã ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.pin}</span><input id="reg-ward-search" type="text" required autocomplete="off" placeholder="Chọn Tỉnh/Thành phố trước…" disabled></div><input type="hidden" name="ward" id="reg-ward-value"><div class="ward-picker-list" id="reg-ward-list" hidden role="listbox" aria-label="Danh sách xã phường"></div></div>`;
}

function registerOptionalFields() {
    return `<div class="onboarding-section-title">Thông tin tùy chọn</div>
    <div class="auth-field"><label class="auth-field-label" for="reg-address-detail">Địa chỉ chi tiết (Tùy chọn)</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.pin}</span><input id="reg-address-detail" name="addressDetail" type="text" maxlength="200" placeholder="Số nhà, tên đường, ngõ/xóm…"></div></div>
    <div class="onboarding-grid-2">
        <div class="auth-field"><label class="auth-field-label" for="reg-gender">Giới tính (Tùy chọn)</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.user}</span><select id="reg-gender" name="gender"><option value="">Chưa chọn</option><option value="MALE">Nam</option><option value="FEMALE">Nữ</option><option value="OTHER">Khác</option></select></div></div>
        <div class="auth-field"><label class="auth-field-label" for="reg-phone">Số điện thoại (Tùy chọn)</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.phone}</span><input id="reg-phone" name="phone" type="tel" maxlength="20" placeholder="Ví dụ: 0912345678"></div></div>
    </div>`;
}

export function registerComplete(email = '') {
    const today = new Date().toISOString().slice(0, 10);
    const suggestedUsername = String(email || '')
        .split('@')[0]
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, '')
        .slice(0, 24);
    const suggestedName = suggestedUsername || '';

    const pwField = passwordField(
        'password',
        'Mật khẩu ' + REQ_MARK,
        'new-password',
        8,
        'Tạo mật khẩu (tối thiểu 8 ký tự)'
    );
    const confirmPwField = passwordField(
        'confirmPassword',
        'Xác nhận mật khẩu ' + REQ_MARK,
        'new-password',
        8,
        'Nhập lại mật khẩu'
    );

    return `<div class="onboarding-wrap"><section class="onboarding-card">
        <div class="onboarding-badge">${ICONS.shieldCheck}<span>Email đã xác thực: ${esc(email)}</span></div>
        <h1>Hoàn tất thông tin tài khoản</h1>
        <p>Thiết lập mật khẩu và thông tin cá nhân để hoàn tất đăng ký tài khoản FindBack.</p>
        <form class="auth-form" data-form="register-complete" novalidate>
            ${pwField}
            ${confirmPwField}
            <div class="onboarding-grid-2">
                <div class="auth-field"><label class="auth-field-label" for="reg-display-name">Tên hiển thị ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.user}</span><input id="reg-display-name" name="displayName" required minlength="2" maxlength="80" value="${esc(suggestedName)}" placeholder="Ví dụ: Nguyễn Minh An"></div></div>
                <div class="auth-field"><label class="auth-field-label" for="reg-username">Tên đăng nhập ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.at}</span><input id="reg-username" name="username" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" value="${esc(suggestedUsername)}" placeholder="Ví dụ: minh.an2026"></div></div>
            </div>
            <div class="auth-hint auth-hint--tight">Tên đăng nhập gồm 3–30 ký tự (a-z, 0-9, ., _, -), dùng thay email khi đăng nhập.</div>
            ${registerLocationFields(today)}
            ${registerOptionalFields()}
            <p class="account-error" role="alert" hidden></p>
            <button type="submit" class="auth-cta">Hoàn tất đăng ký</button>
        </form>
    </section></div>`;
}

export function auth(reg = false) {
    return accountFrame(reg ? registerFields() : loginFields(), reg ? 'register' : 'login', {
        showSocial: true,
    });
}

export function onboarding(u) {
    const suggestedUsername =
        u?.username ||
        String(u?.email || '')
            .split('@')[0]
            .toLowerCase()
            .replace(/[^a-z0-9._-]/g, '')
            .slice(0, 24);
    const suggestedName =
        u?.displayName && u.displayName !== 'Thành viên' ? u.displayName : suggestedUsername || '';
    const g = u?.gender;

    return `<div class="onboarding-wrap"><section class="onboarding-card">
        <div class="onboarding-badge">${ICONS.shieldCheck}<span>Email đã xác thực: ${esc(u?.email || '')}</span></div>
        <h1>Hoàn thiện thông tin tài khoản</h1>
        <p>Điền thông tin cơ bản để cộng đồng nhận diện bạn và hỗ trợ đăng nhập thuận tiện hơn.</p>
        <form class="auth-form" data-form="onboarding" novalidate>
            <div class="auth-field"><label class="auth-field-label" for="ob-display-name">Tên hiển thị ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.user}</span><input id="ob-display-name" name="displayName" required minlength="2" maxlength="80" value="${esc(suggestedName)}" placeholder="Ví dụ: Nguyễn Minh An"></div></div>
            <div class="auth-field"><label class="auth-field-label" for="ob-username">Tên đăng nhập ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.at}</span><input id="ob-username" name="username" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" value="${esc(suggestedUsername)}" placeholder="Ví dụ: minh.an2026"></div><div class="auth-hint">Có thể dùng tên đăng nhập này thay email khi đăng nhập (3–30 ký tự: a-z, 0-9, ., _, -).</div></div>
            <div class="onboarding-section-title">Thông tin tùy chọn</div>
            <div class="onboarding-grid-2">
                <div class="auth-field"><label class="auth-field-label" for="ob-gender">Giới tính (Tùy chọn)</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.user}</span><select id="ob-gender" name="gender"><option value="">Chưa chọn</option><option value="MALE"${g === 'MALE' ? ' selected' : ''}>Nam</option><option value="FEMALE"${g === 'FEMALE' ? ' selected' : ''}>Nữ</option><option value="OTHER"${g === 'OTHER' ? ' selected' : ''}>Khác</option></select></div></div>
                <div class="auth-field"><label class="auth-field-label" for="ob-phone">Số điện thoại (Tùy chọn)</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.phone}</span><input id="ob-phone" name="phone" type="tel" maxlength="20" value="${esc(u?.phone || '')}" placeholder="Ví dụ: 0912345678"></div></div>
            </div>
            <div class="auth-field"><label class="auth-field-label" for="ob-address">Địa chỉ / Khu vực thường hoạt động (Tùy chọn)</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.pin}</span><input id="ob-address" name="address" maxlength="200" value="${esc(u?.address || '')}" placeholder="Ví dụ: Hai Bà Trưng, Hà Nội"></div></div>
            <p class="account-error" role="alert" hidden></p>
            <button type="submit" class="auth-cta">Hoàn tất và bắt đầu</button>
        </form>
        <div class="onboarding-skip-row"><a href="/" data-nav class="auth-link">Bổ sung sau, vào trang chủ</a></div>
    </section></div>`;
}
