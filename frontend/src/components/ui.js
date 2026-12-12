import { icon } from './icons.js';

export const names = {
    LOST: 'Mất đồ',
    FOUND: 'Nhặt được',
    PENDING: 'Chờ duyệt',
    OPEN: 'Đang mở',
    REJECTED: 'Từ chối',
    RESERVED: 'Đang bàn giao',
    RESOLVED: 'Đã tìm lại',
    CLOSED: 'Đã đóng',
    HIDDEN: 'Đã ẩn',
    SUBMITTED: 'Chờ phản hồi',
    ACCEPTED: 'Đã chấp nhận',
    CANCELLED: 'Đã hủy',
    DISPUTED: 'Tranh chấp',
    COMPLETED: 'Hoàn tất',
    ACTIVE: 'Hoạt động',
    LOCKED: 'Bị khóa',
    DISMISSED: 'Bác báo cáo',
    ACTIONED: 'Đã xử lý',
};
export const esc = (x) =>
    String(x ?? '').replace(
        /[&<>"']/g,
        (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]
    );
export const date = (x) =>
    x
        ? new Date(x).toLocaleString('vi-VN', {
              timeZone: 'Asia/Ho_Chi_Minh',
              dateStyle: 'short',
              timeStyle: 'short',
          })
        : '—';
export const badge = (x) =>
    `<span class="badge ${esc(x?.toLowerCase())}">${esc(names[x] || x)}</span>`;
export const link = (p, t, c = '') => `<a href="${esc(p)}" class="${c}" data-nav>${esc(t)}</a>`;
export const btn = (t, a, c = 'secondary', d = {}) =>
    `<button type="button" class="${c}" data-act="${a}" ${Object.entries(d)
        .map(([k, v]) => `data-${k}="${esc(v)}"`)
        .join(' ')}>${esc(t)}</button>`;
export const empty = (t) => `<div class="empty">${esc(t)}</div>`;
export const opts = (items, v = '', placeholder = '') =>
    (placeholder ? `<option value="">${esc(placeholder)}</option>` : '') +
    items
        .map(
            (x) =>
                `<option value="${esc(x.id)}" ${x.id === v ? 'selected' : ''}>${esc(x.name)}</option>`
        )
        .join('');
export const enums = (values, v = '', p = '') =>
    opts(
        values.map((id) => ({ id, name: names[id] || id })),
        v,
        p
    );
export const fm = (f) => Object.fromEntries(new FormData(f));
export const head = (t, s = '') =>
    `<div style="margin-bottom:20px"><h1>${esc(t)}</h1><p>${esc(s)}</p></div>`;
export const pager = (m) =>
    m?.nextCursor
        ? `<div class="pagination">${btn('Trang tiếp theo', 'next', 'secondary', { cursor: m.nextCursor })}</div>`
        : '';

export function numberedPager({
    page = 1,
    totalPages = 1,
    attr = 'data-page',
    ariaLabel = 'Phân trang',
    compact = false,
} = {}) {
    const cur = Math.max(1, Math.floor(Number(page) || 1));
    const total = Math.max(1, Math.floor(Number(totalPages) || 1));
    if (total <= 1) return '';

    const pages = [];
    const addPage = (n) => {
        if (!pages.includes(n)) pages.push(n);
    };
    addPage(1);
    for (let n = Math.max(2, cur - 1); n <= Math.min(total - 1, cur + 1); n++) {
        addPage(n);
    }
    if (total > 1) addPage(total);
    pages.sort((a, b) => a - b);

    const parts = [];
    let prev = 0;
    for (const n of pages) {
        if (prev && n - prev > 1) {
            parts.push('<span class="fb-page-ellipsis" aria-hidden="true">…</span>');
        }
        parts.push(
            `<button type="button" class="fb-page-btn${n === cur ? ' is-active' : ''}" ${attr}="${n}"${n === cur ? ' aria-current="page"' : ''}>${n}</button>`
        );
        prev = n;
    }

    return `<nav class="fb-pagination${compact ? ' fb-pagination--compact' : ''}" aria-label="${esc(ariaLabel)}">
        <button type="button" class="fb-page-btn fb-page-nav" ${attr}="${Math.max(1, cur - 1)}" ${cur <= 1 ? 'disabled' : ''} aria-label="Trang trước">${icon('chevronLeft', 'ico-xs', '2')}</button>
        ${parts.join('')}
        <button type="button" class="fb-page-btn fb-page-nav" ${attr}="${Math.min(total, cur + 1)}" ${cur >= total ? 'disabled' : ''} aria-label="Trang sau">${icon('chevronRight', 'ico-xs', '2')}</button>
    </nav>`;
}
