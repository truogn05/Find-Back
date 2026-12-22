import { icon } from './icons.js';
import { esc } from './ui.js';
import { toast } from './toast.js';
import { t } from '../utils/preferences.js';

let activeState = null;

function ensureLockedDialog() {
    let dlg = document.getElementById('fb-locked-dialog');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'fb-locked-dialog';
    dlg.className = 'fb-locked-dialog';
    dlg.innerHTML = `<div class="fb-lk-box">
        <div class="fb-lk-icon">${icon('lock', 'ico-md', '2')}</div>
        <span class="fb-lk-badge">${esc(t('lockedModal.badge'))}</span>
        <h2 class="fb-lk-title">${esc(t('lockedModal.title'))}</h2>
        <p class="fb-lk-sub">${esc(t('lockedModal.subtitle'))}</p>
        <div class="fb-lk-reason-box">
            <strong>${esc(t('lockedModal.reasonLabel'))}</strong>
            <p id="fb-lk-reason-text"></p>
        </div>
        <p id="fb-lk-pending-note" class="fb-lk-pending" hidden>${esc(t('lockedModal.pendingNote'))}</p>
        <div class="fb-lk-actions">
            <button type="button" id="fb-lk-secondary-btn" class="fb-lk-btn fb-lk-btn--secondary"></button>
            <button type="button" id="fb-lk-appeal-btn" class="fb-lk-btn fb-lk-btn--primary">${icon('send', 'ico-xs', '2')}<span>${esc(t('lockedModal.appealBtn'))}</span></button>
        </div>
    </div>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('cancel', (ev) => {
        if (activeState?.isLoggedIn) ev.preventDefault();
    });
    dlg.querySelector('#fb-lk-secondary-btn').addEventListener('click', () => {
        const state = activeState;
        dlg.close();
        activeState = null;
        if (state?.isLoggedIn) state.onLogout?.();
    });
    dlg.querySelector('#fb-lk-appeal-btn').addEventListener('click', () => {
        if (!activeState || activeState.hasPendingAppeal) return;
        dlg.close();
        openAppealDialog();
    });
    return dlg;
}

function ensureAppealDialog() {
    let dlg = document.getElementById('fb-appeal-dialog');
    if (dlg) return dlg;
    dlg = document.createElement('dialog');
    dlg.id = 'fb-appeal-dialog';
    dlg.className = 'fb-locked-dialog fb-appeal-dialog';
    dlg.innerHTML = `<form id="fb-appeal-form" class="fb-lk-box fb-ap-box">
        <div class="fb-ap-head">
            <div>
                <h2 class="fb-lk-title">${esc(t('lockedModal.appealTitle'))}</h2>
                <p class="fb-lk-sub">${esc(t('lockedModal.appealSub'))}</p>
            </div>
        </div>
        <label class="fb-ap-field" for="fb-ap-reason">
            <span>${esc(t('lockedModal.appealReasonLabel'))}</span>
            <textarea id="fb-ap-reason" name="reason" rows="4" minlength="10" maxlength="1000" required placeholder="${esc(t('lockedModal.appealReasonPh'))}"></textarea>
        </label>
        <p id="fb-ap-error" class="fb-ap-error" hidden></p>
        <div class="fb-lk-actions">
            <button type="button" id="fb-ap-cancel-btn" class="fb-lk-btn fb-lk-btn--secondary">${esc(t('common.cancel'))}</button>
            <button type="submit" id="fb-ap-submit-btn" class="fb-lk-btn fb-lk-btn--primary">${icon('send', 'ico-xs', '2')}<span>${esc(t('lockedModal.appealSubmitBtn'))}</span></button>
        </div>
    </form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener('cancel', (ev) => {
        ev.preventDefault();
        dlg.close();
        reopenLockedDialog();
    });
    dlg.querySelector('#fb-ap-cancel-btn').addEventListener('click', () => {
        dlg.close();
        reopenLockedDialog();
    });
    dlg.querySelector('#fb-appeal-form').addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (!activeState) return;
        const reasonInput = dlg.querySelector('#fb-ap-reason');
        const errEl = dlg.querySelector('#fb-ap-error');
        const submitBtn = dlg.querySelector('#fb-ap-submit-btn');
        const reason = (reasonInput?.value || '').trim();
        if (reason.length < 10) {
            errEl.textContent = t('lockedModal.appealMinLen');
            errEl.hidden = false;
            return;
        }
        errEl.hidden = true;
        submitBtn.disabled = true;
        try {
            const res = await fetch('/api/v1/auth/appeal', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    appealToken: activeState.appealToken,
                    reason,
                }),
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                throw new Error(json?.error?.message || t('common.networkError'));
            }
            activeState.hasPendingAppeal = true;
            reasonInput.value = '';
            toast(t('lockedModal.appealSentToast'));
            dlg.close();
            reopenLockedDialog();
        } catch (err) {
            errEl.textContent = err.message || t('common.networkError');
            errEl.hidden = false;
        } finally {
            submitBtn.disabled = false;
        }
    });
    return dlg;
}

function reopenLockedDialog() {
    if (!activeState) return;
    const dlg = ensureLockedDialog();
    const reasonEl = dlg.querySelector('#fb-lk-reason-text');
    const pendingEl = dlg.querySelector('#fb-lk-pending-note');
    const secBtn = dlg.querySelector('#fb-lk-secondary-btn');
    const appealBtn = dlg.querySelector('#fb-lk-appeal-btn');
    reasonEl.textContent = activeState.lockReason || t('lockedModal.defaultReason');
    pendingEl.hidden = !activeState.hasPendingAppeal;
    secBtn.textContent = t(activeState.isLoggedIn ? 'header.menuLogout' : 'common.close');
    appealBtn.disabled = Boolean(activeState.hasPendingAppeal || !activeState.appealToken);
    if (!dlg.open) dlg.showModal();
}

function openAppealDialog() {
    const dlg = ensureAppealDialog();
    const errEl = dlg.querySelector('#fb-ap-error');
    if (errEl) errEl.hidden = true;
    if (!dlg.open) dlg.showModal();
    dlg.querySelector('#fb-ap-reason')?.focus();
}

export function showAccountLockedModal({
    lockReason = '',
    appealToken = '',
    hasPendingAppeal = false,
    isLoggedIn = false,
    onLogout = null,
} = {}) {
    const existingLocked = document.getElementById('fb-locked-dialog');
    const existingAppeal = document.getElementById('fb-appeal-dialog');
    if (existingLocked?.open || existingAppeal?.open) return;
    activeState = {
        lockReason,
        appealToken,
        hasPendingAppeal: Boolean(hasPendingAppeal),
        isLoggedIn: Boolean(isLoggedIn),
        onLogout,
    };
    reopenLockedDialog();
}
