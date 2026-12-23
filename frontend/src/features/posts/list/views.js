import { esc, enums, opts, catOpts, numberedPager } from '../../../components/ui.js';
import { cards } from '../../../components/post-card.js';
import { icon, categoryIcon } from '../../../components/icons.js';
import { renderListingCard, shortProvince } from '../../../components/listing-card.js';
import { formatNumber, t, tCategory } from '../../../utils/preferences.js';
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
    const sortVal = q.get('sort');
    if (sortVal === 'reward' || sortVal === 'oldest') p.set('sort', sortVal);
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
            return `<label class="explore-option-item"><input type="checkbox" class="explore-cat" value="${esc(c.id)}" ${checked}><span class="explore-cat-text">${categoryIcon(c.name, 'ico-xs')}<span>${esc(tCategory(c.name))}</span></span></label>`;
        })
        .join('');
}

function renderAreaOptions(areas, initArea) {
    return areas
        .map((a) => `<option value="${esc(a.id)}" ${initArea === a.id ? 'selected' : ''}>${esc(shortProvince(a.name))}</option>`)
        .join('');
}

function countActiveExploreFilters(q) {
    let count = 0;
    if ((q.get('q') || '').trim()) count++;
    if (q.get('type')) count++;
    const catRaw = q.get('categoryIds') || q.get('categoryId') || '';
    const catCount = catRaw.split(',').map((x) => x.trim()).filter(Boolean).length;
    count += catCount;
    if (q.get('areaId')) count++;
    if (q.get('hasReward') === '1') count++;
    if (q.get('status')) count++;
    if (q.get('from')) count++;
    if (q.get('to')) count++;
    return count;
}

export function renderExploreMarkup({ posts, meta, cats, areas, q, isSkeleton = false }) {
    const initType = q.get('type') || '';
    const initCats = new Set((q.get('categoryIds') || q.get('categoryId') || '').split(',').map((x) => x.trim()).filter(Boolean));
    const activeCount = countActiveExploreFilters(q);
    const rawSort = q.get('sort');
    const initSort = rawSort === 'reward' || rawSort === 'oldest' ? rawSort : 'newest';
    const totalCount = isSkeleton
        ? t('explore.updating')
        : t('explore.countPosts', { count: formatNumber(meta?.total ?? posts.length ?? 0) });
    const gridHtml = isSkeleton
        ? skeletonCards(8)
        : posts.length
          ? posts.map(renderListingCard).join('')
          : `<div class="explore-empty">${esc(t('explore.empty'))}</div>`;
    const pagerHtml = isSkeleton
        ? ''
        : numberedPager({
              page: Number(meta?.page || 1),
              totalPages: Number(meta?.totalPages || 1),
              total: Number(meta?.total ?? posts.length ?? 0),
              pageSize: Number(meta?.limit || EXPLORE_PAGE_SIZE),
              attr: 'data-page',
          });

    return `<div class="explore-head">
        <div><h1>${esc(t('explore.title'))}</h1><p id="explore-total-wrap">${esc(t('explore.showingPrefix', { count: totalCount }))}</p></div>
        <div class="explore-head-actions">
            <button type="button" id="explore-filter-toggle" class="explore-filter-toggle" data-toggle-sidebar="#explore-sidebar" aria-expanded="false" aria-controls="explore-sidebar">${icon('filter', 'ico-sm')}<span>${esc(t('explore.filterTitle'))}</span><span class="explore-filter-badge" id="explore-filter-badge"${activeCount ? '' : ' hidden'}>${activeCount}</span></button>
            <div class="explore-sort"><span>${esc(t('explore.sortLabel'))}</span><select id="explore-sort" aria-label="${esc(t('explore.sortAria'))}"><option value="newest"${initSort === 'newest' ? ' selected' : ''}>${esc(t('explore.sortNewest'))}</option><option value="oldest"${initSort === 'oldest' ? ' selected' : ''}>${esc(t('explore.sortOldest'))}</option><option value="reward"${initSort === 'reward' ? ' selected' : ''}>${esc(t('explore.sortReward'))}</option></select></div>
            <a href="/posts/search" data-nav class="explore-adv-btn">${icon('sparkles', 'ico-sm', '1.9')}<span>${esc(t('explore.advancedSearchBtn'))}</span></a>
        </div>
    </div>
    <div class="explore-layout">
        <aside class="explore-sidebar" id="explore-sidebar">
            <div class="explore-sidebar-head"><h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>${esc(t('explore.filterTitle'))}</span></h2><button type="button" class="explore-reset-btn" id="explore-reset">${esc(t('explore.reset'))}</button></div>
            <div class="explore-filter-group explore-filter-group--first"><span class="explore-filter-label">${esc(t('explore.keyword'))}</span><div class="explore-search-input-wrap">${icon('search', 'ico-sm')}<input id="explore-q" type="text" value="${esc(q.get('q') || '')}" placeholder="${esc(t('explore.keywordPh'))}"></div></div>
            <div class="explore-filter-group"><span class="explore-filter-label">${esc(t('explore.type'))}</span><div class="explore-option-list">
                <label class="explore-option-item"><input type="radio" name="explore-type" value="" ${!initType ? 'checked' : ''}><span>${esc(t('common.all'))}</span></label>
                <label class="explore-option-item"><input type="radio" name="explore-type" value="LOST" ${initType === 'LOST' ? 'checked' : ''}><span>${esc(t('explore.typeLost'))}</span></label>
                <label class="explore-option-item"><input type="radio" name="explore-type" value="FOUND" ${initType === 'FOUND' ? 'checked' : ''}><span>${esc(t('explore.typeFound'))}</span></label>
            </div></div>
            <div class="explore-filter-group"><span class="explore-filter-label">${esc(t('explore.category'))}</span><div class="explore-option-list">${renderCatCheckboxes(cats, initCats)}</div></div>
            <div class="explore-filter-group"><span class="explore-filter-label">${esc(t('explore.province'))}</span><select id="explore-area" aria-label="${esc(t('explore.areaAria'))}"><option value="">${esc(t('explore.allAreas'))}</option>${renderAreaOptions(areas, q.get('areaId') || '')}</select></div>
            <label class="explore-reward-row"><span>${esc(t('explore.rewardOnly'))}</span><input type="checkbox" id="explore-reward" ${q.get('hasReward') === '1' ? 'checked' : ''}></label>
        </aside>
        <section><div class="explore-grid" id="explore-grid">${gridHtml}</div><div id="explore-pagination">${pagerHtml}</div></section>
    </div>`;
}

