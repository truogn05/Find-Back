import { $, app } from '../../utils/dom.js';
import { api, post, setSession, setUser } from '../../services/api.js';
import { toast } from '../../components/toast.js';
import { showAccountLockedModal } from '../../components/account-locked-modal.js';
import { nav } from '../router.js';
import { syncPreferencesFromUser, t } from '../../utils/preferences.js';
import { esc } from '../../components/ui.js';
import {
    getPendingRegistration,
    setPendingRegistration,
    clearPendingRegistration,
} from '../../features/auth/registration-state.js';

export async function handleRegisterSubmit(f, b) {
    const email = String(b.email || '').trim();
    const otpCode = String(b.otpCode || '').trim();
    if (!email || !/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) {
        f.querySelector('[name=email]')?.focus();
        throw Error(t('auth.emailInvalid'));
    }
    if (!/^\d{6}$/.test(otpCode)) {
        f.querySelector('[name=otpCode]')?.focus();
        throw Error(t('auth.otpInvalid'));
    }
    const r = await post('/auth/register-otp/verify', {
        email,
        otpCode,
        ...(b.turnstileToken ? { turnstileToken: b.turnstileToken } : {}),
    });
    setPendingRegistration({ email: r.email, registrationToken: r.registrationToken });
    toast(t('auth.otpVerifiedToast'));
    nav('/register/complete');
}

function validateRegisterComplete(f, b) {
    const pw = String(b.password || '');
    if (pw.length < 8) {
        f.querySelector('[name=password]')?.focus();
        throw Error(t('auth.pwMinLen'));
    }
    if (pw !== String(b.confirmPassword || '')) {
        f.querySelector('[name=confirmPassword]')?.focus();
        throw Error(t('auth.pwMismatch'));
    }
    const displayName = String(b.displayName || '').trim();
    if (displayName.length < 2 || displayName.length > 80) {
        f.querySelector('[name=displayName]')?.focus();
        throw Error(t('auth.displayNameLen'));
    }
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(String(b.username || '').trim())) {
        f.querySelector('[name=username]')?.focus();
        throw Error(t('auth.usernameInvalid'));
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.birthDate || '').trim())) {
        f.querySelector('[name=birthDate]')?.focus();
        throw Error(t('auth.birthDateInvalid'));
    }
    if (!b.provinceId) {
        f.querySelector('[name=provinceId]')?.focus();
        throw Error(t('auth.provinceRequired'));
    }
    if (!b.ward) {
        f.querySelector('#reg-ward-search')?.focus();
        throw Error(t('auth.wardRequired'));
    }
}

export async function handleRegisterCompleteSubmit(f, b) {
    const pendingReg = getPendingRegistration();
    if (!pendingReg?.email || !pendingReg?.registrationToken) {
        nav('/register', true);
        throw Error(t('auth.sessionExpired'));
    }
    validateRegisterComplete(f, b);
    const r = await post('/auth/register', {
        ...b,
        email: pendingReg.email,
        registrationToken: pendingReg.registrationToken,
    });
    clearPendingRegistration();
    setSession(r.accessToken, r.user);
    await syncPreferencesFromUser(r.user).catch(() => {});
    toast(t('auth.registerSuccessToast'));
    nav('/');
}

export async function handleLoginSubmit(f, b) {
    if (!String(b.identifier || '').trim()) {
        f.querySelector('[name=identifier]')?.focus();
        throw Error(t('auth.identifierRequired'));
    }
    if (!String(b.password || '')) {
        f.querySelector('[name=password]')?.focus();
        throw Error(t('auth.passwordRequired'));
    }
    try {
        const r = await post('/auth/login', {
            identifier: b.identifier,
            password: b.password,
            remember: !!b.remember,
            ...(b.mfaCode ? { mfaCode: b.mfaCode } : {}),
        });
        setSession(r.accessToken, r.user);
        await syncPreferencesFromUser(r.user).catch(() => {});
        const next = new URLSearchParams(location.search).get('next');
        const fallback = r.user?.role === 'ADMIN' ? '/admin' : '/';
        nav(next && /^\/(?![\/\\])/.test(next) ? next : fallback);
    } catch (err) {
        if (err.code === 'ACCOUNT_LOCKED') {
            showAccountLockedModal({
                lockReason: err.lockReason,
                appealToken: err.appealToken,
                hasPendingAppeal: err.hasPendingAppeal,
                isLoggedIn: false,
            });
            return;
        }
        if (err.code === 'MFA_REQUIRED') {
            const box = $('#mfa-fallback-box');
            if (box && !box.querySelector('[name=mfaCode]')) {
                box.innerHTML =
                    `<div class="auth-field"><label class="auth-field-label" for="auth-mfa-fallback">${esc(t('auth.mfaLabel'))}</label><div class="auth-input-wrap"><input id="auth-mfa-fallback" class="auth-input-no-icon" name="mfaCode" autocomplete="one-time-code" maxlength="20" required placeholder="${esc(t('auth.mfaPh'))}"></div></div>`;
                box.querySelector('input')?.focus();
            }
        }
        throw err;
    }
}

export async function handleOnboardingSubmit(f, b) {
    const displayName = String(b.displayName || '').trim();
    const username = String(b.username || '').trim();
    if (displayName.length < 2 || displayName.length > 80) {
        f.querySelector('[name=displayName]')?.focus();
        throw Error(t('auth.displayNameLen'));
    }
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
        f.querySelector('[name=username]')?.focus();
        throw Error(t('auth.usernameInvalid'));
    }
    setUser((await api('/me', 'PATCH', { ...b, onboarding: true })).data);
    toast(t('auth.onboardingSuccessToast'));
    nav('/');
}

export function bindPasswordToggles() {
    app.addEventListener('click', (event) => {
        const toggle = event.target.closest('[data-toggle-pw]');
        if (toggle) {
            const input = document.getElementById(toggle.dataset.togglePw);
            if (!input) return;
            const visible = input.type === 'password';
            input.type = visible ? 'text' : 'password';
            toggle.setAttribute('aria-pressed', String(visible));
            toggle.setAttribute('aria-label', visible ? t('auth.hidePwAria') : t('auth.showPwAria'));
            return;
        }
        const button = event.target.closest('[data-password-toggle]');
        if (!button) return;
        const input = button.previousElementSibling;
        const visible = input.type === 'password';
        input.type = visible ? 'text' : 'password';
        button.textContent = visible ? t('auth.hidePw') : t('auth.showPw');
        button.setAttribute('aria-pressed', String(visible));
        button.setAttribute('aria-label', visible ? t('auth.hidePwAria') : t('auth.showPwAria'));
    });
}
