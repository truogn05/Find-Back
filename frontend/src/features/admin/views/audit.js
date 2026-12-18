import { api } from '../../../services/api.js';
import { esc, numberedPager } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { auditTagLabel, formatDateTime } from './shared.js';

function renderAuditShell() {
    return `<div class="adm-page">
        <div class="adm-head"><div><h1>Nhật ký hệ thống</h1><p>Lưu vết toàn bộ thao tác phân quyền, khóa/xóa tài khoản và xử lý báo cáo của quản trị viên.</p></div></div>
        <div class="explore-layout">
            <aside class="explore-sidebar">
                <div class="explore-sidebar-head">
                    <h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>Bộ lọc nhật ký</span></h2>
                    <button type="button" class="explore-reset-btn" id="adm-audit-reset">Xóa lọc</button>
                </div>
                <div class="explore-filter-group explore-filter-group--first">
                    <span class="explore-filter-label">Từ khóa</span>
                    <div class="explore-search-input-wrap">${icon('search', 'ico-sm')}<input id="adm-a-q" type="text" placeholder="Hành động, lý do, người thực hiện..."></div>
                </div>
                <div class="explore-filter-group">
                    <span class="explore-filter-label">Nhóm đối tượng</span>
                    <select id="adm-a-type" aria-label="Nhóm đối tượng">
                        <option value="">Tất cả nhóm</option>
                        <option value="USER">Tài khoản &amp; Phân quyền</option>
                        <option value="USER_REPORT">Báo cáo người dùng</option>
                        <option value="reports">Báo cáo bài đăng</option>
                        <option value="disputes">Tranh chấp bàn giao</option>
                        <option value="POST">Bài đăng</option>
                    </select>
                </div>
                <div class="explore-filter-group">
                    <span class="explore-filter-label">Khoảng thời gian</span>
                    <div class="explore-date-stack"><label>Từ ngày<input id="adm-a-from" type="date"></label><label>Đến ngày<input id="adm-a-to" type="date"></label></div>
                </div>
            </aside>
            <section class="adm-content-col">
                <div class="adm-table-card">
                    <div class="adm-table-meta"><span id="adm-a-count">Đang tải nhật ký…</span></div>
                    <div id="adm-a-list"></div>
                </div>
                <div id="adm-a-pager"></div>
            </section>
        </div>
    </div>`;
}

function renderAuditRow(a) {
    return `<div class="adm-audit-full-row">
        <div class="adm-audit-full-body">
            <div class="adm-audit-head-line">
                <span class="adm-kind-pill">${esc(auditTagLabel(a.target_type, a.action))}</span>
                <strong class="adm-row-title-inline">${esc(a.reason || a.action)}</strong>
            </div>
            <small class="adm-row-meta">Thực hiện bởi: ${esc(a.actor_email || a.actor_name || 'Hệ thống')} · Thao tác: ${esc(a.action)}</small>
        </div>
        <span class="adm-audit-time">${esc(formatDateTime(a.created_at))}</span>
    </div>`;
}

export async function mountAudit(root, ctx) {
    const { toast } = ctx;
    let disposed = false;
    let currentPage = 1;
    let searchTimer = null;

    root.innerHTML = renderAuditShell();
    const qInput = root.querySelector('#adm-a-q');
    const typeSelect = root.querySelector('#adm-a-type');
    const fromInput = root.querySelector('#adm-a-from');
    const toInput = root.querySelector('#adm-a-to');
    const countEl = root.querySelector('#adm-a-count');
    const listEl = root.querySelector('#adm-a-list');
    const pagerEl = root.querySelector('#adm-a-pager');

    async function fetchAudit(page = 1) {
        currentPage = page;
        const p = new URLSearchParams({ limit: '24', page: String(page) });
        if (qInput?.value.trim()) p.set('q', qInput.value.trim());
        if (typeSelect?.value) p.set('targetType', typeSelect.value);
        if (fromInput?.value) p.set('from', fromInput.value);
        if (toInput?.value) p.set('to', toInput.value);
        const res = await api('/admin/audit?' + p.toString());
        if (disposed) return;
        const rows = res.data || [];
        const meta = res.meta || { page: 1, totalPages: 1, total: rows.length };
        if (countEl) countEl.textContent = `Hiển thị ${rows.length} / ${meta.total} bản ghi nhật ký`;
        if (listEl) {
            listEl.innerHTML = rows.length
                ? rows.map(renderAuditRow).join('')
                : '<div class="adm-audit-empty">Không có bản ghi nhật ký nào phù hợp.</div>';
        }
        if (pagerEl) {
            pagerEl.innerHTML = numberedPager({ page: meta.page || 1, totalPages: meta.totalPages || 1, attr: 'data-a-page' });
        }
    }

    root.addEventListener('input', (ev) => {
        if (ev.target !== qInput) return;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => fetchAudit(1).catch((e) => toast(e.message)), 240);
    });
    root.addEventListener('change', (ev) => {
        if (ev.target === typeSelect || ev.target === fromInput || ev.target === toInput) {
            fetchAudit(1).catch((e) => toast(e.message));
        }
    });
    root.addEventListener('click', (ev) => {
        if (ev.target.closest('#adm-audit-reset')) {
            if (qInput) qInput.value = '';
            if (typeSelect) typeSelect.value = '';
            if (fromInput) fromInput.value = '';
            if (toInput) toInput.value = '';
            return fetchAudit(1).catch((e) => toast(e.message));
        }
        const pageBtn = ev.target.closest('[data-a-page]');
        if (pageBtn && !pageBtn.disabled) {
            const next = Number(pageBtn.dataset.aPage);
            if (next && next !== currentPage) fetchAudit(next).catch((e) => toast(e.message));
        }
    });

    try { await fetchAudit(1); } catch (err) { if (!disposed) toast(err.message); }
    return () => { disposed = true; clearTimeout(searchTimer); };
}
