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
        return `<p class="recovery-empty-note">${esc(t('settings.secRecoveryEmpty'))}</p>`;
    }
    return `<div class="recovery-email-list">${recoveryEmails
        .map(
            (r) => `<div class="recovery-email-item">
                <div class="recovery-email-meta">
                    <strong>${esc(r.email)}</strong>
                    <span class="recovery-badge is-verified">${esc(t('settings.secRecoveryVerified'))}</span>
                </div>
                <button type="button" class="secondary recovery-remove-btn" data-remove-recovery="${esc(r.id)}">${esc(t('common.delete'))}</button>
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

function renderSecurityHeader(pwActionLabel) {
    return `<div class="account-panel">
        <div class="security-row security-row-center">
            <div>
                <h1 class="security-heading">${esc(t('settings.secTitle'))}</h1>
                <p class="account-panel-lead sec-lead-tight">${esc(t('settings.secLead'))}</p>
            </div>
            <div class="security-pw-actions">
                <button type="button" class="primary" id="open-pw-change-modal">${esc(pwActionLabel)}</button>
                <button type="button" class="secondary" id="open-pw-forgot-modal">${esc(t('settings.secForgotPwBtn'))}</button>
            </div>
        </div>
    </div>`;
}

function renderRecoverySection(recoveryEmails) {
    const atLimit = recoveryEmails.length >= 3;
    return `<div class="account-panel" id="recovery-email-section">
        <div class="recovery-head">
            <div>
                <h2>${esc(t('settings.secRecoveryTitle'))}</h2>
                <p class="account-panel-lead sec-lead-tight">${esc(t('settings.secRecoveryLead'))}</p>
            </div>
        </div>
        <div class="recovery-stack">
            <div id="recovery-list-box">${renderRecoveryListHtml(recoveryEmails)}</div>
            <div class="recovery-inline-row" id="rec-add-row" ${atLimit ? 'hidden' : ''}>
                <label class="recovery-email-field">
                    <span>${esc(t('settings.secRecoveryLabel'))}</span>
                    <input id="rec-email-input" type="email" maxlength="254" placeholder="${esc(t('settings.secRecoveryPh'))}">
                </label>
                <button type="button" class="primary" id="rec-add-btn">${esc(t('settings.secRecoveryAddBtn'))}</button>
            </div>
            <p class="auth-hint" id="rec-limit-note" ${atLimit ? '' : 'hidden'}>${esc(t('settings.secRecoveryLimit'))}</p>
        </div>
    </div>`;
}

function renderTwoFactorAndSessions(s, sessions, mfa) {
    const mfaDisableBtn = mfa.enabled
        ? `<div class="sec-mfa-disable-row">${button(t('settings.secMfaDisable'), 'mfa-disable', 'secondary')}</div>`
        : '';
    return `<div class="account-panel">
        <div class="security-list">
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box">${icon('shieldCheck', 'ico-md')}</div>
                    <div><h3>${esc(t('settings.sec2faTitle'))}</h3><p>${esc(t('settings.sec2faDesc'))}</p></div>
                </div>
                <label class="toggle-switch" aria-label="${esc(t('settings.sec2faAria'))}">
                    <input type="checkbox" id="sec-2fa-toggle" ${s.twoFactorEmail !== false ? 'checked' : ''}>
                    <span class="toggle-switch-track"></span>
                </label>
            </div>
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box is-neutral">${icon('monitor', 'ico-md')}</div>
                    <div>
                        <h3>${esc(t('settings.secSessionsTitle', { count: sessions.length }))}</h3>
                        <p>${esc(t('settings.secSessionsDesc'))} · ${date(sessions[0]?.expires_at || new Date())}</p>
                    </div>
                </div>
                ${button(t('settings.secRevokeOthers'), 'revoke-others', 'secondary')}
            </div>
        </div>
        ${mfaDisableBtn}
    </div>
    <div class="account-panel account-danger-panel">
        <div class="security-row">
            <div class="security-row-left">
                <div class="security-icon-box is-danger">${icon('trash', 'ico-md')}</div>
                <div><h3>${esc(t('settings.secDangerTitle'))}</h3><p>${esc(t('settings.secDangerLead'))}</p></div>
            </div>
            <button type="button" class="danger" id="open-delete-account-btn">${esc(t('settings.secDeleteBtn'))}</button>
        </div>
    </div>`;
}

