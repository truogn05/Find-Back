import { icon } from '../../../components/icons.js';
import { esc } from '../../../components/ui.js';
import { t } from '../../../utils/preferences.js';

const PRESET_KEYS = ['fake', 'scam', 'spam', 'community', 'other'];

export function lockModalMarkup() {
    const opts = PRESET_KEYS.map(
        (k) => `<option value="${k}">${esc(t(`admin.lockPresets.${k}`))}</option>`
    ).join('');
    return `<dialog id="adm-lock-dialog" class="adm-dialog adm-lock-dialog">
        <div class="adm-dialog-head">
            <div>
                <h3 id="adm-lm-title">${esc(t('admin.lockModalTitle', { name: '' }))}</h3>
                <p>${esc(t('admin.lockModalSub'))}</p>
            </div>
            <button type="button" id="adm-lm-close" class="fb-icon-btn" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm')}</button>
        </div>
        <form id="adm-lock-form" class="adm-dialog-form">
            <label for="adm-lm-preset">${esc(t('admin.lockPresetLabel'))}
                <select id="adm-lm-preset" name="preset">${opts}</select>
            </label>
            <label for="adm-lm-note">${esc(t('admin.lockNoteLabel'))}
                <textarea id="adm-lm-note" name="note" rows="3" maxlength="400" placeholder="${esc(t('admin.lockNotePh'))}"></textarea>
            </label>
            <p class="adm-lm-error" id="adm-lm-error" hidden></p>
            <div class="actions adm-dialog-actions">
                <button type="button" id="adm-lm-cancel" class="adm-btn">${esc(t('common.cancel'))}</button>
                <button type="submit" id="adm-lm-submit" class="adm-btn adm-btn--danger">${icon('lock', 'ico-xs', '2')}<span>${esc(t('admin.lockConfirmBtn'))}</span></button>
            </div>
        </form>
    </dialog>`;
}

export function createLockModalController(root, { api, toast, onSaved }) {
    const dlg = root.querySelector('#adm-lock-dialog');
    const form = root.querySelector('#adm-lock-form');
    const titleEl = root.querySelector('#adm-lm-title');
    const presetEl = root.querySelector('#adm-lm-preset');
    const noteEl = root.querySelector('#adm-lm-note');
    const errEl = root.querySelector('#adm-lm-error');
    const submitBtn = root.querySelector('#adm-lm-submit');
    let target = null;

    const showErr = (msg) => {
        if (!errEl) return;
        errEl.textContent = msg;
        errEl.hidden = !msg;
    };

    const close = () => {
        target = null;
        showErr('');
        dlg?.close();
    };

    const open = (userRow) => {
        target = userRow;
        if (titleEl) titleEl.textContent = t('admin.lockModalTitle', { name: userRow.display_name || '' });
        if (presetEl) presetEl.value = PRESET_KEYS[0];
        if (noteEl) noteEl.value = '';
        showErr('');
        dlg?.showModal();
    };

    root.querySelector('#adm-lm-close')?.addEventListener('click', close);
    root.querySelector('#adm-lm-cancel')?.addEventListener('click', close);
    presetEl?.addEventListener('change', () => showErr(''));

    form?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        if (!target) return;
        const preset = presetEl?.value || PRESET_KEYS[0];
        const note = (noteEl?.value || '').trim();
        if (preset === 'other' && note.length < 5) {
            return showErr(t('admin.lockOtherRequired'));
        }
        const presetLabel = t(`admin.lockPresets.${preset}`);
        const finalReason =
            preset === 'other' ? note : note ? `${presetLabel}: ${note}` : presetLabel;

        if (submitBtn) submitBtn.disabled = true;
        showErr('');
        try {
            await api(`/admin/users/${target.id}/status`, 'PATCH', {
                status: 'LOCKED',
                reason: finalReason,
            });
            toast(t('admin.userLocked'));
            close();
            await onSaved?.();
        } catch (err) {
            showErr(err.message || t('common.networkError'));
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    return { open, close };
}
