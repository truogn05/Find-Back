import { button, date } from '../../../components/panel-events.js';
import { esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { t } from '../../../utils/preferences.js';

export function startCooldown(btn, labelPrefix, seconds, onTickRegister) {
    let left = Number(seconds) || 60;
    btn.disabled = true;
    btn.textContent = `${labelPrefix} (${left}s)`;
    const timer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
            clearInterval(timer);
            btn.disabled = false;
            btn.textContent = labelPrefix;
        } else {
            btn.textContent = `${labelPrefix} (${left}s)`;
        }
    }, 1000);
    onTickRegister(timer);
}

export function renderRecoveryListHtml(recoveryEmails) {
    if (!recoveryEmails.length) {
        return `<p class="recovery-empty-note">${esc(t('sec_recovery_empty'))}</p>`;
    }
    return `<div class="recovery-email-list">${recoveryEmails
        .map(
            (r) => `<div class="recovery-email-item">
                <div class="recovery-email-meta">
                    <strong>${esc(r.email)}</strong>
                    <span class="recovery-badge is-verified">${esc(t('sec_recovery_verified'))}</span>
                </div>
                <button type="button" class="secondary recovery-remove-btn" data-remove-recovery="${esc(r.id)}">Xóa</button>
            </div>`
        )
        .join('')}</div>`;
}

export function renderForgotEmailOptions(userEmail, recoveryEmails) {
    const list = [];
    if (userEmail) list.push(userEmail);
    for (const r of recoveryEmails) {
        if (r?.email && r.email !== userEmail) list.push(r.email);
    }
    return list.map((email) => `<option value="${esc(email)}">${esc(email)}</option>`).join('');
}

function renderSecurityHeader() {
    return `<div class="account-panel">
        <div class="security-row security-row-center">
            <div>
                <h1 class="security-heading">${esc(t('sec_title'))}</h1>
                <p class="account-panel-lead sec-lead-tight">${esc(t('sec_lead'))}</p>
            </div>
            <div class="security-pw-actions">
                <button type="button" class="primary" id="open-pw-change-modal">${esc(t('sec_change_pw_btn'))}</button>
                <button type="button" class="secondary" id="open-pw-forgot-modal">${esc(t('sec_forgot_pw_btn'))}</button>
            </div>
        </div>
    </div>`;
}

function renderRecoverySection(recoveryEmails) {
    const atLimit = recoveryEmails.length >= 3;
    return `<div class="account-panel" id="recovery-email-section">
        <div class="recovery-head">
            <div>
                <h2>${esc(t('sec_recovery_title'))}</h2>
                <p class="account-panel-lead sec-lead-tight">${esc(t('sec_recovery_lead'))}</p>
            </div>
        </div>
        <div class="recovery-stack">
            <div id="recovery-list-box">${renderRecoveryListHtml(recoveryEmails)}</div>
            <div class="recovery-inline-row" id="rec-add-row" ${atLimit ? 'hidden' : ''}>
                <label class="recovery-email-field">
                    <span>${esc(t('sec_recovery_label'))}</span>
                    <input id="rec-email-input" type="email" maxlength="254" placeholder="${esc(t('sec_recovery_ph'))}">
                </label>
                <button type="button" class="primary" id="rec-add-btn">${esc(t('sec_recovery_add_btn'))}</button>
            </div>
            <p class="auth-hint" id="rec-limit-note" ${atLimit ? '' : 'hidden'}>Đã đạt giới hạn tối đa 3 tài khoản khôi phục.</p>
        </div>
    </div>`;
}

function renderTwoFactorAndSessions(s, sessions, mfa) {
    const mfaDisableBtn = mfa.enabled
        ? `<div class="sec-mfa-disable-row">${button('Tắt xác thực hai bước', 'mfa-disable', 'secondary')}</div>`
        : '';
    return `<div class="account-panel">
        <div class="security-list">
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box">${icon('shieldCheck', 'ico-md')}</div>
                    <div><h3>${esc(t('sec_2fa_title'))}</h3><p>${esc(t('sec_2fa_desc'))}</p></div>
                </div>
                <label class="toggle-switch" aria-label="Bật tắt xác thực hai lớp">
                    <input type="checkbox" id="sec-2fa-toggle" ${s.twoFactorEmail !== false ? 'checked' : ''}>
                    <span class="toggle-switch-track"></span>
                </label>
            </div>
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box is-neutral">${icon('monitor', 'ico-md')}</div>
                    <div>
                        <h3>${esc(t('sec_sessions_title'))} (${sessions.length})</h3>
                        <p>${esc(t('sec_sessions_desc'))} · ${date(sessions[0]?.expires_at || new Date())}</p>
                    </div>
                </div>
                ${button(t('sec_revoke_others'), 'revoke-others', 'secondary')}
            </div>
        </div>
        ${mfaDisableBtn}
    </div>
    <div class="account-panel account-danger-panel">
        <div class="security-row">
            <div class="security-row-left">
                <div class="security-icon-box is-danger">${icon('trash', 'ico-md')}</div>
                <div><h3>${esc(t('sec_danger_title'))}</h3><p>${esc(t('sec_danger_lead'))}</p></div>
            </div>
            <button type="button" class="danger" id="open-delete-account-btn">${esc(t('sec_delete_btn'))}</button>
        </div>
    </div>`;
}