function renderPasswordDialogs(hasPassword, pwActionLabel, emailOptionsHtml) {
    const oldPwField = hasPassword
        ? `<label>${esc(t('settings.secOldPw'))}<input name="oldPassword" type="password" placeholder="••••••••" required></label>`
        : `<div class="pw-setup-notice"><strong>${esc(t('settings.secNoPwTitle'))}</strong><p>${esc(t('settings.secNoPwDesc'))}</p></div>`;
    return `<dialog id="password-modal" class="password-modal">
        <div class="avatar-picker-head">
            <h2>${esc(t('settings.secPwModalTitle'))}</h2>
            <button type="button" id="pw-modal-close" class="avatar-picker-close" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm')}</button>
        </div>
        <div class="modal-tabs" role="tablist">
            <button type="button" class="modal-tab-btn is-active" data-pw-tab="change">${esc(pwActionLabel)}</button>
            <button type="button" class="modal-tab-btn" data-pw-tab="forgot">${esc(t('settings.secForgotPwBtn'))}</button>
        </div>
        <form id="password" class="pw-modal-body is-tab pw-form-stack">
            ${oldPwField}
            <div>
                <label>${esc(t('settings.secNewPw'))}<div class="pw-field-wrap"><input id="sec-new-pw" name="password" type="password" minlength="8" required placeholder="${esc(t('settings.secNewPwPh'))}"><button type="button" class="pw-toggle-btn" id="sec-toggle-pw" aria-label="${esc(t('settings.secTogglePwAria'))}">${icon('eye', 'ico-sm')}</button></div></label>
                <div class="pw-strength"><div class="pw-strength-track"><div class="pw-strength-bar" id="pw-strength-bar"></div></div><span class="pw-strength-label" id="pw-strength-label">${esc(t('settings.secStrengthEmpty'))}</span></div>
            </div>
            <label>${esc(t('settings.secConfirmPw'))}<input name="confirmPassword" type="password" minlength="8" placeholder="${esc(t('settings.secConfirmPwPh'))}" required></label>
            <div class="avatar-picker-footer sec-modal-footer-auto">
                <button type="button" class="secondary pw-modal-cancel">${esc(t('common.cancel'))}</button>
                <button type="submit" class="primary">${esc(pwActionLabel)}</button>
            </div>
        </form>
        <form id="pw-forgot-otp-form" class="pw-modal-body is-tab pw-form-stack" hidden>
            <div class="pw-setup-notice"><strong>${esc(t('settings.secForgotNoticeTitle'))}</strong><p>${esc(t('settings.secForgotNoticeDesc'))}</p></div>
            <label>${esc(t('settings.secForgotSelectEmail'))}<select id="pw-forgot-email" name="recoveryEmail" required>${emailOptionsHtml}</select></label>
            <div class="recovery-inline-row">
                <label class="recovery-otp-field"><span>${esc(t('settings.secOtpLabel'))}</span><input id="pw-forgot-otp" name="otp" inputmode="numeric" pattern="\\d{6}" maxlength="6" required placeholder="${esc(t('settings.secOtpPh'))}"></label>
                <button type="button" class="secondary" id="pw-forgot-send-otp">${esc(t('settings.secSendOtp'))}</button>
            </div>
            <p class="auth-hint" id="pw-forgot-hint" hidden></p>
            <div class="avatar-picker-footer sec-modal-footer-auto">
                <button type="button" class="secondary pw-modal-cancel">${esc(t('common.cancel'))}</button>
                <button type="submit" class="primary">${esc(t('settings.secVerifyCode'))}</button>
            </div>
        </form>
    </dialog>
    <dialog id="new-password-modal" class="password-modal">
        <div class="avatar-picker-head">
            <h2>${esc(t('settings.secNewPwModalTitle'))}</h2>
            <button type="button" id="new-pw-close" class="avatar-picker-close" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm')}</button>
        </div>
        <form id="new-password-form" class="pw-modal-body pw-form-stack">
            <label>${esc(t('settings.secNewPw'))}<input name="password" type="password" minlength="8" required placeholder="${esc(t('settings.secNewPwPh'))}"></label>
            <label>${esc(t('settings.secConfirmPw'))}<input name="confirmPassword" type="password" minlength="8" required placeholder="${esc(t('settings.secConfirmPwPh'))}"></label>
            <div class="avatar-picker-footer sec-modal-footer-sm">
                <button type="button" id="new-pw-cancel" class="secondary">${esc(t('common.cancel'))}</button>
                <button type="submit" class="primary">${esc(t('settings.secSaveNewPw'))}</button>
            </div>
        </form>
    </dialog>`;
}

