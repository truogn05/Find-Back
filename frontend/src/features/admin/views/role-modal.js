import { icon, initials } from '../../../components/icons.js';
import { esc } from '../../../components/ui.js';
import { t } from '../../../utils/preferences.js';

function roleLabel(role) {
    return role === 'ADMIN' ? t('admin.roleAdmin') : t('admin.roleUser');
}

function renderRoleOption({ role, ico, title, tag, tagCls, desc }) {
    return `<button type="button" class="adm-rm-role-card" data-role-choice="${role}">
        <span class="adm-rm-role-ico">${icon(ico, 'ico-sm', '1.9')}</span>
        <span class="adm-rm-role-copy">
            <span class="adm-rm-role-top">
                <strong>${esc(title)}</strong>
                <span class="adm-rm-role-tag ${tagCls}">${esc(tag)}</span>
            </span>
            <small>${esc(desc)}</small>
        </span>
        <span class="adm-rm-radio" aria-hidden="true"><span class="adm-rm-radio-dot"></span></span>
    </button>`;
}

export function roleModalMarkup() {
    return `<dialog id="adm-role-dialog" class="adm-dialog adm-role-dialog">
        <div class="adm-rm-head">
            <div>
                <span class="adm-rm-badge">${icon('shield', 'ico-xs', '2')}<span>${esc(t('admin.roleModalBadge'))}</span></span>
                <h3 id="adm-rm-title">${esc(t('admin.roleModalTitle', { name: '' }))}</h3>
                <p class="adm-rm-sub">${esc(t('admin.roleModalSub'))}</p>
            </div>
            <button type="button" id="adm-rm-close" class="fb-icon-btn" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm')}</button>
        </div>
        <div class="adm-rm-body">
            <div>
                <div class="adm-rm-section-head">
                    <span class="adm-rm-section-title">${icon('lock', 'ico-xs', '2')}<span>${esc(t('admin.roleAccountReadOnly'))}</span></span>
                    <span id="adm-rm-status" class="adm-rm-status is-active">
                        <span class="adm-dot adm-dot--xs adm-dot--success"></span>
                        <span id="adm-rm-status-text">${esc(t('admin.statusActiveShort'))}</span>
                    </span>
                </div>
                <div class="adm-rm-account-card">
                    <div id="adm-rm-avatar" class="adm-rm-avatar">FB</div>
                    <div class="adm-rm-account-info">
                        <div class="adm-rm-name-row">
                            <strong id="adm-rm-name"></strong>
                            <span class="adm-rm-lock-ico" title="${esc(t('admin.roleAccountReadOnly'))}">${icon('lock', 'ico-xs', '1.9')}</span>
                        </div>
                        <div class="adm-rm-meta">
                            <span id="adm-rm-handle"></span>
                            <span class="adm-rm-sep">•</span>
                            <span id="adm-rm-email"></span>
                        </div>
                    </div>
                </div>
            </div>
            <div>
                <div class="adm-rm-section-head">
                    <span class="adm-rm-section-title adm-rm-section-title--strong">${icon('sliders', 'ico-xs', '2')}<span>${esc(t('admin.roleSectionTitle'))}</span></span>
                    <span class="adm-rm-hint">${esc(t('admin.roleSelectOne'))}</span>
                </div>
                <div class="adm-rm-role-list" id="adm-rm-role-list">
                    ${renderRoleOption({
                        role: 'USER',
                        ico: 'user',
                        title: t('admin.roleUser'),
                        tag: t('admin.roleDefaultTag'),
                        tagCls: 'is-default',
                        desc: t('admin.roleUserDesc'),
                    })}
                    ${renderRoleOption({
                        role: 'ADMIN',
                        ico: 'crown',
                        title: t('admin.roleAdmin'),
                        tag: t('admin.roleAdminTag'),
                        tagCls: 'is-admin',
                        desc: t('admin.roleAdminDesc'),
                    })}
                </div>
                <div id="adm-rm-change" class="adm-rm-change" hidden>
                    ${icon('arrowRight', 'ico-xs', '2')}
                    <span id="adm-rm-change-text"></span>
                </div>
            </div>
        </div>
        <div class="adm-rm-foot">
            <button type="button" id="adm-rm-cancel" class="adm-btn">${esc(t('common.cancel'))}</button>
            <button type="button" id="adm-rm-save" class="adm-btn adm-btn--primary" disabled>${icon('check', 'ico-xs', '2.2')}<span>${esc(t('admin.saveRoleBtn'))}</span></button>
        </div>
    </dialog>`;
}

