import { icon } from './icons.js';
import { formatDateTime, formatNumber, t, tCategory } from '../utils/preferences.js';

export const names = new Proxy(
    {},
    {
        get(_, prop) {
            if (typeof prop !== 'string') return undefined;
            const key = `status.${prop}`;
            const val = t(key);
            return val === key ? prop : val;
        },
    }
);

export const esc = (x) =>
    String(x ?? '').replace(
        /[&<>"']/g,
        (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]
    );
export const date = (x) => (x ? formatDateTime(x) : '—');
export const badge = (x) =>
    `<span class="badge ${esc(x?.toLowerCase())}">${esc(names[x] || x)}</span>`;
export const link = (p, label, c = '') => `<a href="${esc(p)}" class="${c}" data-nav>${esc(label)}</a>`;
export const btn = (label, a, c = 'secondary', d = {}) =>
    `<button type="button" class="${c}" data-act="${a}" ${Object.entries(d)
        .map(([k, v]) => `data-${k}="${esc(v)}"`)
        .join(' ')}>${esc(label)}</button>`;
export const empty = (label) => `<div class="empty">${esc(label)}</div>`;
export const opts = (items, v = '', placeholder = '') =>
    (placeholder ? `<option value="">${esc(placeholder)}</option>` : '') +
    items
        .map(
            (x) =>
                `<option value="${esc(x.id)}" ${x.id === v ? 'selected' : ''}>${esc(x.name)}</option>`
        )
        .join('');
export const catOpts = (cats, v = '', placeholder = '') =>
    opts(
        cats.map((c) => ({ id: c.id, name: tCategory(c.name) })),
        v,
        placeholder
    );
export const enums = (values, v = '', p = '') =>
    opts(
        values.map((id) => ({ id, name: names[id] || id })),
        v,
        p
    );
export const fm = (f) => Object.fromEntries(new FormData(f));
export const head = (title, s = '') =>
    `<div class="fb-page-head"><h1>${esc(title)}</h1><p>${esc(s)}</p></div>`;
export const pager = (m) =>
    m?.nextCursor
        ? `<div class="pagination">${btn(t('common.nextPageBtn'), 'next', 'secondary', { cursor: m.nextCursor })}</div>`
        : '';

function buildPageSlots(cur, total) {
    if (total <= 7) {
        return Array.from({ length: total }, (_, idx) => idx + 1);
    }
    if (cur <= 4) return [1, 2, 3, 4, 5, '…', total];
    if (cur >= total - 3) {
        return [1, '…', total - 4, total - 3, total - 2, total - 1, total];
    }
    return [1, '…', cur - 1, cur, cur + 1, '…', total];
}

function renderCompactPager(cur, total, attr, ariaLabel) {
    const pages = [];
    const addPage = (n) => {
        if (!pages.includes(n)) pages.push(n);
    };
    addPage(1);
    for (let n = Math.max(2, cur - 1); n <= Math.min(total - 1, cur + 1); n++) addPage(n);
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
    return `<nav class="fb-pagination fb-pagination--compact" aria-label="${esc(ariaLabel || t('common.pagination'))}">
        <button type="button" class="fb-page-btn fb-page-nav" ${attr}="${Math.max(1, cur - 1)}" ${cur <= 1 ? 'disabled' : ''} aria-label="${esc(t('common.prevPage'))}">${icon('chevronLeft', 'ico-xs', '2')}</button>
        ${parts.join('')}
        <button type="button" class="fb-page-btn fb-page-nav" ${attr}="${Math.min(total, cur + 1)}" ${cur >= total ? 'disabled' : ''} aria-label="${esc(t('common.nextPage'))}">${icon('chevronRight', 'ico-xs', '2')}</button>
    </nav>`;
}

export function numberedPager({
    page = 1,
    totalPages = 1,
    total = null,
    pageSize = null,
    attr = 'data-page',
    ariaLabel,
    compact = false,
    showSinglePage = false,
} = {}) {
    const cur = Math.max(1, Math.floor(Number(page) || 1));
    const totalP = Math.max(1, Math.floor(Number(totalPages) || 1));
    if (totalP <= 1 && !showSinglePage) return '';
    if (compact) return renderCompactPager(cur, totalP, attr, ariaLabel);

    const slots = buildPageSlots(cur, totalP);
    const buttons = slots
        .map((slot) =>
            slot === '…'
                ? '<span class="adv-page-ellipsis" aria-hidden="true">…</span>'
                : `<button type="button" class="adv-page-btn${slot === cur ? ' is-active' : ''}" ${attr}="${slot}"${slot === cur ? ' aria-current="page"' : ''}>${slot}</button>`
        )
        .join('');

    const hasRange = total != null && pageSize != null && Number(total) > 0;
    const startIdx = hasRange ? (cur - 1) * Number(pageSize) + 1 : 0;
    const endIdx = hasRange ? Math.min(cur * Number(pageSize), Number(total)) : 0;
    const infoHtml = hasRange
        ? `<span class="adv-page-info">${esc(t('advSearch.paginationInfo', { start: formatNumber(startIdx), end: formatNumber(endIdx), total: formatNumber(Number(total)) }))}</span>`
        : '';

    return `<nav class="adv-pagination-bar${hasRange ? '' : ' is-right-only'}" aria-label="${esc(ariaLabel || t('common.pagination'))}">
        ${infoHtml}
        <div class="adv-page-controls">
            <button type="button" class="adv-page-nav" ${attr}="${Math.max(1, cur - 1)}"${cur <= 1 ? ' disabled' : ''} aria-label="${esc(t('common.prevPage'))}">${icon('chevronLeft', 'ico-xs', '2')}<span>${esc(t('advSearch.prev'))}</span></button>
            ${buttons}
            <button type="button" class="adv-page-nav" ${attr}="${Math.min(totalP, cur + 1)}"${cur >= totalP ? ' disabled' : ''} aria-label="${esc(t('common.nextPage'))}"><span>${esc(t('advSearch.next'))}</span>${icon('chevronRight', 'ico-xs', '2')}</button>
        </div>
    </nav>`;
}
