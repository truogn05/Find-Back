import { get, post } from '../../services/api.js';
import { $ } from '../../utils/dom.js';
import { toast } from '../../components/toast.js';
import { viewState } from '../../stores/view-state.js';
import { googleButton, antiBot } from '../../features/auth/identity.js';
import { mountWardPicker, groupedAreaOptions } from '../../components/ward-picker.js';

function bindRegisterOtpButton(e) {
    let otpTimer = null;
    const otpBtn = $('#send-register-otp');
    if (!otpBtn) return () => {};

    const startCooldown = (seconds) => {
        let left = Number(seconds) || 60;
        otpBtn.textContent = `Gửi lại (${left}s)`;
        clearInterval(otpTimer);
        otpTimer = setInterval(() => {
            if (e !== viewState.epoch) return clearInterval(otpTimer);
            left -= 1;
            if (left <= 0) {
                clearInterval(otpTimer);
                otpTimer = null;
                otpBtn.disabled = false;
                otpBtn.textContent = 'Gửi lại mã';
            } else {
                otpBtn.textContent = `Gửi lại (${left}s)`;
            }
        }, 1000);
    };

    otpBtn.addEventListener('click', async () => {
        if (otpBtn.disabled) return;
        const emailInput = $('#auth-reg-email');
        const statusEl = $('#otp-status');
        const email = emailInput?.value?.trim() || '';
        if (!email || !/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) {
            if (statusEl) {
                statusEl.textContent = 'Vui lòng nhập địa chỉ email hợp lệ trước khi gửi OTP.';
                statusEl.className = 'auth-hint is-error';
            }
            return emailInput?.focus();
        }
        otpBtn.disabled = true;
        otpBtn.textContent = 'Đang gửi…';
        try {
            const res = await post('/auth/register-otp', { email });
            if (e !== viewState.epoch) return;
            if (statusEl) {
                statusEl.className = 'auth-hint is-success';
                statusEl.textContent = res.devCode
                    ? `Mã OTP thử nghiệm (dev): ${res.devCode}`
                    : `Đã gửi mã OTP 6 chữ số tới ${email}. Vui lòng kiểm tra hộp thư (cả mục Spam).`;
            }
            toast('Đã gửi mã OTP qua email.');
            startCooldown(res.cooldownSeconds);
        } catch (err) {
            if (e !== viewState.epoch) return;
            otpBtn.disabled = false;
            otpBtn.textContent = 'Gửi mã OTP';
            if (statusEl) {
                statusEl.className = 'auth-hint is-error';
                statusEl.textContent = err.message;
            }
            toast(err.message);
        }
    });

    return () => clearInterval(otpTimer);
}

export async function mountAuthPage(p, e, setSession, nav) {
    let turnstileCleanup = null;
    const stopOtpTimer = bindRegisterOtpButton(e);
    const regAc = new AbortController();
    viewState.cleanup = () => {
        regAc.abort();
        stopOtpTimer();
        turnstileCleanup?.();
    };
    try {
        const cfg = await get('/account/google/config');
        if (e !== viewState.epoch) return;
        if (p === '/register') {
            turnstileCleanup = await antiBot($('#turnstile-box'), cfg.turnstileSiteKey);
        }
        await googleButton(
            $('#google-login'),
            cfg.clientId,
            async (credential) => {
                try {
                    const r = await post('/auth/google', {
                        credential,
                        mfaCode: $('#app [name=mfaCode]')?.value || '',
                    });
                    setSession(r.accessToken, r.user);
                    const fallback = r.user?.role === 'ADMIN' ? '/admin' : '/';
                    nav(r.needsProfileSetup ? '/onboarding' : fallback);
                } catch (err) {
                    toast(err.message);
                }
            },
            (msg) => toast(msg)
        );
    } catch (err) {
        toast(err.message);
    }
}

export function mountRegisterCompletePage(e) {
    const regAc = new AbortController();
    const areaSelect = $('#reg-province-select');
    const wardSearch = $('#reg-ward-search');
    const wardValue = $('#reg-ward-value');
    const wardList = $('#reg-ward-list');

    mountWardPicker({
        areaSelect,
        wardSearch,
        wardValue,
        wardList,
        signal: regAc.signal,
        emptyPlaceholder: 'Chọn Tỉnh/Thành phố trước…',
    });

    get('/areas')
        .then((areas) => {
            if (e !== viewState.epoch || !areaSelect || !Array.isArray(areas)) return;
            areaSelect.innerHTML = groupedAreaOptions(areas, '', '-- Chọn Tỉnh / Thành phố --');
        })
        .catch(() => {});

    viewState.cleanup = () => regAc.abort();
}