function renderPasswordDialogs(hasPassword, pwActionLabel, emailOptionsHtml) {
    const oldPwField = hasPassword
        ? `<label>${esc(t('sec_old_pw'))}<input name="oldPassword" type="password" placeholder="••••••••" required></label>`
        : '<div class="pw-setup-notice"><strong>Tài khoản của bạn chưa thiết lập mật khẩu.</strong><p>Bạn có thể tạo mật khẩu để đăng nhập FindBack bằng email hoặc tên đăng nhập song song với Google.</p></div>';
    return `<dialog id="password-modal" class="password-modal">
        <div class="avatar-picker-head">
            <h2>Mật khẩu tài khoản</h2>
            <button type="button" id="pw-modal-close" class="avatar-picker-close" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
        </div>
        <div class="modal-tabs" role="tablist">
            <button type="button" class="modal-tab-btn is-active" data-pw-tab="change">${esc(pwActionLabel)}</button>
            <button type="button" class="modal-tab-btn" data-pw-tab="forgot">${esc(t('sec_forgot_pw_btn'))}</button>
        </div>
        <form id="password" class="pw-modal-body is-tab pw-form-stack">
            ${oldPwField}
            <div>
                <label>${esc(t('sec_new_pw'))}
                    <div class="pw-field-wrap">
                        <input id="sec-new-pw" name="password" type="password" minlength="8" required placeholder="${esc(t('sec_new_pw_ph'))}">
                        <button type="button" class="pw-toggle-btn" id="sec-toggle-pw" aria-label="Hiện hoặc ẩn mật khẩu">${icon('eye', 'ico-sm')}</button>
                    </div>
                </label>
                <div class="pw-strength">
                    <div class="pw-strength-track"><div class="pw-strength-bar" id="pw-strength-bar"></div></div>
                    <span class="pw-strength-label" id="pw-strength-label">Chưa nhập</span>
                </div>
            </div>
            <label>${esc(t('sec_confirm_pw'))}<input name="confirmPassword" type="password" minlength="8" placeholder="${esc(t('sec_confirm_pw_ph'))}" required></label>
            <div class="avatar-picker-footer sec-modal-footer-auto">
                <button type="button" class="secondary pw-modal-cancel">Hủy</button>
                <button type="submit" class="primary">${esc(pwActionLabel)}</button>
            </div>
        </form>
        <form id="pw-forgot-otp-form" class="pw-modal-body is-tab pw-form-stack" hidden>
            <div class="pw-setup-notice">
                <strong>Khôi phục mật khẩu qua mã xác thực OTP.</strong>
                <p>Chọn email chính hoặc email khôi phục đã xác minh để nhận mã OTP 6 chữ số, sau đó đặt mật khẩu mới.</p>
            </div>
            <label>Chọn email nhận mã xác thực<select id="pw-forgot-email" name="recoveryEmail" required>${emailOptionsHtml}</select></label>
            <div class="recovery-inline-row">
                <label class="recovery-otp-field"><span>Mã xác thực OTP</span><input id="pw-forgot-otp" name="otp" inputmode="numeric" pattern="\\d{6}" maxlength="6" required placeholder="${esc(t('sec_otp_ph'))}"></label>
                <button type="button" class="secondary" id="pw-forgot-send-otp">${esc(t('sec_send_otp'))}</button>
            </div>
            <p class="auth-hint" id="pw-forgot-hint" hidden></p>
            <div class="avatar-picker-footer sec-modal-footer-auto">
                <button type="button" class="secondary pw-modal-cancel">Hủy</button>
                <button type="submit" class="primary">Xác nhận mã</button>
            </div>
        </form>
    </dialog>
    <dialog id="new-password-modal" class="password-modal">
        <div class="avatar-picker-head">
            <h2>Đặt mật khẩu mới</h2>
            <button type="button" id="new-pw-close" class="avatar-picker-close" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
        </div>
        <form id="new-password-form" class="pw-modal-body pw-form-stack">
            <label>${esc(t('sec_new_pw'))}<input name="password" type="password" minlength="8" required placeholder="${esc(t('sec_new_pw_ph'))}"></label>
            <label>${esc(t('sec_confirm_pw'))}<input name="confirmPassword" type="password" minlength="8" required placeholder="${esc(t('sec_confirm_pw_ph'))}"></label>
            <div class="avatar-picker-footer sec-modal-footer-sm">
                <button type="button" id="new-pw-cancel" class="secondary">Hủy</button>
                <button type="submit" class="primary">Lưu mật khẩu mới</button>
            </div>
        </form>
    </dialog>`;
}

