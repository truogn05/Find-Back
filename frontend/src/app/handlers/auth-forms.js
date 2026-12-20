import { $, app } from '../../utils/dom.js';
import { api, post, setSession, setUser } from '../../services/api.js';
import { toast } from '../../components/toast.js';
import { nav } from '../router.js';
import { syncPreferencesFromUser } from '../../utils/preferences.js';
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
        throw Error('Vui lòng nhập địa chỉ email hợp lệ.');
    }
    if (!/^\d{6}$/.test(otpCode)) {
        f.querySelector('[name=otpCode]')?.focus();
        throw Error('Vui lòng nhập đúng mã xác nhận OTP gồm 6 chữ số.');
    }
    const r = await post('/auth/register-otp/verify', {
        email,
        otpCode,
        ...(b.turnstileToken ? { turnstileToken: b.turnstileToken } : {}),
    });
    setPendingRegistration({ email: r.email, registrationToken: r.registrationToken });
    toast('Xác thực email thành công! Vui lòng hoàn tất thông tin tài khoản.');
    nav('/register/complete');
}

function validateRegisterComplete(f, b) {
    const pw = String(b.password || '');
    if (pw.length < 8) {
        f.querySelector('[name=password]')?.focus();
        throw Error('Mật khẩu cần tối thiểu 8 ký tự.');
    }
    if (pw !== String(b.confirmPassword || '')) {
        f.querySelector('[name=confirmPassword]')?.focus();
        throw Error('Mật khẩu xác nhận không khớp.');
    }
    const displayName = String(b.displayName || '').trim();
    if (displayName.length < 2 || displayName.length > 80) {
        f.querySelector('[name=displayName]')?.focus();
        throw Error('Tên hiển thị cần từ 2 đến 80 ký tự.');
    }
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(String(b.username || '').trim())) {
        f.querySelector('[name=username]')?.focus();
        throw Error('Tên đăng nhập cần 3–30 ký tự (chỉ gồm chữ cái, số, ".", "_" hoặc "-").');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.birthDate || '').trim())) {
        f.querySelector('[name=birthDate]')?.focus();
        throw Error('Vui lòng chọn ngày sinh hợp lệ.');
    }
    if (!b.provinceId) {
        f.querySelector('[name=provinceId]')?.focus();
        throw Error('Vui lòng chọn Tỉnh / Thành phố.');
    }
    if (!b.ward) {
        f.querySelector('#reg-ward-search')?.focus();
        throw Error('Vui lòng chọn Phường / Xã hợp lệ từ danh sách.');
    }
}

export async function handleRegisterCompleteSubmit(f, b) {
    const pendingReg = getPendingRegistration();
    if (!pendingReg?.email || !pendingReg?.registrationToken) {
        nav('/register', true);
        throw Error('Phiên xác thực email đã hết hạn. Vui lòng xác thực lại OTP.');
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
    toast('Đăng ký tài khoản thành công!');
    nav('/');
}

export async function handleLoginSubmit(f, b) {
    if (!String(b.identifier || '').trim()) {
        f.querySelector('[name=identifier]')?.focus();
        throw Error('Vui lòng nhập email hoặc tên đăng nhập.');
    }
    if (!String(b.password || '')) {
        f.querySelector('[name=password]')?.focus();
        throw Error('Vui lòng nhập mật khẩu.');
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
        if (err.code === 'MFA_REQUIRED') {
            const box = $('#mfa-fallback-box');
            if (box && !box.querySelector('[name=mfaCode]')) {
                box.innerHTML =
                    '<div class="auth-field"><label class="auth-field-label" for="auth-mfa-fallback">Mã xác thực 2 bước (tài khoản đã bật 2FA)</label><div class="auth-input-wrap"><input id="auth-mfa-fallback" class="auth-input-no-icon" name="mfaCode" autocomplete="one-time-code" maxlength="20" required placeholder="Nhập mã TOTP 6 số hoặc mã khôi phục"></div></div>';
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
        throw Error('Tên hiển thị cần từ 2 đến 80 ký tự.');
    }
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
        f.querySelector('[name=username]')?.focus();
        throw Error('Tên đăng nhập cần 3–30 ký tự (chỉ gồm chữ cái, số, ".", "_" hoặc "-").');
    }
    setUser((await api('/me', 'PATCH', { ...b, onboarding: true })).data);
    toast('Hoàn thiện thông tin thành công!');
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
            toggle.setAttribute('aria-label', visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
            return;
        }
        const button = event.target.closest('[data-password-toggle]');
        if (!button) return;
        const input = button.previousElementSibling;
        const visible = input.type === 'password';
        input.type = visible ? 'text' : 'password';
        button.textContent = visible ? 'Ẩn' : 'Hiện';
        button.setAttribute('aria-pressed', String(visible));
        button.setAttribute('aria-label', visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
    });
}
