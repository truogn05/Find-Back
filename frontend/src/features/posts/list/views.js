import { esc, enums, opts, numberedPager } from '../../../components/ui.js';
import { cards } from '../../../components/post-card.js';
import { icon, categoryIcon } from '../../../components/icons.js';
import { renderListingCard, shortProvince } from '../../../components/listing-card.js';
import { adminNav } from '../../admin/navigation.js';

export const EXPLORE_PAGE_SIZE = 24;
const CATEGORY_ORDER = ['Ví & Giấy tờ', 'Điện thoại & Laptop', 'Thú cưng', 'Chìa khóa', 'Balo & Túi xách', 'Trang sức', 'Khác'];

export function sortCategories(cats) {
    return [...cats].sort((a, b) => {
        const ia = CATEGORY_ORDER.indexOf(a.name);
        const ib = CATEGORY_ORDER.indexOf(b.name);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
}

export function skeletonCards(count = 6) {
    return Array.from(
        { length: count },
        () => '<div class="skel-card"><div class="fb-skel skel-media"></div><div class="skel-body"><div class="fb-skel skel-line"></div><div class="fb-skel skel-line skel-line--short"></div><div class="fb-skel skel-line skel-line--sm"></div></div></div>'
    ).join('');
}

export function buildPublicApiParams(q) {
    const p = new URLSearchParams();
    p.set('limit', String(EXPLORE_PAGE_SIZE));
    p.set('page', String(Math.max(1, Math.floor(Number(q.get('page')) || 1))));
    for (const k of ['q', 'location', 'type', 'areaId']) if (q.get(k)) p.set(k, q.get(k));
    if (q.get('categoryIds')) p.set('categoryIds', q.get('categoryIds'));
    else if (q.get('categoryId')) p.set('categoryId', q.get('categoryId'));
    if (q.get('hasReward') === '1') p.set('hasReward', '1');
    if (q.get('sort') === 'reward') p.set('sort', 'reward');
    return p;
}

export function buildNonPublicApiParams(q) {
    const p = new URLSearchParams(q);
    p.set('limit', String(EXPLORE_PAGE_SIZE));
    if (!p.get('page')) p.set('page', '1');
    return p;
}

function renderCatCheckboxes(cats, initCats) {
    return cats
        .map((c) => {
            const checked = initCats.has(c.id) ? 'checked' : '';
            return `<label class="explore-option-item"><input type="checkbox" class="explore-cat" value="${esc(c.id)}" ${checked}><span class="explore-cat-text">${categoryIcon(c.name, 'ico-xs')}<span>${esc(c.name)}</span></span></label>`;
        })
        .join('');
}

function renderAreaOptions(areas, initArea) {
    return areas
        .map((a) => `<option value="${esc(a.id)}" ${initArea === a.id ? 'selected' : ''}>${esc(shortProvince(a.name))}</option>`)
        .join('');
}

export function renderExploreMarkup({ posts, meta, cats, areas, q, isSkeleton = false }) {
    const initType = q.get('type') || '';
    const initCats = new Set((q.get('categoryIds') || q.get('categoryId') || '').split(',').map((x) => x.trim()).filter(Boolean));
    const initSort = q.get('sort') === 'reward' ? 'reward' : 'newest';
    const totalText = isSkeleton ? 'Đang cập nhật…' : `${Number(meta?.total ?? posts.length ?? 0)} tin phù hợp`;
    const gridHtml = isSkeleton
        ? skeletonCards(8)
        : posts.length
          ? posts.map(renderListingCard).join('')
          : '<div class="explore-empty">Không tìm thấy tin nào khớp bộ lọc.</div>';
    const pagerHtml = isSkeleton
        ? ''
        : numberedPager({ page: Number(meta?.page || 1), totalPages: Number(meta?.totalPages || 1), attr: 'data-page' });

    return `<div class="explore-head">
        <div><h1>Khám phá đồ thất lạc</h1><p>Hiển thị <strong id="explore-total">${totalText}</strong> trên toàn quốc</p></div>
        <div class="explore-sort"><span>Sắp xếp:</span><select id="explore-sort" aria-label="Sắp xếp kết quả"><option value="newest"${initSort === 'newest' ? ' selected' : ''}>Mới nhất</option><option value="reward"${initSort === 'reward' ? ' selected' : ''}>Ưu tiên có hậu tạ</option></select></div>
    </div>
    <div class="explore-layout">
        <aside class="explore-sidebar" id="explore-sidebar">
            <div class="explore-sidebar-head"><h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>Bộ lọc tìm kiếm</span></h2><button type="button" class="explore-reset-btn" id="explore-reset">Xóa lọc</button></div>
            <div class="explore-filter-group explore-filter-group--first"><span class="explore-filter-label">Từ khóa</span><div class="explore-search-input-wrap">${icon('search', 'ico-sm')}<input id="explore-q" type="text" value="${esc(q.get('q') || '')}" placeholder="Tai nghe, ví da, thú cưng..."></div></div>
            <div class="explore-filter-group"><span class="explore-filter-label">Loại tin</span><div class="explore-option-list">
                <label class="explore-option-item"><input type="radio" name="explore-type" value="" ${!initType ? 'checked' : ''}><span>Tất cả</span></label>
                <label class="explore-option-item"><input type="radio" name="explore-type" value="LOST" ${initType === 'LOST' ? 'checked' : ''}><span>Đồ thất lạc</span></label>
                <label class="explore-option-item"><input type="radio" name="explore-type" value="FOUND" ${initType === 'FOUND' ? 'checked' : ''}><span>Nhặt được đồ</span></label>
            </div></div>
            <div class="explore-filter-group"><span class="explore-filter-label">Danh mục</span><div class="explore-option-list">${renderCatCheckboxes(cats, initCats)}</div></div>
            <div class="explore-filter-group"><span class="explore-filter-label">Tỉnh / Thành phố</span><select id="explore-area" aria-label="Lọc theo tỉnh thành"><option value="">Tất cả khu vực</option>${renderAreaOptions(areas, q.get('areaId') || '')}</select></div>
            <label class="explore-reward-row"><span>Chỉ tin có hậu tạ</span><input type="checkbox" id="explore-reward" ${q.get('hasReward') === '1' ? 'checked' : ''}></label>
        </aside>
        <section><div class="explore-grid" id="explore-grid">${gridHtml}</div><div id="explore-pagination">${pagerHtml}</div></section>
    </div>`;
}

export function renderNonPublicExplore({ mode, path, q, cats, areas, r, isSkeleton = false }) {
    const pageTitle = mode === 'own' ? 'Tin của tôi' : 'Kiểm duyệt tin đăng';
    const subHtml = isSkeleton ? 'Đang tải danh sách tin…' : `Hiển thị <strong>${r.meta.total} tin phù hợp</strong>`;
    const mainHtml = isSkeleton
        ? `<div class="grid">${skeletonCards(6)}</div>`
        : cards(r.data) + numberedPager({ page: Number(r?.meta?.page || q.get('page') || 1), totalPages: Number(r?.meta?.totalPages || 1), attr: 'data-nav-page' });
    return `<div class="explore-head"><div><h1>${pageTitle}</h1><p>${subHtml}</p></div></div>
        ${mode === 'admin' ? adminNav() : ''}
        <div class="explore-layout">
            <aside class="explore-sidebar">
                <form class="explore-filter-form" data-form="filter">
                    <div class="explore-sidebar-head"><h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>Bộ lọc tin đăng</span></h2><a href="${path}" data-nav class="explore-reset-btn">Xóa lọc</a></div>
                    <div class="explore-filter-group explore-filter-group--first"><span class="explore-filter-label">Từ khóa</span><div class="explore-search-input-wrap">${icon('search', 'ico-sm')}<input name="q" value="${esc(q.get('q'))}" placeholder="Tai nghe, sách, ví…"></div></div>
                    <div class="explore-filter-group"><span class="explore-filter-label">Loại tin</span><select name="type" aria-label="Loại tin">${enums(['LOST', 'FOUND'], q.get('type'), 'Tất cả')}</select></div>
                    <div class="explore-filter-group"><span class="explore-filter-label">Danh mục</span><select name="categoryId" aria-label="Danh mục">${opts(cats, q.get('categoryId'), 'Tất cả')}</select></div>
                    <div class="explore-filter-group"><span class="explore-filter-label">Khu vực</span><select name="areaId" aria-label="Khu vực">${opts(areas, q.get('areaId'), 'Tất cả')}</select></div>
                    <div class="explore-filter-group"><span class="explore-filter-label">Trạng thái</span><select name="status" aria-label="Trạng thái">${enums(['PENDING', 'OPEN', 'REJECTED', 'RESERVED', 'RESOLVED', 'CLOSED', 'HIDDEN'], q.get('status'), 'Tất cả')}</select></div>
                    <div class="explore-filter-group"><span class="explore-filter-label">Khoảng thời gian</span><div class="explore-date-stack"><label>Từ ngày<input type="date" name="from" value="${esc(q.get('from'))}"></label><label>Đến ngày<input type="date" name="to" value="${esc(q.get('to'))}"></label></div></div>
                    <button class="primary explore-apply-btn">Lọc tin</button>
                </form>
            </aside>
            <div class="explore-main">${mainHtml}</div>
        </div>`;
}
