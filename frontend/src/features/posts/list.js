import { api, peekApiCache, setApiCache } from '../../services/api.js';
import { numberedPager } from '../../components/ui.js';
import { renderListingCard } from '../../components/listing-card.js';
import { formatNumber, t } from '../../utils/preferences.js';
import { catalogs, peekCatalogs } from './catalogs.js';
import { EXPLORE_PAGE_SIZE, sortCategories, skeletonCards, buildPublicApiParams, buildNonPublicApiParams, renderExploreMarkup, renderNonPublicExplore } from './list/views.js';

let exploreState = null;

export function exploreShell(mode = 'public') {
    const q = new URLSearchParams(location.search);
    const cachedCat = peekCatalogs();
    const cats = cachedCat ? sortCategories(cachedCat[0]) : [];
    const areas = cachedCat ? cachedCat[1] : [];
    const path = mode === 'own' ? '/me/posts' : mode === 'admin' ? '/admin/posts' : '/posts';
    if (mode !== 'public') {
        const cached = peekApiCache(path + '?' + buildNonPublicApiParams(q))?.data || null;
        return renderNonPublicExplore({ mode, path, q, cats, areas, r: cached, isSkeleton: !cached });
    }
    const cachedRes = peekApiCache('/posts?' + buildPublicApiParams(q))?.data || null;
    return renderExploreMarkup({ posts: cachedRes?.data || [], meta: cachedRes?.meta || null, cats, areas, q, isSkeleton: !cachedRes });
}

