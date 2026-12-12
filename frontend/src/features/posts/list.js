import { head, esc, enums, opts, link, numberedPager } from '../../components/ui.js';
import { cards } from '../../components/post-card.js';
import { icon, categoryIcon } from '../../components/icons.js';
import { renderListingCard, shortProvince } from '../../components/listing-card.js';
import { api, peekApiCache, setApiCache } from '../../services/api.js';
import { catalogs, peekCatalogs } from './catalogs.js';
import { adminNav } from '../admin/navigation.js';

const CATEGORY_ORDER = [
    'Ví & Giấy tờ',
    'Điện thoại & Laptop',
    'Thú cưng',
    'Chìa khóa',
    'Balo & Túi xách',
    'Trang sức',
    'Khác',
];

let exploreState = null;

function sortCategories(cats) {
    return [...cats].sort((a, b) => {
        const ia = CATEGORY_ORDER.indexOf(a.name);
        const ib = CATEGORY_ORDER.indexOf(b.name);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
}

function skeletonCards(count = 6) {
    return Array.from(
        { length: count },
        () =>
            '<div class="skel-card"><div class="fb-skel skel-media"></div><div class="skel-body"><div class="fb-skel skel-line"></div><div class="fb-skel skel-line skel-line--short"></div><div class="fb-skel skel-line skel-line--sm"></div></div></div>'
    ).join('');
}

const EXPLORE_PAGE_SIZE = 24;

function buildPublicApiParams(q) {
    const p = new URLSearchParams();
    p.set('limit', String(EXPLORE_PAGE_SIZE));
    const pageNum = Math.max(1, Math.floor(Number(q.get('page')) || 1));
    p.set('page', String(pageNum));
    if (q.get('q')) p.set('q', q.get('q'));
    if (q.get('location')) p.set('location', q.get('location'));
    if (q.get('type')) p.set('type', q.get('type'));
    if (q.get('categoryIds')) p.set('categoryIds', q.get('categoryIds'));
    else if (q.get('categoryId')) p.set('categoryId', q.get('categoryId'));
    if (q.get('areaId')) p.set('areaId', q.get('areaId'));
    if (q.get('hasReward') === '1') p.set('hasReward', '1');
    if (q.get('sort') === 'reward') p.set('sort', 'reward');
    return p;
}

function buildNonPublicApiParams(q) {
    const p = new URLSearchParams(q);
    p.set('limit', String(EXPLORE_PAGE_SIZE));
    if (!p.get('page')) p.set('page', '1');
    return p;
}

function renderExploreMarkup({ posts, meta, cats, areas, q, isSkeleton = false }) {
    const initQ = q.get('q') || '';
    const initType = q.get('type') || '';
    const initCats = new Set(
        (q.get('categoryIds') || q.get('categoryId') || '')
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean)
    );
    const initArea = q.get('areaId') || '';
    const initReward = q.get('hasReward') === '1';
    const initSort = q.get('sort') === 'reward' ? 'reward' : 'newest';
    const total = Number(meta?.total ?? posts.length ?? 0);
    const curPage = Number(meta?.page || 1);
    const totalPages = Number(meta?.totalPages || 1);
    return `<div class="explore-head">
        <div>
            <h1>Khám phá đồ thất lạc</h1>
            <p>Hiển thị <strong id="explore-total">${isSkeleton ? 'Đang cập nhật…' : `${total} tin phù hợp`}</strong> trên toàn quốc</p>
        </div>
        <div class="explore-sort">
            <span>Sắp xếp:</span>
            <select id="explore-sort" aria-label="Sắp xếp kết quả">
                <option value="newest"${initSort === 'newest' ? ' selected' : ''}>Mới nhất</option>
                <option value="reward"${initSort === 'reward' ? ' selected' : ''}>Ưu tiên có hậu tạ</option>
            </select>
        </div>
    </div>
    <div class="explore-layout">
        <aside class="explore-sidebar" id="explore-sidebar">
            <div class="explore-sidebar-head">
                <h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>Bộ lọc tìm kiếm</span></h2>
                <button type="button" class="explore-reset-btn" id="explore-reset">Xóa lọc</button>
            </div>

            <div class="explore-filter-group explore-filter-group--first">
                <span class="explore-filter-label">Từ khóa</span>
                <div class="explore-search-input-wrap">
                    ${icon('search', 'ico-sm')}
                    <input id="explore-q" type="text" value="${esc(initQ)}" placeholder="Tai nghe, ví da, thú cưng...">
                </div>
            </div>

            <div class="explore-filter-group">
                <span class="explore-filter-label">Loại tin</span>
                <div class="explore-option-list">
                    <label class="explore-option-item"><input type="radio" name="explore-type" value="" ${!initType ? 'checked' : ''}><span>Tất cả</span></label>
                    <label class="explore-option-item"><input type="radio" name="explore-type" value="LOST" ${initType === 'LOST' ? 'checked' : ''}><span>Đồ thất lạc</span></label>
                    <label class="explore-option-item"><input type="radio" name="explore-type" value="FOUND" ${initType === 'FOUND' ? 'checked' : ''}><span>Nhặt được đồ</span></label>
                </div>
            </div>

            <div class="explore-filter-group">
                <span class="explore-filter-label">Danh mục</span>
                <div class="explore-option-list">
                    ${cats
                        .map(
                            (c) => `<label class="explore-option-item">
                                <input type="checkbox" class="explore-cat" value="${esc(c.id)}" ${initCats.has(c.id) ? 'checked' : ''}>
                                <span class="explore-cat-text">${categoryIcon(c.name, 'ico-xs')}<span>${esc(c.name)}</span></span>
                            </label>`
                        )
                        .join('')}
                </div>
            </div>

            <div class="explore-filter-group">
                <span class="explore-filter-label">Tỉnh / Thành phố</span>
                <select id="explore-area" aria-label="Lọc theo tỉnh thành">
                    <option value="">Tất cả khu vực</option>
                    ${areas
                        .map(
                            (a) =>
                                `<option value="${esc(a.id)}" ${initArea === a.id ? 'selected' : ''}>${esc(shortProvince(a.name))}</option>`
                        )
                        .join('')}
                </select>
            </div>

            <label class="explore-reward-row">
                <span>Chỉ tin có hậu tạ</span>
                <input type="checkbox" id="explore-reward" ${initReward ? 'checked' : ''}>
            </label>
        </aside>

        <section>
            <div class="explore-grid" id="explore-grid">
                ${isSkeleton ? skeletonCards(8) : posts.length ? posts.map(renderListingCard).join('') : '<div class="explore-empty">Không tìm thấy tin nào khớp bộ lọc.</div>'}
            </div>
            <div id="explore-pagination">
                ${isSkeleton ? '' : numberedPager({ page: curPage, totalPages, attr: 'data-page' })}
            </div>
        </section>
    </div>`;
}

function renderNonPublicExplore({ mode, path, q, cats, areas, r, isSkeleton = false }) {
    const pageTitle = mode === 'own' ? 'Tin của tôi' : 'Kiểm duyệt tin đăng';
    const curPage = Number(r?.meta?.page || q.get('page') || 1);
    const totalPages = Number(r?.meta?.totalPages || 1);
    return `<div class="explore-head">
            <div>
                <h1>${pageTitle}</h1>
                <p>${isSkeleton ? 'Đang tải danh sách tin…' : `Hiển thị <strong>${r.meta.total} tin phù hợp</strong>`}</p>
            </div>
        </div>
        ${mode === 'admin' ? adminNav() : ''}
        <div class="explore-layout">
            <aside class="explore-sidebar">
                <form class="explore-filter-form" data-form="filter">
                    <div class="explore-sidebar-head">
                        <h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>Bộ lọc tin đăng</span></h2>
                        <a href="${path}" data-nav class="explore-reset-btn">Xóa lọc</a>
                    </div>
                    <div class="explore-filter-group explore-filter-group--first">
                        <span class="explore-filter-label">Từ khóa</span>
                        <div class="explore-search-input-wrap">
                            ${icon('search', 'ico-sm')}
                            <input name="q" value="${esc(q.get('q'))}" placeholder="Tai nghe, sách, ví…">
                        </div>
                    </div>
                    <div class="explore-filter-group">
                        <span class="explore-filter-label">Loại tin</span>
                        <select name="type" aria-label="Loại tin">${enums(['LOST', 'FOUND'], q.get('type'), 'Tất cả')}</select>
                    </div>
                    <div class="explore-filter-group">
                        <span class="explore-filter-label">Danh mục</span>
                        <select name="categoryId" aria-label="Danh mục">${opts(cats, q.get('categoryId'), 'Tất cả')}</select>
                    </div>
                    <div class="explore-filter-group">
                        <span class="explore-filter-label">Khu vực</span>
                        <select name="areaId" aria-label="Khu vực">${opts(areas, q.get('areaId'), 'Tất cả')}</select>
                    </div>
                    <div class="explore-filter-group">
                        <span class="explore-filter-label">Trạng thái</span>
                        <select name="status" aria-label="Trạng thái">${enums(['PENDING', 'OPEN', 'REJECTED', 'RESERVED', 'RESOLVED', 'CLOSED', 'HIDDEN'], q.get('status'), 'Tất cả')}</select>
                    </div>
                    <div class="explore-filter-group">
                        <span class="explore-filter-label">Khoảng thời gian</span>
                        <div class="explore-date-stack">
                            <label>Từ ngày<input type="date" name="from" value="${esc(q.get('from'))}"></label>
                            <label>Đến ngày<input type="date" name="to" value="${esc(q.get('to'))}"></label>
                        </div>
                    </div>
                    <button class="primary explore-apply-btn">Lọc tin</button>
                </form>
            </aside>
            <div class="explore-main">
                ${isSkeleton ? `<div class="grid">${skeletonCards(6)}</div>` : `${cards(r.data)}${numberedPager({ page: curPage, totalPages, attr: 'data-nav-page' })}`}
            </div>
        </div>`;
}

export function exploreShell(mode = 'public') {
    const q = new URLSearchParams(location.search);
    const cachedCat = peekCatalogs();
    const cats = cachedCat ? sortCategories(cachedCat[0]) : [];
    const areas = cachedCat ? cachedCat[1] : [];
    const path = mode === 'own' ? '/me/posts' : mode === 'admin' ? '/admin/posts' : '/posts';
    if (mode !== 'public') {
        const apiPath = path + '?' + buildNonPublicApiParams(q);
        const cached = peekApiCache(apiPath)?.data || null;
        return renderNonPublicExplore({
            mode,
            path,
            q,
            cats,
            areas,
            r: cached,
            isSkeleton: !cached,
        });
    }
    const apiPath = '/posts?' + buildPublicApiParams(q);
    const cachedRes = peekApiCache(apiPath)?.data || null;
    return renderExploreMarkup({
        posts: cachedRes?.data || [],
        meta: cachedRes?.meta || null,
        cats,
        areas,
        q,
        isSkeleton: !cachedRes,
    });
}

export async function listPosts(mode = 'public', { signal } = {}) {
    const q = new URLSearchParams(location.search);
    const path = mode === 'own' ? '/me/posts' : mode === 'admin' ? '/admin/posts' : '/posts';
    const apiPath =
        mode === 'public'
            ? '/posts?' + buildPublicApiParams(q)
            : path + '?' + buildNonPublicApiParams(q);
    const [[rawCats, areas], r] = await Promise.all([
        catalogs({ signal }),
        api(apiPath, 'GET', undefined, false, true, undefined, signal),
    ]);
    setApiCache(apiPath, r);
    const cats = sortCategories(rawCats);

    if (mode !== 'public') {
        return renderNonPublicExplore({ mode, path, q, cats, areas, r });
    }

    const posts = r.data || [];
    const meta = r.meta || { page: 1, totalPages: 1, total: posts.length };
    exploreState = { posts, meta, cats, areas };
    return renderExploreMarkup({ posts, meta, cats, areas, q });
}

export function mountExplore(root) {
    if (!exploreState) return () => {};
    const ac = new AbortController();
    const { signal } = ac;

    const qInput = root.querySelector('#explore-q');
    const areaSelect = root.querySelector('#explore-area');
    const rewardCheck = root.querySelector('#explore-reward');
    const sortSelect = root.querySelector('#explore-sort');
    const grid = root.querySelector('#explore-grid');
    const totalEl = root.querySelector('#explore-total');
    const paginationEl = root.querySelector('#explore-pagination');
    if (!grid) return () => {};

    let timer = null;
    let fetchCtrl = null;
    let currentPage = Number(exploreState.meta?.page || 1);

    function collectParams(targetPage = 1) {
        const kw = (qInput?.value || '').trim();
        const type = root.querySelector('input[name="explore-type"]:checked')?.value || '';
        const catIds = [...root.querySelectorAll('.explore-cat:checked')].map((el) => el.value);
        const areaId = areaSelect?.value || '';
        const onlyReward = Boolean(rewardCheck?.checked);
        const sort = sortSelect?.value || 'newest';

        const urlParams = new URLSearchParams();
        if (kw) urlParams.set('q', kw);
        if (type) urlParams.set('type', type);
        if (catIds.length === 1) urlParams.set('categoryId', catIds[0]);
        else if (catIds.length > 1) urlParams.set('categoryIds', catIds.join(','));
        if (areaId) urlParams.set('areaId', areaId);
        if (onlyReward) urlParams.set('hasReward', '1');
        if (sort === 'reward') urlParams.set('sort', 'reward');
        if (targetPage > 1) urlParams.set('page', String(targetPage));

        const apiParams = buildPublicApiParams(urlParams);
        apiParams.set('page', String(targetPage));
        return { urlParams, apiParams };
    }

    async function loadPage(targetPage = 1, scrollTop = false) {
        currentPage = Math.max(1, targetPage);
        const { urlParams, apiParams } = collectParams(currentPage);
        const nextUrl = '/posts' + (urlParams.toString() ? '?' + urlParams.toString() : '');
        history.replaceState({}, '', nextUrl);

        fetchCtrl?.abort();
        fetchCtrl = new AbortController();
        const combinedSignal = AbortSignal.any
            ? AbortSignal.any([signal, fetchCtrl.signal])
            : fetchCtrl.signal;

        grid.innerHTML = skeletonCards(8);
        try {
            const apiPath = '/posts?' + apiParams.toString();
            const r = await api(apiPath, 'GET', undefined, false, true, undefined, combinedSignal);
            setApiCache(apiPath, r);
            const list = r?.data || [];
            const meta = r?.meta || { page: currentPage, totalPages: 1, total: list.length };
            currentPage = Number(meta.page || currentPage);
            exploreState = { ...exploreState, posts: list, meta };

            if (totalEl) totalEl.textContent = `${Number(meta.total || 0)} tin phù hợp`;
            grid.innerHTML = list.length
                ? list.map(renderListingCard).join('')
                : '<div class="explore-empty">Không tìm thấy tin nào khớp bộ lọc.</div>';
            if (paginationEl) {
                paginationEl.innerHTML = numberedPager({
                    page: currentPage,
                    totalPages: Number(meta.totalPages || 1),
                    attr: 'data-page',
                });
            }
            if (scrollTop) {
                root.querySelector('.explore-head')?.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start',
                });
            }
        } catch (err) {
            if (err?.name === 'AbortError') return;
            grid.innerHTML = '<div class="explore-empty">Không thể tải danh sách tin đăng.</div>';
        }
    }

    root.addEventListener(
        'input',
        (ev) => {
            if (ev.target === qInput) {
                clearTimeout(timer);
                timer = setTimeout(() => loadPage(1), 240);
            }
        },
        { signal }
    );

    root.addEventListener(
        'change',
        (ev) => {
            if (
                ev.target.matches(
                    'input[name="explore-type"], .explore-cat, #explore-area, #explore-reward, #explore-sort'
                )
            ) {
                loadPage(1);
            }
        },
        { signal }
    );

    root.addEventListener(
        'click',
        (ev) => {
            if (ev.target.closest('#explore-reset')) {
                if (qInput) qInput.value = '';
                const allRadio = root.querySelector('input[name="explore-type"][value=""]');
                if (allRadio) allRadio.checked = true;
                root.querySelectorAll('.explore-cat').forEach((el) => {
                    el.checked = false;
                });
                if (areaSelect) areaSelect.value = '';
                if (rewardCheck) rewardCheck.checked = false;
                if (sortSelect) sortSelect.value = 'newest';
                loadPage(1);
                return;
            }
            const pageBtn = ev.target.closest('#explore-pagination [data-page]');
            if (pageBtn && !pageBtn.disabled) {
                const nextPage = Number(pageBtn.dataset.page);
                if (Number.isFinite(nextPage) && nextPage >= 1 && nextPage !== currentPage) {
                    loadPage(nextPage, true);
                }
            }
        },
        { signal }
    );

    return () => {
        clearTimeout(timer);
        fetchCtrl?.abort();
        ac.abort();
    };
}
