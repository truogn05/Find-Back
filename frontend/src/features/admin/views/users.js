import { post, api, user as currentUser } from '../../../services/api.js';
import { esc, numberedPager } from '../../../components/ui.js';
import { icon, initials } from '../../../components/icons.js';
import { ask } from '../../../components/dialog.js';
import { formatNumber, t } from '../../../utils/preferences.js';
import { formatShortDate, userModalMarkup, deleteModalMarkup } from './shared.js';

function renderUsersShell() {
    return `<div class="adm-page">
        <div class="adm-head">
            <div><h1>${esc(t('admin.usersTitle'))}</h1><p>${esc(t('admin.usersSub'))}</p></div>
            <div class="adm-head-actions">
                <button type="button" id="adm-add-user-btn" class="adm-btn adm-btn--primary">${icon('plus', 'ico-sm', '2.2')}<span>${esc(t('admin.addNewUserBtn'))}</span></button>
            </div>
        </div>
        <div class="explore-layout">
            <aside class="explore-sidebar">
                <div class="explore-sidebar-head">
                    <h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>${esc(t('admin.filterUsers'))}</span></h2>
                    <button type="button" class="explore-reset-btn" id="adm-users-reset">${esc(t('admin.clearFilters'))}</button>
                </div>
                <div class="explore-filter-group explore-filter-group--first">
                    <span class="explore-filter-label">${esc(t('admin.keywordLabel'))}</span>
                    <div class="explore-search-input-wrap">${icon('search', 'ico-sm')}<input id="adm-u-q" type="text" placeholder="${esc(t('admin.searchUserPh'))}"></div>
                </div>
                <div class="explore-filter-group">
                    <span class="explore-filter-label">${esc(t('admin.roleLabel'))}</span>
                    <select id="adm-u-role" aria-label="${esc(t('admin.filterRoleAria'))}"><option value="">${esc(t('admin.allRoles'))}</option><option value="ADMIN">${esc(t('admin.roleAdmin'))}</option><option value="USER">${esc(t('admin.roleUser'))}</option></select>
                </div>
                <div class="explore-filter-group">
                    <span class="explore-filter-label">${esc(t('admin.colStatus'))}</span>
                    <select id="adm-u-status" aria-label="${esc(t('admin.filterStatusAria'))}"><option value="">${esc(t('admin.allStatuses'))}</option><option value="ACTIVE">${esc(t('admin.statusActive'))}</option><option value="LOCKED">${esc(t('admin.statusLocked'))}</option></select>
                </div>
            </aside>
            <section class="adm-content-col">
                <div class="adm-table-card">
                    <div class="adm-table-meta"><span id="adm-u-count">${esc(t('admin.loadingUsers'))}</span></div>
                    <div class="adm-table-wrap">
                        <table class="adm-table">
                            <thead><tr><th>${esc(t('admin.colUser'))}</th><th>${esc(t('admin.colRole'))}</th><th>${esc(t('admin.colStatus'))}</th><th>${esc(t('admin.colJoined'))}</th><th class="adm-text-right">${esc(t('admin.colActions'))}</th></tr></thead>
                            <tbody id="adm-u-tbody"></tbody>
                        </table>
                    </div>
                </div>
                <div id="adm-u-pager"></div>
            </section>
        </div>
    </div>${userModalMarkup()}${deleteModalMarkup()}`;
}