function renderRecoveryAndDeleteDialogs(hasPassword) {
    const pwConfirmField = hasPassword
        ? `<label>${esc(t('settings.secDeleteConfirmPw'))}<input name="password" type="password" required placeholder="${esc(t('settings.secDeleteConfirmPwPh'))}"></label>`
        : '';
    return `<dialog id="recovery-otp-modal" class="password-modal">
        <div class="avatar-picker-head">
            <h2>${esc(t('settings.secRecoveryModalTitle'))}</h2>
            <button type="button" id="rec-modal-close" class="avatar-picker-close" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm')}</button>
        </div>
        <form id="recovery-otp-modal-form" class="pw-modal-body pw-form-stack">
            <p class="account-panel-lead sec-lead-tight">${esc(t('settings.secRecoveryModalLead', { email: '' }))}<strong id="rec-modal-email"></strong></p>
            <p class="auth-hint" id="rec-modal-hint" hidden></p>
            <div class="recovery-inline-row">
                <label class="recovery-otp-field"><span>${esc(t('settings.secOtpShortLabel'))}</span><input id="rec-modal-otp" name="otp" inputmode="numeric" pattern="\\d{6}" maxlength="6" required placeholder="${esc(t('settings.secOtpPh'))}"></label>
                <button type="button" class="secondary" id="rec-modal-resend">${esc(t('settings.secResendOtp'))}</button>
            </div>
            <div class="avatar-picker-footer sec-modal-footer-sm">
                <button type="button" id="rec-modal-cancel" class="secondary">${esc(t('common.cancel'))}</button>
                <button type="submit" class="primary">${esc(t('settings.secRecoveryConfirmAdd'))}</button>
            </div>
        </form>
    </dialog>
    <dialog id="delete-account-dialog" class="delete-warning-dialog">
        <div class="avatar-picker-head">
            <h2>${esc(t('settings.secDeleteModalTitle'))}</h2>
            <button type="button" id="delete-dialog-close" class="avatar-picker-close" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm')}</button>
        </div>
        <form id="delete-account-form" class="delete-dialog-body">
            <div class="delete-warning-banner">
                ${icon('alertTriangle', 'ico-md')}
                <div><strong>${esc(t('settings.secDeleteWarnTitle'))}</strong><p>${esc(t('settings.secDeleteWarnDesc'))}</p></div>
            </div>
            ${pwConfirmField}
            <label>${esc(t('settings.secDeleteReason'))}<input name="reason" maxlength="500" placeholder="${esc(t('settings.secDeleteReasonPh'))}"></label>
            <p class="delete-countdown-note" id="delete-countdown-note">${esc(t('settings.secDeleteCountdown', { seconds: 10 }))}</p>
            <div class="avatar-picker-footer sec-modal-footer-flush">
                <button type="button" id="delete-dialog-cancel" class="secondary">${esc(t('common.cancel'))}</button>
                <button type="submit" id="delete-confirm-btn" class="danger" disabled>${esc(t('settings.secDeleteConfirmBtn', { seconds: 10 }))}</button>
            </div>
        </form>
    </dialog>`;
}

export function renderSecurityPanelHtml({ s, sessions, mfa, recoveryEmails, userEmail, hasPassword, pwActionLabel }) {
    const emailOptionsHtml = renderForgotEmailOptions(userEmail, recoveryEmails);
    return (
        renderSecurityHeader(pwActionLabel) +
        renderRecoverySection(recoveryEmails) +
        renderTwoFactorAndSessions(s, sessions, mfa) +
        renderPasswordDialogs(hasPassword, pwActionLabel, emailOptionsHtml) +
        renderRecoveryAndDeleteDialogs(hasPassword)
    );
}
