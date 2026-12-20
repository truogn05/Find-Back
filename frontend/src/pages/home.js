import { api, peekApiCache, setApiCache } from '../services/api.js';
import { catalogs, peekCatalogs } from '../features/posts/catalogs.js';
import { renderListingCard } from '../components/listing-card.js';
import { sortCategories, renderHomeMarkup } from './home/sections.js';
import { formatNumber, t } from '../utils/preferences.js';

let homeBootstrap = null;

export function homeShell() {
    const cachedCat = peekCatalogs();
    const cats = cachedCat ? sortCategories(cachedCat[0]) : [];
    const areas = cachedCat ? cachedCat[1] : [];
    const cachedPosts = peekApiCache('/posts?limit=24')?.data?.data || null;
    return renderHomeMarkup({ cats, areas, posts: cachedPosts || [], isSkeleton: !cachedPosts });
}

export async function home({ signal } = {}) {
    const [[rawCats, areas], r] = await Promise.all([
        catalogs({ signal }),
        api('/posts?limit=24', 'GET', undefined, false, true, undefined, signal),
    ]);
    setApiCache('/posts?limit=24', r);
    const posts = r?.data || [];
    const cats = sortCategories(rawCats);
    homeBootstrap = { cats, areas, posts };
    return renderHomeMarkup({ cats, areas, posts });
}

function filterPosts(posts, state) {
    const kw = state.keyword.toLocaleLowerCase('vi');
    const loc = state.location.toLocaleLowerCase('vi');
    const city = state.city.toLocaleLowerCase('vi');
    return posts.filter((p) => {
        if (state.type !== 'ALL' && p.type !== state.type) return false;
        if (state.categoryId && p.categoryId !== state.categoryId) return false;
        if (city && !(p.areaName || '').toLocaleLowerCase('vi').includes(city)) return false;
        if (kw && !`${p.title} ${p.description} ${p.categoryName || ''}`.toLocaleLowerCase('vi').includes(kw)) return false;
        if (loc && !`${p.areaName || ''} ${p.ward || ''} ${p.locationDetail || ''}`.toLocaleLowerCase('vi').includes(loc)) return false;
        return true;
    });
}

function syncHomeUi(root, state) {
    root.querySelectorAll('[data-home-tab]').forEach((b) => b.classList.toggle('is-active', b.dataset.homeTab === state.type));
    root.querySelectorAll('[data-home-cat]').forEach((b) => b.classList.toggle('is-active', b.dataset.homeCat === state.categoryId));
    root.querySelectorAll('[data-home-qfilter]').forEach((b) => {
        const val = b.dataset.homeQfilter;
        const active = (val === 'ALL' && state.type === 'ALL' && !state.city) || (val === state.type && !state.city) || (state.city && val === state.city);
        b.classList.toggle('is-active', Boolean(active));
    });
}

export function mountHome(root) {
    if (!homeBootstrap) return () => {};
    const { posts } = homeBootstrap;
    const ac = new AbortController();
    const { signal } = ac;
    const state = { type: 'ALL', city: '', categoryId: '', keyword: '', location: '' };
    const grid = root.querySelector('#home-listings-grid');
    const emptyEl = root.querySelector('#home-empty-state');
    const countBadge = root.querySelector('#home-count-badge');
    const keywordInput = root.querySelector('#home-keyword-input');
    const locationInput = root.querySelector('#home-location-input');

    const applyFilter = () => {
        const filtered = filterPosts(posts, state);
        if (countBadge) countBadge.textContent = t('home.countBadge', { count: formatNumber(filtered.length) });
        if (emptyEl) emptyEl.hidden = filtered.length > 0;
        if (grid) grid.innerHTML = filtered.length ? filtered.map(renderListingCard).join('') : '';
        syncHomeUi(root, state);
    };

    root.addEventListener('click', (ev) => {
        const tabBtn = ev.target.closest('[data-home-tab]');
        if (tabBtn) { state.type = tabBtn.dataset.homeTab; state.city = ''; return applyFilter(); }
        const catBtn = ev.target.closest('[data-home-cat]');
        if (catBtn) { state.categoryId = state.categoryId === catBtn.dataset.homeCat ? '' : catBtn.dataset.homeCat; return applyFilter(); }
        const qfBtn = ev.target.closest('[data-home-qfilter]');
        if (qfBtn) {
            const val = qfBtn.dataset.homeQfilter;
            if (val === 'ALL' || val === 'LOST' || val === 'FOUND') { state.type = val; state.city = ''; }
            else { state.city = val; state.type = 'ALL'; }
            return applyFilter();
        }
        if (ev.target.closest('#home-scroll-lost')) {
            state.type = 'LOST';
            state.city = '';
            applyFilter();
            return root.querySelector('#home-listings')?.scrollIntoView({ behavior: 'smooth' });
        }
        if (ev.target.closest('#home-reset-filters')) {
            Object.assign(state, { type: 'ALL', city: '', categoryId: '', keyword: '', location: '' });
            if (keywordInput) keywordInput.value = '';
            if (locationInput) locationInput.value = '';
            applyFilter();
        }
    }, { signal });

    root.querySelector('#home-search-form')?.addEventListener('submit', (ev) => {
        ev.preventDefault();
        state.keyword = keywordInput?.value.trim() || '';
        state.location = locationInput?.value.trim() || '';
        applyFilter();
        root.querySelector('#home-listings')?.scrollIntoView({ behavior: 'smooth' });
    }, { signal });

    return () => ac.abort();
}