export async function listPosts(mode = 'public', { signal } = {}) {
    const q = new URLSearchParams(location.search);
    const path = mode === 'own' ? '/me/posts' : mode === 'admin' ? '/admin/posts' : '/posts';
    const apiPath = mode === 'public' ? '/posts?' + buildPublicApiParams(q) : path + '?' + buildNonPublicApiParams(q);
    const [[rawCats, areas], r] = await Promise.all([catalogs({ signal }), api(apiPath, 'GET', undefined, false, true, undefined, signal)]);
    setApiCache(apiPath, r);
    const cats = sortCategories(rawCats);
    if (mode !== 'public') return renderNonPublicExplore({ mode, path, q, cats, areas, r });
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
    const totalEl = root.querySelector('#explore-total-wrap');
    const paginationEl = root.querySelector('#explore-pagination');
    const sidebarEl = root.querySelector('#explore-sidebar');
    const filterToggleBtn = root.querySelector('#explore-filter-toggle');
    const filterBadgeEl = root.querySelector('#explore-filter-badge');
    if (!grid) return () => {};

    let timer = null;
    let fetchCtrl = null;
    let currentPage = Number(exploreState.meta?.page || 1);

    const collectParams = (targetPage = 1) => {
        const kw = (qInput?.value || '').trim();
        const type = root.querySelector('input[name="explore-type"]:checked')?.value || '';
        const catIds = [...root.querySelectorAll('.explore-cat:checked')].map((el) => el.value);
        const urlParams = new URLSearchParams();
        if (kw) urlParams.set('q', kw);
        if (type) urlParams.set('type', type);
        if (catIds.length === 1) urlParams.set('categoryId', catIds[0]);
        else if (catIds.length > 1) urlParams.set('categoryIds', catIds.join(','));
        if (areaSelect?.value) urlParams.set('areaId', areaSelect.value);
        if (rewardCheck?.checked) urlParams.set('hasReward', '1');
        if (sortSelect?.value === 'reward' || sortSelect?.value === 'oldest') {
            urlParams.set('sort', sortSelect.value);
        }
        if (targetPage > 1) urlParams.set('page', String(targetPage));
        const apiParams = buildPublicApiParams(urlParams);
        apiParams.set('page', String(targetPage));
        const activeCount = (kw ? 1 : 0) + (type ? 1 : 0) + catIds.length + (areaSelect?.value ? 1 : 0) + (rewardCheck?.checked ? 1 : 0);
        if (filterBadgeEl) {
            filterBadgeEl.textContent = String(activeCount);
            filterBadgeEl.hidden = activeCount === 0;
        }
        return { urlParams, apiParams };
    };

    const loadPage = async (targetPage = 1, scrollTop = false) => {
        currentPage = Math.max(1, targetPage);
        const { urlParams, apiParams } = collectParams(currentPage);
        history.replaceState({}, '', '/posts' + (urlParams.toString() ? '?' + urlParams.toString() : ''));
        fetchCtrl?.abort();
        fetchCtrl = new AbortController();
        const combinedSignal = AbortSignal.any ? AbortSignal.any([signal, fetchCtrl.signal]) : fetchCtrl.signal;
        grid.innerHTML = skeletonCards(8);
        try {
            const apiPath = '/posts?' + apiParams.toString();
            const r = await api(apiPath, 'GET', undefined, false, true, undefined, combinedSignal);
            setApiCache(apiPath, r);
            const list = r?.data || [];
            const meta = r?.meta || { page: currentPage, totalPages: 1, total: list.length };
            currentPage = Number(meta.page || currentPage);
            exploreState = { ...exploreState, posts: list, meta };
            if (totalEl) {
                const countStr = t('explore.countPosts', { count: formatNumber(meta.total || 0) });
                totalEl.textContent = t('explore.showingPrefix', { count: countStr });
            }
            grid.innerHTML = list.length ? list.map(renderListingCard).join('') : `<div class="explore-empty">${t('explore.empty')}</div>`;
            if (paginationEl) {
                paginationEl.innerHTML = numberedPager({
                    page: currentPage,
                    totalPages: Number(meta.totalPages || 1),
                    total: Number(meta.total || 0),
                    pageSize: Number(meta.limit || EXPLORE_PAGE_SIZE),
                    attr: 'data-page',
                });
            }
            if (scrollTop) {
                const scroller = grid.closest('section');
                if (scroller && scroller.scrollHeight > scroller.clientHeight + 4) {
                    scroller.scrollTo({ top: 0, behavior: 'smooth' });
                } else {
                    root.querySelector('.explore-head')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }
        } catch (err) {
            if (err?.name !== 'AbortError') grid.innerHTML = `<div class="explore-empty">${t('explore.loadError')}</div>`;
        }
    };

    root.addEventListener('input', (ev) => {
        if (ev.target !== qInput) return;
        clearTimeout(timer);
        timer = setTimeout(() => loadPage(1), 240);
    }, { signal });
    root.addEventListener('change', (ev) => {
        if (ev.target.matches('input[name="explore-type"], .explore-cat, #explore-area, #explore-reward, #explore-sort')) loadPage(1);
    }, { signal });
    root.addEventListener('click', (ev) => {
        if (ev.target.closest('#explore-filter-toggle') && sidebarEl && filterToggleBtn) {
            const isOpen = sidebarEl.classList.toggle('is-mobile-open');
            filterToggleBtn.setAttribute('aria-expanded', String(isOpen));
            return;
        }
        if (ev.target.closest('#explore-reset')) {
            if (qInput) qInput.value = '';
            const allRadio = root.querySelector('input[name="explore-type"][value=""]');
            if (allRadio) allRadio.checked = true;
            root.querySelectorAll('.explore-cat').forEach((el) => (el.checked = false));
            if (areaSelect) areaSelect.value = '';
            if (rewardCheck) rewardCheck.checked = false;
            if (sortSelect) sortSelect.value = 'newest';
            return loadPage(1);
        }
        const pageBtn = ev.target.closest('#explore-pagination [data-page]');
        if (pageBtn && !pageBtn.disabled) {
            const next = Number(pageBtn.dataset.page);
            if (Number.isFinite(next) && next >= 1 && next !== currentPage) loadPage(next, true);
        }
    }, { signal });

    return () => { clearTimeout(timer); fetchCtrl?.abort(); ac.abort(); };
}
