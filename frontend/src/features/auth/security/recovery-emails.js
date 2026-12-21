import { t, writeSettingsCache } from '../../../utils/preferences.js';
import { renderRecoveryListHtml, startCooldown } from './panel-view.js';

export function wireRecoveryEmails(panelRoot, { ctx, api, post, toast, s, getRecoveryEmails, setRecoveryEmails, syncForgotOptions, signal, trackTimer }) {
    const recListBox = panelRoot.querySelector('#recovery-list-box');
    const recAddRow = panelRoot.querySelector('#rec-add-row');
    const recLimitNote = panelRoot.querySelector('#rec-limit-note');
    const recEmailInput = panelRoot.querySelector('#rec-email-input');
    const recAddBtn = panelRoot.querySelector('#rec-add-btn');
    const recOtpModal = panelRoot.querySelector('#recovery-otp-modal');
    const recModalEmailEl = panelRoot.querySelector('#rec-modal-email');
    const recModalHint = panelRoot.querySelector('#rec-modal-hint');
    const recModalForm = panelRoot.querySelector('#recovery-otp-modal-form');
    const recModalResend = panelRoot.querySelector('#rec-modal-resend');
    let pendingEmail = '';

    const refreshList = () => {
        const list = getRecoveryEmails();
        if (recListBox) recListBox.innerHTML = renderRecoveryListHtml(list);
        if (recAddRow) recAddRow.hidden = list.length >= 3;
        if (recLimitNote) recLimitNote.hidden = list.length < 3;
        syncForgotOptions();
        writeSettingsCache(ctx.user?.id, { settings: { ...s, recoveryEmails: list } });
    };
    const closeRecModal = () => {
        recModalForm?.reset();
        if (recModalHint) recModalHint.hidden = true;
        if (recOtpModal?.open) recOtpModal.close();
    };
    const sendOtp = async (email) => {
        const res = await post('/account/recovery-email/otp', { recoveryEmail: email });
        pendingEmail = email;
        if (recModalEmailEl) recModalEmailEl.textContent = email;
        if (recModalHint) {
            recModalHint.hidden = false;
            recModalHint.className = 'auth-hint is-success';
            recModalHint.textContent = res.devCode
                ? t('auth.otpDevCode', { code: res.devCode })
                : t('auth.recOtpSent', { email });
        }
        return res;
    };

    recAddBtn?.addEventListener('click', async () => {
        const email = (recEmailInput?.value || '').trim().toLowerCase();
        if (!email || !/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) {
            toast(t('auth.recoveryEmailInvalid'));
            return recEmailInput?.focus();
        }
        recAddBtn.disabled = true;
        try {
            const res = await sendOtp(email);
            recModalForm?.reset();
            if (recOtpModal?.isConnected && !recOtpModal.open) recOtpModal.showModal();
            startCooldown(recModalResend, t('auth.recResendLabel'), res.cooldownSeconds || 60, trackTimer);
            toast(t('auth.recOtpSentToast'));
        } catch (err) {
            toast(err.message);
        } finally {
            recAddBtn.disabled = false;
        }
    }, { signal });

    recModalResend?.addEventListener('click', async () => {
        if (!pendingEmail) return;
        recModalResend.disabled = true;
        try {
            const res = await sendOtp(pendingEmail);
            startCooldown(recModalResend, t('auth.recResendLabel'), res.cooldownSeconds || 60, trackTimer);
            toast(t('auth.recOtpResentToast'));
        } catch (err) {
            recModalResend.disabled = false;
            toast(err.message);
        }
    }, { signal });

    panelRoot.querySelector('#rec-modal-close')?.addEventListener('click', closeRecModal, { signal });
    panelRoot.querySelector('#rec-modal-cancel')?.addEventListener('click', closeRecModal, { signal });
    recOtpModal?.addEventListener('click', (e) => e.target === recOtpModal && closeRecModal(), { signal });
    recListBox?.addEventListener('click', async (ev) => {
        const rmBtn = ev.target.closest('[data-remove-recovery]');
        if (!rmBtn || rmBtn.disabled) return;
        rmBtn.disabled = true;
        try {
            const res = await api('/account/recovery-emails/' + rmBtn.dataset.removeRecovery, 'DELETE');
            setRecoveryEmails(Array.isArray(res.data?.recoveryEmails) ? res.data.recoveryEmails : []);
            refreshList();
            toast(t('auth.secRecoveryRemoved'));
        } catch (err) {
            toast(err.message);
            rmBtn.disabled = false;
        }
    }, { signal });

    return {
        getPendingEmail: () => pendingEmail,
        clearInput: () => {
            if (recEmailInput) recEmailInput.value = '';
        },
        refreshList,
        closeRecModal,
    };
}