function renderUserRow(u) {
    const isLocked = u.status === 'LOCKED';
    const isSelf = currentUser?.id === u.id;
    const isAdmin = u.role === 'ADMIN';
    const handleText = u.username ? `@${u.username}` : '';
    const avatarHtml = u.avatar_key ? `<img src="${esc(u.avatar_key)}" alt="">` : esc(initials(u.display_name || 'FB'));
    const dotClass = isLocked ? 'adm-dot--danger' : 'adm-dot--success';
    const lockCls = isLocked ? 'adm-btn--ok' : 'adm-btn--warn';
    const subPrefix = handleText ? `${esc(handleText)} · ` : '';

    return `<tr>
        <td><div class="adm-user-cell">
            <div class="adm-user-badge-avatar${isLocked ? ' is-locked' : ''}">${avatarHtml}</div>
            <div class="adm-min-0"><strong class="adm-user-name">${esc(u.display_name)}</strong><small class="adm-row-meta">${subPrefix}${esc(u.email || '')}</small></div>
        </div></td>
        <td><span class="adm-role-pill ${isAdmin ? 'is-admin' : 'is-user'}">${esc(isAdmin ? t('admin.roleAdmin') : t('admin.roleUser'))}</span></td>
        <td><span class="adm-status-chip ${isLocked ? 'is-locked' : 'is-active'}"><span class="adm-dot adm-dot--xs ${dotClass}"></span><span>${esc(isLocked ? t('admin.statusLocked') : t('admin.statusActiveShort'))}</span></span></td>
        <td class="adm-cell-date">${esc(formatShortDate(u.created_at))}</td>
        <td class="adm-text-right"><div class="adm-row-actions">
            <a href="/users/${esc(u.id)}" data-nav class="adm-btn adm-btn--sm" title="${esc(t('admin.viewProfileTitle'))}">${esc(t('admin.viewProfileShort'))}</a>
            <button type="button" class="adm-btn adm-btn--sm" data-u-edit="${esc(u.id)}">${esc(t('admin.editRoleBtn'))}</button>
            <button type="button" class="adm-btn adm-btn--sm ${lockCls}" data-u-lock="${esc(u.id)}" ${isAdmin ? 'disabled' : ''}>${esc(isLocked ? t('admin.unlockBtn') : t('admin.lockBtn'))}</button>
            <button type="button" class="adm-btn adm-btn--sm adm-btn--danger" data-u-del="${esc(u.id)}" ${isSelf || isAdmin ? 'disabled' : ''} title="${esc(t('admin.deleteUserAria'))}" aria-label="${esc(t('admin.deleteUserAria'))}">${icon('trash', 'ico-xs', '1.8')}</button>
        </div></td>
    </tr>`;
}

function openUserModal(root, userDlg, userForm, target) {
    if (!target) {
        root.querySelector('#adm-ufm-title').textContent = t('admin.addUserTitle');
        userForm?.reset();
        root.querySelector('#adm-ufm-id').value = '';
        root.querySelector('#adm-ufm-pw-wrap').hidden = false;
        root.querySelector('#adm-ufm-pw').required = true;
    } else {
        root.querySelector('#adm-ufm-title').textContent = t('admin.editUserTitle', { name: target.display_name });
        root.querySelector('#adm-ufm-id').value = target.id;
        root.querySelector('#adm-ufm-name').value = target.display_name || '';
        root.querySelector('#adm-ufm-handle').value = target.username || '';
        root.querySelector('#adm-ufm-email').value = target.email || '';
        root.querySelector('#adm-ufm-role').value = target.role || 'USER';
        root.querySelector('#adm-ufm-pw-wrap').hidden = true;
        root.querySelector('#adm-ufm-pw').required = false;
    }
    userDlg?.showModal();
}

