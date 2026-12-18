import { post, api, user as currentUser } from '../../../services/api.js';
import { esc, numberedPager } from '../../../components/ui.js';
import { icon, initials } from '../../../components/icons.js';
import { ask } from '../../../components/dialog.js';
import { formatShortDate, userModalMarkup, deleteModalMarkup } from './shared.js';

function renderUsersShell() {
    return `<div class="adm-page">
        <div class="adm-head">
            <div><h1>Quản lý tài khoản</h1><p>Thêm mới, phân quyền quản trị, xem trang cá nhân, khóa hoặc xóa tài khoản vi phạm.</p></div>
            <div class="adm-head-actions">
                <button type="button" id="adm-add-user-btn" class="adm-btn adm-btn--primary">${icon('plus', 'ico-sm', '2.2')}<span>Thêm tài khoản mới</span></button>
            </div>
        </div>
        <div class="explore-layout">
            <aside class="explore-sidebar">
                <div class="explore-sidebar-head">
                    <h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>Bộ lọc tài khoản</span></h2>
                    <button type="button" class="explore-reset-btn" id="adm-users-reset">Xóa lọc</button>
                </div>
                <div class="explore-filter-group explore-filter-group--first">
                    <span class="explore-filter-label">Từ khóa</span>
                    <div class="explore-search-input-wrap">${icon('search', 'ico-sm')}<input id="adm-u-q" type="text" placeholder="Tên, email hoặc @username..."></div>
                </div>
                <div class="explore-filter-group">
                    <span class="explore-filter-label">Vai trò</span>
                    <select id="adm-u-role" aria-label="Lọc theo vai trò"><option value="">Tất cả vai trò</option><option value="ADMIN">Quản trị viên</option><option value="USER">Thành viên</option></select>
                </div>
                <div class="explore-filter-group">
                    <span class="explore-filter-label">Trạng thái</span>
                    <select id="adm-u-status" aria-label="Lọc theo trạng thái"><option value="">Tất cả trạng thái</option><option value="ACTIVE">Đang hoạt động</option><option value="LOCKED">Đã khóa</option></select>
                </div>
            </aside>
            <section class="adm-content-col">
                <div class="adm-table-card">
                    <div class="adm-table-meta"><span id="adm-u-count">Đang tải danh sách tài khoản…</span></div>
                    <div class="adm-table-wrap">
                        <table class="adm-table">
                            <thead><tr><th>Người dùng</th><th>Vai trò</th><th>Trạng thái</th><th>Ngày tham gia</th><th class="adm-text-right">Thao tác</th></tr></thead>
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
        <td><span class="adm-role-pill ${isAdmin ? 'is-admin' : 'is-user'}">${isAdmin ? 'Quản trị viên' : 'Thành viên'}</span></td>
        <td><span class="adm-status-chip ${isLocked ? 'is-locked' : 'is-active'}"><span class="adm-dot adm-dot--xs ${dotClass}"></span><span>${isLocked ? 'Đã khóa' : 'Hoạt động'}</span></span></td>
        <td class="adm-cell-date">${esc(formatShortDate(u.created_at))}</td>
        <td class="adm-text-right"><div class="adm-row-actions">
            <a href="/users/${esc(u.id)}" data-nav class="adm-btn adm-btn--sm" title="Xem trang cá nhân">Xem TCN</a>
            <button type="button" class="adm-btn adm-btn--sm" data-u-edit="${esc(u.id)}">Phân quyền</button>
            <button type="button" class="adm-btn adm-btn--sm ${lockCls}" data-u-lock="${esc(u.id)}" ${isAdmin ? 'disabled' : ''}>${isLocked ? 'Mở khóa' : 'Khóa'}</button>
            <button type="button" class="adm-btn adm-btn--sm adm-btn--danger" data-u-del="${esc(u.id)}" ${isSelf || isAdmin ? 'disabled' : ''} title="Xóa tài khoản" aria-label="Xóa tài khoản">${icon('trash', 'ico-xs', '1.8')}</button>
        </div></td>
    </tr>`;
}

function openUserModal(root, userDlg, userForm, target) {
    if (!target) {
        root.querySelector('#adm-ufm-title').textContent = 'Thêm tài khoản mới';
        userForm?.reset();
        root.querySelector('#adm-ufm-id').value = '';
        root.querySelector('#adm-ufm-pw-wrap').hidden = false;
        root.querySelector('#adm-ufm-pw').required = true;
    } else {
        root.querySelector('#adm-ufm-title').textContent = `Phân quyền & Sửa: ${target.display_name}`;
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
            const r = await ask(nextStatus === 'LOCKED' ? 'Khóa tài khoản' : 'Mở khóa tài khoản', `Nhập lý do ${nextStatus === 'LOCKED' ? 'khóa' : 'mở khóa'} tài khoản ${target.display_name}.`);
            if (!r) return;
            try {
                await api(`/admin/users/${target.id}/status`, 'PATCH', { ...r, status: nextStatus });
                toast(nextStatus === 'LOCKED' ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.');
                await fetchUsers(getPage());
            } catch (err) { toast(err.message); }
            return;
        }
        const delBtn = ev.target.closest('[data-u-del]');
        if (delBtn && !delBtn.disabled) {
            const target = getRows().find((x) => x.id === delBtn.dataset.uDel);
            if (!target) return;
            pendingDeleteUser = target;
            root.querySelector('#adm-del-desc').textContent = `Bạn có chắc muốn xóa tài khoản "${target.display_name}" (${target.email}) khỏi hệ thống?`;
            return delDlg?.showModal();
        }
        const confirmBtn = ev.target.closest('#adm-del-confirm');
        if (confirmBtn && pendingDeleteUser) {
            confirmBtn.disabled = true;
            try {
                await api(`/admin/users/${pendingDeleteUser.id}`, 'DELETE');
                delDlg?.close();
                pendingDeleteUser = null;
                toast('Đã xóa tài khoản.');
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
                toast('Đã cập nhật thông tin & phân quyền tài khoản.');
            } else {
                payload.password = String(fd.get('password') || '');
                await post('/admin/users', payload);
                toast('Đã tạo tài khoản mới.');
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
        if (countEl) countEl.textContent = `Hiển thị ${currentRows.length} / ${meta.total} tài khoản`;
        if (tbody) {
            tbody.innerHTML = currentRows.length
                ? currentRows.map(renderUserRow).join('')
                : '<tr><td colspan="5" class="adm-table-empty">Không tìm thấy tài khoản nào phù hợp.</td></tr>';
        }
        if (pagerEl) {
            pagerEl.innerHTML = numberedPager({ page: meta.page || 1, totalPages: meta.totalPages || 1, attr: 'data-u-page' });
        }
    }

    const stopEvents = bindUserEvents(root, { toast, fetchUsers, getRows: () => currentRows, getPage: () => currentPage });
    try { await fetchUsers(1); } catch (err) { if (!disposed) toast(err.message); }
    return () => { disposed = true; stopEvents(); };
}
