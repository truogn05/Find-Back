import { api, peekApiCache, setApiCache } from '../services/api.js';
import { catalogs, peekCatalogs } from '../features/posts/catalogs.js';
import { renderListingCard } from '../components/listing-card.js';
import { homeSkeletonCards, sortCategories, renderHomeMarkup } from './home/sections.js';
import { formatNumber, t } from '../utils/preferences.js';

const HOME_LATEST_LIMIT = 8;
const HOME_DEFAULT_PATH = `/posts?limit=${HOME_LATEST_LIMIT}`;

let homeBootstrap = null;

export function homeShell() {
    const cachedCat = peekCatalogs();
    const cats = cachedCat ? sortCategories(cachedCat[0]) : [];
    const areas = cachedCat ? cachedCat[1] : [];
    const cachedRes = peekApiCache(HOME_DEFAULT_PATH)?.data || null;
    const posts = cachedRes?.data?.slice(0, HOME_LATEST_LIMIT) || [];
    const total = cachedRes?.meta?.total ?? null;
    return renderHomeMarkup({ cats, areas, posts, total, isSkeleton: !cachedRes });
}

export async function home({ signal } = {}) {
    const [[rawCats, areas], r] = await Promise.all([
        catalogs({ signal }),
        api(HOME_DEFAULT_PATH, 'GET', undefined, false, true, undefined, signal),
    ]);
    setApiCache(HOME_DEFAULT_PATH, r);
    const posts = (r?.data || []).slice(0, HOME_LATEST_LIMIT);
    const total = Number(r?.meta?.total ?? posts.length);
    const cats = sortCategories(rawCats);
    homeBootstrap = { cats, areas, posts, total };
    return renderHomeMarkup({ cats, areas, posts, total });
}

function syncHeroTabs(root, heroType) {
    root.querySelectorAll('[data-home-tab]').forEach((b) =>
        b.classList.toggle('is-active', b.dataset.homeTab === heroType)
    );
}

function syncLatestUi(root, latestState) {
    root.querySelectorAll('[data-home-cat]').forEach((b) =>
        b.classList.toggle('is-active', b.dataset.homeCat === latestState.categoryId)
    );
    root.querySelectorAll('[data-home-qfilter]').forEach((b) =>
        b.classList.toggle('is-active', b.dataset.homeQfilter === latestState.type)
    );
}

export function mountHome(root, { nav } = {}) {
    if (!homeBootstrap) return () => {};
    const ac = new AbortController();
    const { signal } = ac;
    let heroType = 'ALL';
    const latestState = { type: 'ALL', categoryId: '' };
    let fetchCtrl = null;

    const grid = root.querySelector('#home-listings-grid');
    const emptyEl = root.querySelector('#home-empty-state');
    const countBadge = root.querySelector('#home-count-badge');
    const keywordInput = root.querySelector('#home-keyword-input');
    const locationInput = root.querySelector('#home-location-input');

    const loadLatestPosts = async () => {
        syncLatestUi(root, latestState);
        fetchCtrl?.abort();
        fetchCtrl = new AbortController();
        const combinedSignal = AbortSignal.any
            ? AbortSignal.any([signal, fetchCtrl.signal])
            : fetchCtrl.signal;
        const params = new URLSearchParams();
        params.set('limit', String(HOME_LATEST_LIMIT));
        if (latestState.type === 'LOST' || latestState.type === 'FOUND') {
            params.set('type', latestState.type);
        }
        if (latestState.categoryId) params.set('categoryId', latestState.categoryId);

        if (emptyEl) emptyEl.hidden = true;
        if (grid) grid.innerHTML = homeSkeletonCards(HOME_LATEST_LIMIT);
        if (countBadge) countBadge.textContent = '…';
        try {
            const apiPath = '/posts?' + params.toString();
            const r = await api(apiPath, 'GET', undefined, false, true, undefined, combinedSignal);
            setApiCache(apiPath, r);
            const rows = (r?.data || []).slice(0, HOME_LATEST_LIMIT);
            const total = Number(r?.meta?.total ?? rows.length);
            if (countBadge) {
                countBadge.textContent = t('home.countBadge', { count: formatNumber(total) });
            }
            if (emptyEl) emptyEl.hidden = rows.length > 0;
            if (grid) grid.innerHTML = rows.length ? rows.map(renderListingCard).join('') : '';
        } catch (err) {
            if (err?.name === 'AbortError') return;
            if (emptyEl) emptyEl.hidden = false;
            if (grid) grid.innerHTML = '';
        }
    };

    root.addEventListener(
        'click',
        (ev) => {
            const tabBtn = ev.target.closest('[data-home-tab]');
            if (tabBtn) {
                heroType = tabBtn.dataset.homeTab;
                return syncHeroTabs(root, heroType);
            }
            const catBtn = ev.target.closest('[data-home-cat]');
            if (catBtn) {
                latestState.categoryId =
                    latestState.categoryId === catBtn.dataset.homeCat ? '' : catBtn.dataset.homeCat;
                return loadLatestPosts();
            }
            const qfBtn = ev.target.closest('[data-home-qfilter]');
            if (qfBtn) {
                const val = qfBtn.dataset.homeQfilter;
                if (val === 'ALL' || val === 'LOST' || val === 'FOUND') {
                    latestState.type = val;
                    return loadLatestPosts();
                }
            }
            if (ev.target.closest('#home-reset-filters')) {
                latestState.type = 'ALL';
                latestState.categoryId = '';
                return loadLatestPosts();
            }
        },
        { signal }
    );

    root.querySelector('#home-search-form')?.addEventListener(
        'submit',
        (ev) => {
            ev.preventDefault();
            const qs = new URLSearchParams();
            const kw = keywordInput?.value.trim() || '';
            const areaId = locationInput?.value.trim() || '';
            if (kw) qs.set('q', kw);
            if (areaId) qs.set('areaId', areaId);
            if (heroType === 'LOST' || heroType === 'FOUND') qs.set('type', heroType);
            if (latestState.categoryId) qs.set('categoryId', latestState.categoryId);
            const target = '/posts' + (qs.toString() ? '?' + qs.toString() : '');
            if (typeof nav === 'function') nav(target);
            else location.href = target;
        },
        { signal }
    );

    return () => {
        fetchCtrl?.abort();
        ac.abort();
    };
}