function bindUserEvents(root, { toast, fetchUsers, getRows, getPage }) {
    const qInput = root.querySelector('#adm-u-q');
    const roleSelect = root.querySelector('#adm-u-role');
    const statusSelect = root.querySelector('#adm-u-status');
    const userDlg = root.querySelector('#adm-user-dialog');
    const userForm = root.querySelector('#adm-user-form');
    const delDlg = root.querySelector('#adm-delete-dialog');
    let pendingDeleteUser = null;
    let searchTimer = null;

    root.addEventListener('input', (ev) => {
        if (ev.target !== qInput) return;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => fetchUsers(1).catch((e) => toast(e.message)), 240);
    });
    root.addEventListener('change', (ev) => {
        if (ev.target === roleSelect || ev.target === statusSelect) {
            fetchUsers(1).catch((e) => toast(e.message));
        }
    });
    root.addEventListener('click', async (ev) => {
        if (ev.target.closest('#adm-users-reset')) {
            if (qInput) qInput.value = '';
            if (roleSelect) roleSelect.value = '';
            if (statusSelect) statusSelect.value = '';
            return fetchUsers(1).catch((e) => toast(e.message));
        }
        if (ev.target.closest('#adm-add-user-btn')) return openUserModal(root, userDlg, userForm, null);
        const editBtn = ev.target.closest('[data-u-edit]');
        if (editBtn) {
            const target = getRows().find((x) => x.id === editBtn.dataset.uEdit);
            if (target) openUserModal(root, userDlg, userForm, target);
            return;
        }
        const lockBtn = ev.target.closest('[data-u-lock]');
        if (lockBtn && !lockBtn.disabled) {
            const target = getRows().find((x) => x.id === lockBtn.dataset.uLock);
            if (!target) return;
            const nextStatus = target.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
            const r = await ask(t(nextStatus === 'LOCKED' ? 'admin.lockTitle' : 'admin.unlockTitle'), t(nextStatus === 'LOCKED' ? 'admin.lockReasonPrompt' : 'admin.unlockReasonPrompt', { name: target.display_name }));
            if (!r) return;
            try {
                await api(`/admin/users/${target.id}/status`, 'PATCH', { ...r, status: nextStatus });
                toast(t(nextStatus === 'LOCKED' ? 'admin.userLocked' : 'admin.userUnlocked'));
                await fetchUsers(getPage());
            } catch (err) { toast(err.message); }
            return;
        }
        const delBtn = ev.target.closest('[data-u-del]');
        if (delBtn && !delBtn.disabled) {
            const target = getRows().find((x) => x.id === delBtn.dataset.uDel);
            if (!target) return;
            pendingDeleteUser = target;
            root.querySelector('#adm-del-desc').textContent = t('admin.deleteUserConfirmDesc', { name: target.display_name, email: target.email });
            return delDlg?.showModal();
        }
        const confirmBtn = ev.target.closest('#adm-del-confirm');
        if (confirmBtn && pendingDeleteUser) {
            confirmBtn.disabled = true;
            try {
                await api(`/admin/users/${pendingDeleteUser.id}`, 'DELETE');
                delDlg?.close();
                pendingDeleteUser = null;
                toast(t('admin.userDeleted'));
                await fetchUsers(getPage());
            } catch (err) { toast(err.message); } finally { confirmBtn.disabled = false; }
            return;
        }
        if (ev.target.closest('#adm-ufm-close') || ev.target.closest('#adm-ufm-cancel')) return userDlg?.close();
        if (ev.target.closest('#adm-del-close') || ev.target.closest('#adm-del-cancel')) {
            pendingDeleteUser = null;
            return delDlg?.close();
        }
        const pageBtn = ev.target.closest('[data-u-page]');
        if (pageBtn && !pageBtn.disabled) {
            const next = Number(pageBtn.dataset.uPage);
            if (next && next !== getPage()) fetchUsers(next).catch((e) => toast(e.message));
        }
    });
    userForm?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(userForm);
        const uid = String(fd.get('id') || '').trim();
        const submitBtn = userForm.querySelector('button[type=submit]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            const payload = {
                displayName: String(fd.get('displayName') || '').trim(),
                username: String(fd.get('username') || '').trim(),
                role: String(fd.get('role') || 'USER'),
                email: String(fd.get('email') || '').trim(),
            };
            if (uid) {
                await api(`/admin/users/${uid}`, 'PATCH', payload);
                toast(t('admin.userUpdated'));
            } else {
                payload.password = String(fd.get('password') || '');
                await post('/admin/users', payload);
                toast(t('admin.userCreated'));
            }
            userDlg?.close();
            await fetchUsers(getPage());
        } catch (err) { toast(err.message); } finally { if (submitBtn) submitBtn.disabled = false; }
    });

    return () => clearTimeout(searchTimer);
}

export async function mountUsers(root, ctx) {
    const { toast } = ctx;
    let disposed = false;
    let currentPage = 1;
    let currentRows = [];

    root.innerHTML = renderUsersShell();
    const qInput = root.querySelector('#adm-u-q');
    const roleSelect = root.querySelector('#adm-u-role');
    const statusSelect = root.querySelector('#adm-u-status');
    const countEl = root.querySelector('#adm-u-count');
    const tbody = root.querySelector('#adm-u-tbody');
    const pagerEl = root.querySelector('#adm-u-pager');

    async function fetchUsers(page = 1) {
        currentPage = page;
        const p = new URLSearchParams({ limit: '20', page: String(page) });
        if (qInput?.value.trim()) p.set('q', qInput.value.trim());
        if (roleSelect?.value) p.set('role', roleSelect.value);
        if (statusSelect?.value) p.set('status', statusSelect.value);
        const res = await api('/admin/users?' + p.toString());
        if (disposed) return;
        currentRows = res.data || [];
        const meta = res.meta || { page: 1, totalPages: 1, total: currentRows.length };
        if (countEl) countEl.textContent = t('admin.usersCount', { shown: formatNumber(currentRows.length), total: formatNumber(meta.total) });
        if (tbody) {
            tbody.innerHTML = currentRows.length
                ? currentRows.map(renderUserRow).join('')
                : `<tr><td colspan="5" class="adm-table-empty">${esc(t('admin.emptyUsers'))}</td></tr>`;
        }
        if (pagerEl) {
            pagerEl.innerHTML = numberedPager({
                page: meta.page || 1,
                totalPages: meta.totalPages || 1,
                total: Number(meta.total || 0),
                pageSize: Number(meta.limit || 20),
                attr: 'data-u-page',
            });
        }
    }

    const stopEvents = bindUserEvents(root, { toast, fetchUsers, getRows: () => currentRows, getPage: () => currentPage });
    try { await fetchUsers(1); } catch (err) { if (!disposed) toast(err.message); }
    return () => { disposed = true; stopEvents(); };
}
