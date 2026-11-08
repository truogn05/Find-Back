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
