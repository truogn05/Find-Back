import { icon } from '../../../components/icons.js';
import { t } from '../../../utils/preferences.js';
import { renderForgotEmailOptions, startCooldown } from './panel-view.js';

function passwordStrength(val) {
    if (!val) return { cls: '', text: 'Chưa nhập' };
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score++;
    if (/\d/.test(val) && /[^A-Za-z0-9]/.test(val)) score++;
    return [
        { cls: 'is-weak', text: 'Yếu' },
        { cls: 'is-medium', text: 'Trung bình' },
        { cls: 'is-strong', text: 'Mạnh' },
    ][Math.max(0, score - 1)];
}

function bindPasswordStrength(panelRoot, signal) {
    const newPw = panelRoot.querySelector('#sec-new-pw');
    const togglePw = panelRoot.querySelector('#sec-toggle-pw');
    const bar = panelRoot.querySelector('#pw-strength-bar');
    const lbl = panelRoot.querySelector('#pw-strength-label');

    if (togglePw && newPw) {
        togglePw.addEventListener(
            'click',
            () => {
                const show = newPw.type === 'password';
                newPw.type = show ? 'text' : 'password';
                togglePw.innerHTML = icon(show ? 'eyeOff' : 'eye', 'ico-sm');
            },
            { signal }
        );
    }
    if (newPw && bar && lbl) {
        newPw.addEventListener(
            'input',
            () => {
                const st = passwordStrength(newPw.value);
                bar.className = 'pw-strength-bar ' + st.cls;
                lbl.textContent = st.text;
            },
            { signal }
        );
    }
    return () => {
        if (bar && lbl) {
            bar.className = 'pw-strength-bar';
            lbl.textContent = 'Chưa nhập';
        }
    };
}

export function wirePasswordModals(panelRoot, { post, toast, userEmail, getRecoveryEmails, signal, trackTimer }) {
    const pwModal = panelRoot.querySelector('#password-modal');
    const pwChangeForm = panelRoot.querySelector('#password');
    const pwForgotForm = panelRoot.querySelector('#pw-forgot-otp-form');
    const pwForgotSelect = panelRoot.querySelector('#pw-forgot-email');
    const pwForgotSendBtn = panelRoot.querySelector('#pw-forgot-send-otp');
    const pwForgotHint = panelRoot.querySelector('#pw-forgot-hint');
    const newPwModal = panelRoot.querySelector('#new-password-modal');
    const newPwForm = panelRoot.querySelector('#new-password-form');

    const switchTab = (tab) => {
        const isForgot = tab === 'forgot';
        for (const b of pwModal?.querySelectorAll('[data-pw-tab]') || []) {
            b.classList.toggle('is-active', b.dataset.pwTab === tab);
        }
        if (pwChangeForm) pwChangeForm.hidden = isForgot;
        if (pwForgotForm) pwForgotForm.hidden = !isForgot;
    };
    const openPwModal = (tab) => {
        switchTab(tab);
        if (pwForgotSelect) {
            pwForgotSelect.innerHTML = renderForgotEmailOptions(userEmail, getRecoveryEmails());
        }
        if (pwModal?.isConnected && !pwModal.open) pwModal.showModal();
    };
    const closePwModal = () => {
        pwChangeForm?.reset();
        pwForgotForm?.reset();
        if (pwForgotHint) pwForgotHint.hidden = true;
        if (pwModal?.open) pwModal.close();
    };
    const closeNewPwModal = () => {
        newPwForm?.reset();
        if (newPwModal?.open) newPwModal.close();
    };

    panelRoot.querySelector('#open-pw-change-modal')?.addEventListener('click', () => openPwModal('change'), { signal });
    panelRoot.querySelector('#open-pw-forgot-modal')?.addEventListener('click', () => openPwModal('forgot'), { signal });
    panelRoot.querySelector('#pw-modal-close')?.addEventListener('click', closePwModal, { signal });
    for (const c of panelRoot.querySelectorAll('.pw-modal-cancel')) c.addEventListener('click', closePwModal, { signal });
    pwModal?.addEventListener('click', (e) => e.target === pwModal && closePwModal(), { signal });
    pwModal?.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-pw-tab]');
        if (btn) switchTab(btn.dataset.pwTab);
    }, { signal });
    panelRoot.querySelector('#new-pw-close')?.addEventListener('click', closeNewPwModal, { signal });
    panelRoot.querySelector('#new-pw-cancel')?.addEventListener('click', closeNewPwModal, { signal });
    newPwModal?.addEventListener('click', (e) => e.target === newPwModal && closeNewPwModal(), { signal });

    pwForgotSendBtn?.addEventListener('click', async () => {
        const email = (pwForgotSelect?.value || '').trim().toLowerCase();
        if (!email) return toast('Không có email khả dụng.');
        pwForgotSendBtn.disabled = true;
        try {
            const res = await post('/account/password/recovery-otp', { recoveryEmail: email });
            if (pwForgotHint) {
                pwForgotHint.hidden = false;
                pwForgotHint.className = 'auth-hint is-success';
                pwForgotHint.textContent = res.devCode
                    ? `Mã OTP thử nghiệm (dev): ${res.devCode}`
                    : `Đã gửi mã OTP 6 chữ số tới ${email}.`;
            }
            toast('Đã gửi mã OTP.');
            startCooldown(pwForgotSendBtn, t('sec_send_otp'), res.cooldownSeconds || 60, trackTimer);
        } catch (err) {
            pwForgotSendBtn.disabled = false;
            toast(err.message);
        }
    }, { signal });

    const resetStrength = bindPasswordStrength(panelRoot, signal);
    return {
        closePwModal,
        closeNewPwModal,
        openNewPwModal: () => {
            newPwForm?.reset();
            if (newPwModal?.isConnected && !newPwModal.open) newPwModal.showModal();
        },
        resetStrength,
        syncForgotOptions: () => {
            if (pwForgotSelect) {
                pwForgotSelect.innerHTML = renderForgotEmailOptions(userEmail, getRecoveryEmails());
            }
        },
    };
}