function renderRecoveryAndDeleteDialogs(hasPassword) {
    const pwConfirmField = hasPassword
        ? '<label>Mật khẩu hiện tại để xác nhận<input name="password" type="password" required placeholder="Nhập mật khẩu của bạn"></label>'
        : '';
    return `<dialog id="recovery-otp-modal" class="password-modal">
        <div class="avatar-picker-head">
            <h2>Xác nhận tài khoản khôi phục</h2>
            <button type="button" id="rec-modal-close" class="avatar-picker-close" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
        </div>
        <form id="recovery-otp-modal-form" class="pw-modal-body pw-form-stack">
            <p class="account-panel-lead sec-lead-tight">Nhập mã OTP 6 chữ số đã gửi tới <strong id="rec-modal-email"></strong>.</p>
            <p class="auth-hint" id="rec-modal-hint" hidden></p>
            <div class="recovery-inline-row">
                <label class="recovery-otp-field"><span>Mã OTP</span><input id="rec-modal-otp" name="otp" inputmode="numeric" pattern="\\d{6}" maxlength="6" required placeholder="${esc(t('sec_otp_ph'))}"></label>
                <button type="button" class="secondary" id="rec-modal-resend">Gửi lại</button>
            </div>
            <div class="avatar-picker-footer sec-modal-footer-sm">
                <button type="button" id="rec-modal-cancel" class="secondary">Hủy</button>
                <button type="submit" class="primary">Xác nhận thêm</button>
            </div>
        </form>
    </dialog>
    <dialog id="delete-account-dialog" class="delete-warning-dialog">
        <div class="avatar-picker-head">
            <h2>Cảnh báo xóa tài khoản</h2>
            <button type="button" id="delete-dialog-close" class="avatar-picker-close" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
        </div>
        <form id="delete-account-form" class="delete-dialog-body">
            <div class="delete-warning-banner">
                ${icon('alertTriangle', 'ico-md')}
                <div>
                    <strong>Hành động này không thể hoàn tác!</strong>
                    <p>Toàn bộ thông tin định danh (email, tên đăng nhập, số điện thoại, địa chỉ, ảnh đại diện) sẽ bị xóa và tài khoản sẽ bị vô hiệu hóa vĩnh viễn ngay lập tức.</p>
                </div>
            </div>
            ${pwConfirmField}
            <label>Lý do rời FindBack (tùy chọn)<input name="reason" maxlength="500" placeholder="Ví dụ: Không còn nhu cầu sử dụng"></label>
            <p class="delete-countdown-note" id="delete-countdown-note">Vui lòng đọc kỹ cảnh báo. Nút xác nhận sẽ mở khóa sau 10 giây.</p>
            <div class="avatar-picker-footer sec-modal-footer-flush">
                <button type="button" id="delete-dialog-cancel" class="secondary">Hủy</button>
                <button type="submit" id="delete-confirm-btn" class="danger" disabled>Xác nhận xóa (10s)</button>
            </div>
        </form>
    </dialog>`;
}

export function renderSecurityPanelHtml({ s, sessions, mfa, recoveryEmails, userEmail, hasPassword, pwActionLabel }) {
    const emailOptionsHtml = renderForgotEmailOptions(userEmail, recoveryEmails);
    return (
        renderSecurityHeader() +
        renderRecoverySection(recoveryEmails) +
        renderTwoFactorAndSessions(s, sessions, mfa) +
        renderPasswordDialogs(hasPassword, pwActionLabel, emailOptionsHtml) +
        renderRecoveryAndDeleteDialogs(hasPassword)
    );
}