export function createRoleModalController(root, { api, toast, onSaved }) {
    const dlg = root.querySelector('#adm-role-dialog');
    const titleEl = root.querySelector('#adm-rm-title');
    const statusEl = root.querySelector('#adm-rm-status');
    const statusText = root.querySelector('#adm-rm-status-text');
    const avatarEl = root.querySelector('#adm-rm-avatar');
    const nameEl = root.querySelector('#adm-rm-name');
    const handleEl = root.querySelector('#adm-rm-handle');
    const emailEl = root.querySelector('#adm-rm-email');
    const changeBox = root.querySelector('#adm-rm-change');
    const changeText = root.querySelector('#adm-rm-change-text');
    const saveBtn = root.querySelector('#adm-rm-save');
    const roleBtns = [...root.querySelectorAll('[data-role-choice]')];

    let target = null;
    let savedRole = 'USER';
    let selectedRole = 'USER';

    const syncUi = () => {
        for (const btn of roleBtns) {
            btn.classList.toggle('is-selected', btn.dataset.roleChoice === selectedRole);
        }
        const changed = selectedRole !== savedRole;
        if (saveBtn) saveBtn.disabled = !changed;
        if (changeBox) changeBox.hidden = !changed;
        if (changed && changeText) {
            changeText.textContent = t('admin.roleChangeNotice', {
                from: roleLabel(savedRole),
                to: roleLabel(selectedRole),
            });
        }
    };

    const close = () => {
        target = null;
        dlg?.close();
    };

    const open = (userRow) => {
        target = userRow;
        savedRole = userRow.role === 'ADMIN' ? 'ADMIN' : 'USER';
        selectedRole = savedRole;
        const isLocked = userRow.status === 'LOCKED';

        if (titleEl) titleEl.textContent = t('admin.roleModalTitle', { name: userRow.display_name || '' });
        if (nameEl) nameEl.textContent = userRow.display_name || '—';
        if (handleEl) handleEl.textContent = userRow.username ? `@${userRow.username}` : '—';
        if (emailEl) emailEl.textContent = userRow.email || '—';
        if (statusEl) {
            statusEl.classList.toggle('is-locked', isLocked);
            statusEl.classList.toggle('is-active', !isLocked);
            const dot = statusEl.querySelector('.adm-dot');
            if (dot) {
                dot.classList.toggle('adm-dot--danger', isLocked);
                dot.classList.toggle('adm-dot--success', !isLocked);
            }
        }
        if (statusText) statusText.textContent = t(isLocked ? 'admin.statusLocked' : 'admin.statusActiveShort');
        if (avatarEl) {
            avatarEl.innerHTML = userRow.avatar_key
                ? `<img src="${esc(userRow.avatar_key)}" alt="">`
                : esc(initials(userRow.display_name || 'FB'));
        }
        syncUi();
        dlg?.showModal();
    };

    for (const btn of roleBtns) {
        btn.addEventListener('click', () => {
            selectedRole = btn.dataset.roleChoice === 'ADMIN' ? 'ADMIN' : 'USER';
            syncUi();
        });
    }
    root.querySelector('#adm-rm-close')?.addEventListener('click', close);
    root.querySelector('#adm-rm-cancel')?.addEventListener('click', close);
    saveBtn?.addEventListener('click', async () => {
        if (!target || selectedRole === savedRole) return;
        saveBtn.disabled = true;
        try {
            await api(`/admin/users/${target.id}`, 'PATCH', { role: selectedRole });
            toast(
                t('admin.roleUpdatedToast', {
                    name: target.display_name || '',
                    role: roleLabel(selectedRole),
                })
            );
            close();
            await onSaved?.();
        } catch (err) {
            toast(err.message);
            syncUi();
        }
    });

    return { open, close };
}