export function renderNonPublicExplore({ mode, path, q, cats, areas, r, isSkeleton = false }) {
    const pageTitle = t(mode === 'own' ? 'explore.myPostsTitle' : 'explore.adminPostsTitle');
    const subText = isSkeleton
        ? t('explore.loadingList')
        : t('explore.showingShort', { count: t('explore.countPosts', { count: formatNumber(r.meta.total) }) });
    const mainHtml = isSkeleton
        ? `<div class="grid">${skeletonCards(6)}</div>`
        : cards(r.data) +
          numberedPager({
              page: Number(r?.meta?.page || q.get('page') || 1),
              totalPages: Number(r?.meta?.totalPages || 1),
              total: Number(r?.meta?.total ?? r.data?.length ?? 0),
              pageSize: Number(r?.meta?.limit || EXPLORE_PAGE_SIZE),
              attr: 'data-nav-page',
          });
    const allLabel = t('common.all');
    const activeCount = countActiveExploreFilters(q);
    return `<div class="explore-head"><div><h1>${esc(pageTitle)}</h1><p>${esc(subText)}</p></div><div class="explore-head-actions"><button type="button" class="explore-filter-toggle" data-toggle-sidebar="#explore-sidebar-nonpublic" aria-expanded="false" aria-controls="explore-sidebar-nonpublic">${icon('filter', 'ico-sm')}<span>${esc(t('explore.filterTitle'))}</span><span class="explore-filter-badge"${activeCount ? '' : ' hidden'}>${activeCount}</span></button></div></div>
        ${mode === 'admin' ? adminNav() : ''}
        <div class="explore-layout">
            <aside class="explore-sidebar" id="explore-sidebar-nonpublic">
                <form class="explore-filter-form" data-form="filter">
                    <div class="explore-sidebar-head"><h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>${esc(t('explore.filterPostsTitle'))}</span></h2><a href="${esc(path)}" data-nav class="explore-reset-btn">${esc(t('explore.reset'))}</a></div>
                    <div class="explore-filter-group explore-filter-group--first"><span class="explore-filter-label">${esc(t('explore.keyword'))}</span><div class="explore-search-input-wrap">${icon('search', 'ico-sm')}<input name="q" value="${esc(q.get('q'))}" placeholder="${esc(t('explore.keywordPostsPh'))}"></div></div>
                    <div class="explore-filter-group"><span class="explore-filter-label">${esc(t('explore.type'))}</span><select name="type" aria-label="${esc(t('explore.type'))}">${enums(['LOST', 'FOUND'], q.get('type'), allLabel)}</select></div>
                    <div class="explore-filter-group"><span class="explore-filter-label">${esc(t('explore.category'))}</span><select name="categoryId" aria-label="${esc(t('explore.category'))}">${catOpts(cats, q.get('categoryId'), allLabel)}</select></div>
                    <div class="explore-filter-group"><span class="explore-filter-label">${esc(t('explore.area'))}</span><select name="areaId" aria-label="${esc(t('explore.area'))}">${opts(areas, q.get('areaId'), allLabel)}</select></div>
                    <div class="explore-filter-group"><span class="explore-filter-label">${esc(t('explore.status'))}</span><select name="status" aria-label="${esc(t('explore.status'))}">${enums(['PENDING', 'OPEN', 'REJECTED', 'RESERVED', 'RESOLVED', 'CLOSED', 'HIDDEN'], q.get('status'), allLabel)}</select></div>
                    <div class="explore-filter-group"><span class="explore-filter-label">${esc(t('explore.dateRange'))}</span><div class="explore-date-stack"><label>${esc(t('explore.fromDate'))}<input type="date" name="from" value="${esc(q.get('from'))}"></label><label>${esc(t('explore.toDate'))}<input type="date" name="to" value="${esc(q.get('to'))}"></label></div></div>
                    <button class="primary explore-apply-btn">${esc(t('explore.applyBtn'))}</button>
                </form>
            </aside>
            <div class="explore-main">${mainHtml}</div>
        </div>`;
}
