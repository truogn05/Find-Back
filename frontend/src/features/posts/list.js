import { head, esc, enums, opts, link, pager } from '../../components/ui.js';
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

function renderExploreMarkup({ allPosts, cats, areas, q, isSkeleton = false }) {
    const initQ = q.get('q') || '';
    const initType = q.get('type') || '';
    const initCat = q.get('categoryId') || '';
    const initArea = q.get('areaId') || '';
    return `<div class="explore-head">
        <div>
            <h1>Khám phá đồ thất lạc</h1>
            <p>Hiển thị <strong id="explore-total">${isSkeleton ? 'Đang cập nhật…' : `${allPosts.length} tin phù hợp`}</strong> trên toàn quốc</p>
        </div>
        <div class="explore-sort">
            <span>Sắp xếp:</span>
            <select id="explore-sort" aria-label="Sắp xếp kết quả">
                <option value="newest">Mới nhất</option>
                <option value="reward">Ưu tiên có hậu tạ</option>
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
                                <input type="checkbox" class="explore-cat" value="${esc(c.id)}" ${initCat === c.id ? 'checked' : ''}>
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
                <input type="checkbox" id="explore-reward">
            </label>
        </aside>

        <section>
            <div class="explore-grid" id="explore-grid">
                ${isSkeleton ? skeletonCards(8) : allPosts.map(renderListingCard).join('')}
            </div>
        </section>
    </div>`;
}

function renderNonPublicExplore({ mode, path, q, cats, areas, r, isSkeleton = false }) {
    const pageTitle = mode === 'own' ? 'Tin của tôi' : 'Kiểm duyệt tin đăng';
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
                ${isSkeleton ? `<div class="grid">${skeletonCards(6)}</div>` : `${cards(r.data)}${pager(r.meta)}`}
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
        const cached = peekApiCache(path + '?' + q)?.data || null;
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
    const cachedPosts = peekApiCache('/posts?limit=50')?.data?.data || null;
    return renderExploreMarkup({
        allPosts: cachedPosts || [],
        cats,
        areas,
        q,
        isSkeleton: !cachedPosts,
    });
}

export async function listPosts(mode = 'public', { signal } = {}) {
    const q = new URLSearchParams(location.search);
    const path = mode === 'own' ? '/me/posts' : mode === 'admin' ? '/admin/posts' : '/posts';
    const apiPath = mode === 'public' ? '/posts?limit=50' : path + '?' + q;
    const [[rawCats, areas], r] = await Promise.all([
        catalogs({ signal }),
        api(apiPath, 'GET', undefined, false, true, undefined, signal),
    ]);
    setApiCache(apiPath, r);
    const cats = sortCategories(rawCats);

    if (mode !== 'public') {
        return renderNonPublicExplore({ mode, path, q, cats, areas, r });
    }

    const allPosts = r.data || [];
    exploreState = { allPosts, cats, areas };
    return renderExploreMarkup({ allPosts, cats, areas, q });
}

export function mountExplore(root) {
    if (!exploreState) return () => {};
    const { allPosts } = exploreState;
    const ac = new AbortController();
    const { signal } = ac;

    const qInput = root.querySelector('#explore-q');
    const areaSelect = root.querySelector('#explore-area');
    const rewardCheck = root.querySelector('#explore-reward');
    const sortSelect = root.querySelector('#explore-sort');
    const grid = root.querySelector('#explore-grid');
    const totalEl = root.querySelector('#explore-total');
    if (!grid) return () => {};

    let timer = null;

    function applyFilters() {
        const kw = (qInput?.value || '').trim().toLocaleLowerCase('vi');
        const type = root.querySelector('input[name="explore-type"]:checked')?.value || '';
        const catIds = [...root.querySelectorAll('.explore-cat:checked')].map((el) => el.value);
        const areaId = areaSelect?.value || '';
        const onlyReward = Boolean(rewardCheck?.checked);
        const sort = sortSelect?.value || 'newest';

        let list = allPosts.filter((p) => {
            if (type && p.type !== type) return false;
            if (catIds.length && !catIds.includes(p.categoryId)) return false;
            if (areaId && p.areaId !== areaId) return false;
            if (onlyReward && !p.hasReward) return false;
            if (kw) {
                const hay =
                    `${p.title} ${p.description} ${p.areaName || ''} ${p.ward || ''} ${p.locationDetail || ''}`.toLocaleLowerCase(
                        'vi'
                    );
                if (!hay.includes(kw)) return false;
            }
            return true;
        });

        if (sort === 'reward') {
            list = [...list].sort((a, b) => Number(b.hasReward) - Number(a.hasReward));
        }
        if (totalEl) totalEl.textContent = `${list.length} tin phù hợp`;
        grid.innerHTML = list.length
            ? list.map(renderListingCard).join('')
            : '<div class="explore-empty">Không tìm thấy tin nào khớp bộ lọc.</div>';
    }

    root.addEventListener(
        'input',
        (ev) => {
            if (ev.target === qInput) {
                clearTimeout(timer);
                timer = setTimeout(applyFilters, 180);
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
                applyFilters();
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
                applyFilters();
            }
        },
        { signal }
    );

    applyFilters();

    return () => {
        clearTimeout(timer);
        ac.abort();
    };
}
