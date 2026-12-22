import { get, post } from '../../services/api.js';
import { $ } from '../../utils/dom.js';
import { toast } from '../../components/toast.js';
import { showAccountLockedModal } from '../../components/account-locked-modal.js';
import { viewState } from '../../stores/view-state.js';
import { googleButton, antiBot } from '../../features/auth/identity.js';
import { mountWardPicker, groupedAreaOptions } from '../../components/ward-picker.js';
import { syncPreferencesFromUser, t } from '../../utils/preferences.js';

function bindRegisterOtpButton(e) {
    let otpTimer = null;
    const otpBtn = $('#send-register-otp');
    if (!otpBtn) return () => {};

    const startCooldown = (seconds) => {
        let left = Number(seconds) || 60;
        otpBtn.textContent = t('auth.resendCooldown', { seconds: left });
        clearInterval(otpTimer);
        otpTimer = setInterval(() => {
            if (e !== viewState.epoch) return clearInterval(otpTimer);
            left -= 1;
            if (left <= 0) {
                clearInterval(otpTimer);
                otpTimer = null;
                otpBtn.disabled = false;
                otpBtn.textContent = t('auth.resendOtp');
            } else {
                otpBtn.textContent = t('auth.resendCooldown', { seconds: left });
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
                statusEl.textContent = t('auth.emailInvalidBeforeOtp');
                statusEl.className = 'auth-hint is-error';
            }
            return emailInput?.focus();
        }
        otpBtn.disabled = true;
        otpBtn.textContent = t('auth.sendingOtp');
        try {
            const res = await post('/auth/register-otp', { email });
            if (e !== viewState.epoch) return;
            if (statusEl) {
                statusEl.className = 'auth-hint is-success';
                statusEl.textContent = res.devCode
                    ? t('auth.otpDevCode', { code: res.devCode })
                    : t('auth.otpSent', { email });
            }
            toast(t('auth.otpSentToast'));
            startCooldown(res.cooldownSeconds);
        } catch (err) {
            if (e !== viewState.epoch) return;
            otpBtn.disabled = false;
            otpBtn.textContent = t('auth.sendOtp');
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
                    await syncPreferencesFromUser(r.user).catch(() => {});
                    const fallback = r.user?.role === 'ADMIN' ? '/admin' : '/';
                    nav(r.needsProfileSetup ? '/onboarding' : fallback);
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
        emptyPlaceholder: t('auth.wardSelectProvFirst'),
    });

    get('/areas')
        .then((areas) => {
            if (e !== viewState.epoch || !areaSelect || !Array.isArray(areas)) return;
            areaSelect.innerHTML = groupedAreaOptions(areas, '', t('auth.selectProvincePh'));
        })
        .catch(() => {});

    viewState.cleanup = () => regAc.abort();
}
