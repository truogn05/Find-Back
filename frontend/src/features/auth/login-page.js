import { esc } from '../../components/ui.js';
import { icon } from '../../components/icons.js';
import { t } from '../../utils/preferences.js';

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
        ? `${esc(t('auth.hasAccount'))} <a href="/login" data-nav>${esc(t('auth.loginNow'))}</a>`
        : `${esc(t('auth.noAccount'))} <a href="/register" data-nav>${esc(t('auth.registerNow'))}</a>`;
    return `<div class="auth-divider"><span>${esc(t('auth.orContinueWith'))}</span></div><div id="google-login"></div><div class="auth-card-footer">${prompt}</div>`;
}

export function accountFrame(content, mode = '', { showSocial = false } = {}) {
    const isReg = mode === 'register' || mode === true;
    const isLogin = mode === 'login' || mode === false;
    const chk = icon('check', 'ico-xs', '2');
    return `<section class="account-layout">
        <aside class="account-intro">
            <img src="/images/findback-community.svg" alt="${esc(t('auth.introAlt'))}" width="550" height="350">
            <h2>${esc(t('auth.introTitle'))}</h2>
            <p>${esc(t('auth.introDesc'))}</p>
            <div class="account-values"><span>${chk} ${esc(t('auth.valConnect'))}</span><span>${chk} ${esc(t('auth.valPrivacy'))}</span><span>${chk} ${esc(t('auth.valVerify'))}</span></div>
        </aside>
        <div class="auth-card">
            <div class="auth-tabs" role="tablist">
                <a href="/login" data-nav role="tab" aria-selected="${isLogin}" class="auth-tab ${isLogin ? 'is-active' : ''}">${esc(t('auth.tabLogin'))}</a>
                <a href="/register" data-nav role="tab" aria-selected="${isReg}" class="auth-tab ${isReg ? 'is-active' : ''}">${esc(t('auth.tabRegister'))}</a>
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
    return `<div class="auth-field"><label class="auth-field-label" for="auth-${name}">${title}</label><div class="auth-input-wrap has-trailing"><span class="auth-input-icon">${ICONS.lock}</span><input id="auth-${name}" name="${name}" type="password" required minlength="${min}" maxlength="128" autocomplete="${autocomplete}" placeholder="${esc(placeholder)}"><button type="button" class="auth-eye-btn" data-toggle-pw="auth-${name}" aria-label="${esc(t('auth.togglePwAria'))}">${ICONS.eyeOff}</button></div></div>`;
}

function loginFields() {
    return `<div class="auth-card-header"><h1>${esc(t('auth.loginTitle'))}</h1><p>${esc(t('auth.loginSub'))}</p></div><form class="auth-form" data-form="login" novalidate><div class="auth-field"><label class="auth-field-label" for="auth-identifier">${esc(t('auth.identifierLabel'))}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.mail}</span><input id="auth-identifier" name="identifier" type="text" required maxlength="254" autocomplete="username" placeholder="${esc(t('auth.identifierPh'))}"></div></div>${passwordField('password', esc(t('auth.passwordLabel')), 'current-password', 1, t('auth.passwordPh'))}<div id="mfa-fallback-box"></div><div class="auth-utility-row"><label class="auth-checkbox"><input type="checkbox" name="remember"><span>${esc(t('auth.rememberMe'))}</span></label><a href="/forgot-password" data-nav class="auth-link">${esc(t('auth.forgotPassword'))}</a></div><p class="account-error" role="alert" hidden></p><button type="submit" class="auth-cta">${esc(t('auth.loginBtn'))}</button></form>`;
}

function registerFields() {
    return `<div class="auth-card-header"><h1>${esc(t('auth.registerTitle'))}</h1><p>${esc(t('auth.registerSub'))}</p></div><form class="auth-form" data-form="register" novalidate><div class="auth-field"><label class="auth-field-label" for="auth-reg-email">${esc(t('auth.emailLabel'))}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.mail}</span><input id="auth-reg-email" name="email" type="email" required maxlength="254" autocomplete="email" placeholder="${esc(t('auth.emailPh'))}"></div></div><div class="auth-field"><label class="auth-field-label" for="auth-otp">${esc(t('auth.otpLabel'))}</label><div class="auth-otp-row"><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.shield}</span><input id="auth-otp" name="otpCode" type="text" inputmode="numeric" pattern="\\d{6}" maxlength="6" minlength="6" required autocomplete="one-time-code" placeholder="${esc(t('auth.otpPh'))}"></div><button type="button" class="auth-otp-btn" id="send-register-otp">${esc(t('auth.sendOtp'))}</button></div><div class="auth-hint" id="otp-status">${esc(t('auth.otpHintIdle'))}</div></div><div id="turnstile-box"></div><p class="account-error" role="alert" hidden></p><button type="submit" class="auth-cta">${esc(t('auth.continueBtn'))}</button></form>`;
}

function registerLocationFields(today) {
    return `<div class="onboarding-grid-2">
        <div class="auth-field"><label class="auth-field-label" for="reg-birth">${esc(t('auth.birthDateLabel'))} ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.calendar}</span><input id="reg-birth" name="birthDate" type="date" required max="${today}" value="2000-01-01" autocomplete="bday"></div></div>
        <div class="auth-field"><label class="auth-field-label" for="reg-province-select">${esc(t('auth.provinceLabel'))} ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.pin}</span><select id="reg-province-select" name="provinceId" required><option value="">${esc(t('auth.selectProvincePh'))}</option></select></div></div>
    </div>
    <div class="auth-field ward-picker"><label class="auth-field-label" for="reg-ward-search">${esc(t('auth.wardLabel'))} ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.pin}</span><input id="reg-ward-search" type="text" required autocomplete="off" placeholder="${esc(t('auth.wardSelectProvFirst'))}" disabled></div><input type="hidden" name="ward" id="reg-ward-value"><div class="ward-picker-list" id="reg-ward-list" hidden role="listbox" aria-label="${esc(t('auth.wardListAria'))}"></div></div>`;
}

function registerOptionalFields() {
    return `<div class="onboarding-section-title">${esc(t('auth.optionalSection'))}</div>
    <div class="auth-field"><label class="auth-field-label" for="reg-address-detail">${esc(t('auth.addressDetailLabel'))}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.pin}</span><input id="reg-address-detail" name="addressDetail" type="text" maxlength="200" placeholder="${esc(t('auth.addressDetailPh'))}"></div></div>
    <div class="onboarding-grid-2">
        <div class="auth-field"><label class="auth-field-label" for="reg-gender">${esc(t('auth.genderLabel'))}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.user}</span><select id="reg-gender" name="gender"><option value="">${esc(t('auth.genderUnset'))}</option><option value="MALE">${esc(t('auth.genderMale'))}</option><option value="FEMALE">${esc(t('auth.genderFemale'))}</option><option value="OTHER">${esc(t('auth.genderOther'))}</option></select></div></div>
        <div class="auth-field"><label class="auth-field-label" for="reg-phone">${esc(t('auth.phoneLabel'))}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.phone}</span><input id="reg-phone" name="phone" type="tel" maxlength="20" placeholder="${esc(t('auth.phonePh'))}"></div></div>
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
        esc(t('auth.passwordLabel')) + ' ' + REQ_MARK,
        'new-password',
        8,
        t('auth.newPwPh')
    );
    const confirmPwField = passwordField(
        'confirmPassword',
        esc(t('auth.confirmPwLabel')) + ' ' + REQ_MARK,
        'new-password',
        8,
        t('auth.confirmPwPh')
    );

    return `<div class="onboarding-wrap"><section class="onboarding-card">
        <div class="onboarding-badge">${ICONS.shieldCheck}<span>${esc(t('auth.verifiedEmailBadge', { email }))}</span></div>
        <h1>${esc(t('auth.regCompleteTitle'))}</h1>
        <p>${esc(t('auth.regCompleteSub'))}</p>
        <form class="auth-form" data-form="register-complete" novalidate>
            ${pwField}
            ${confirmPwField}
            <div class="onboarding-grid-2">
                <div class="auth-field"><label class="auth-field-label" for="reg-display-name">${esc(t('auth.displayNameLabel'))} ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.user}</span><input id="reg-display-name" name="displayName" required minlength="2" maxlength="80" value="${esc(suggestedName)}" placeholder="${esc(t('auth.displayNamePh'))}"></div></div>
                <div class="auth-field"><label class="auth-field-label" for="reg-username">${esc(t('auth.usernameLabel'))} ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.at}</span><input id="reg-username" name="username" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" value="${esc(suggestedUsername)}" placeholder="${esc(t('auth.usernamePh'))}"></div></div>
            </div>
            <div class="auth-hint auth-hint--tight">${esc(t('auth.usernameHint'))}</div>
            ${registerLocationFields(today)}
            ${registerOptionalFields()}
            <p class="account-error" role="alert" hidden></p>
            <button type="submit" class="auth-cta">${esc(t('auth.completeRegBtn'))}</button>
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
        u?.displayName && u.displayName !== 'Thành viên' && u.displayName !== 'Member'
            ? u.displayName
            : suggestedUsername || '';
    const g = u?.gender;

    return `<div class="onboarding-wrap"><section class="onboarding-card">
        <div class="onboarding-badge">${ICONS.shieldCheck}<span>${esc(t('auth.verifiedEmailBadge', { email: u?.email || '' }))}</span></div>
        <h1>${esc(t('auth.onboardingTitle'))}</h1>
        <p>${esc(t('auth.onboardingSub'))}</p>
        <form class="auth-form" data-form="onboarding" novalidate>
            <div class="auth-field"><label class="auth-field-label" for="ob-display-name">${esc(t('auth.displayNameLabel'))} ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.user}</span><input id="ob-display-name" name="displayName" required minlength="2" maxlength="80" value="${esc(suggestedName)}" placeholder="${esc(t('auth.displayNamePh'))}"></div></div>
            <div class="auth-field"><label class="auth-field-label" for="ob-username">${esc(t('auth.usernameLabel'))} ${REQ_MARK}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.at}</span><input id="ob-username" name="username" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" value="${esc(suggestedUsername)}" placeholder="${esc(t('auth.usernamePh'))}"></div><div class="auth-hint">${esc(t('auth.usernameHintOnboarding'))}</div></div>
            <div class="onboarding-section-title">${esc(t('auth.optionalSection'))}</div>
            <div class="onboarding-grid-2">
                <div class="auth-field"><label class="auth-field-label" for="ob-gender">${esc(t('auth.genderLabel'))}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.user}</span><select id="ob-gender" name="gender"><option value="">${esc(t('auth.genderUnset'))}</option><option value="MALE"${g === 'MALE' ? ' selected' : ''}>${esc(t('auth.genderMale'))}</option><option value="FEMALE"${g === 'FEMALE' ? ' selected' : ''}>${esc(t('auth.genderFemale'))}</option><option value="OTHER"${g === 'OTHER' ? ' selected' : ''}>${esc(t('auth.genderOther'))}</option></select></div></div>
                <div class="auth-field"><label class="auth-field-label" for="ob-phone">${esc(t('auth.phoneLabel'))}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.phone}</span><input id="ob-phone" name="phone" type="tel" maxlength="20" value="${esc(u?.phone || '')}" placeholder="${esc(t('auth.phonePh'))}"></div></div>
            </div>
            <div class="auth-field"><label class="auth-field-label" for="ob-address">${esc(t('auth.obAddressLabel'))}</label><div class="auth-input-wrap"><span class="auth-input-icon">${ICONS.pin}</span><input id="ob-address" name="address" maxlength="200" value="${esc(u?.address || '')}" placeholder="${esc(t('auth.obAddressPh'))}"></div></div>
            <p class="account-error" role="alert" hidden></p>
            <button type="submit" class="auth-cta">${esc(t('auth.obCompleteBtn'))}</button>
        </form>
        <div class="onboarding-skip-row"><a href="/" data-nav class="auth-link">${esc(t('auth.obSkip'))}</a></div>
    </section></div>`;
}
