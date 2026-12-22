import { icon } from '../../../components/icons.js';
import { renderCategoryFallback } from '../../../components/category-fallback.js';
import { shortProvince } from '../../../components/listing-card.js';
import { numberedPager } from '../../../components/ui.js';
import { formatDate, formatNumber, t, tCategory } from '../../../utils/preferences.js';

export const MAP_PAGE_SIZE = 24;

export function formatMapDate(iso) {
    return iso ? formatDate(iso) : '';
}

function renderAdvFilterBox(areas, cats, esc) {
    const areaOpts = areas
        .map((a) => `<option value="${esc(a.id)}">${esc(shortProvince(a.name))}</option>`)
        .join('');
    const catOpts = cats
        .map((c) => `<option value="${esc(c.id)}">${esc(tCategory(c.name))}</option>`)
        .join('');
    return `<div id="map-adv-box" class="map-adv-box" hidden>
        <div class="map-adv-grid-2">
            <div class="map-adv-field">
                <label for="map-area">${esc(t('map.provinceLabel'))}</label>
                <select id="map-area"><option value="">${esc(t('common.nationwide'))}</option>${areaOpts}</select>
            </div>
            <div class="map-adv-field">
                <label for="map-ward">${esc(t('map.wardLabel'))}</label>
                <select id="map-ward" disabled><option value="">${esc(t('map.allWards'))}</option></select>
            </div>
        </div>
        <div class="map-adv-loc-row"><button type="button" id="map-fill-my-addr" class="explore-inline-action">${esc(t('map.useMyAddr'))}</button></div>
        <div class="map-adv-field">
            <label for="map-category">${esc(t('map.categoryLabel'))}</label>
            <select id="map-category"><option value="">${esc(t('map.allCategories'))}</option>${catOpts}</select>
        </div>
        <div class="map-adv-grid-2">
            <div class="map-adv-field"><label for="map-from">${esc(t('explore.fromDate'))}</label><input id="map-from" type="date"></div>
            <div class="map-adv-field"><label for="map-to">${esc(t('explore.toDate'))}</label><input id="map-to" type="date"></div>
        </div>
        <div class="map-adv-foot">
            <button type="button" id="map-reset" class="explore-reset-btn">${esc(t('map.resetAll'))}</button>
            <button type="button" id="map-adv-done" class="map-adv-done">${esc(t('map.done'))}</button>
        </div>
    </div>`;
}

export function renderMapWorkspaceMarkup(areas, cats, esc) {
    return `<div class="map-workspace">
        <aside id="map-left-panel" class="map-panel">
            <div class="map-panel-inner">
                <div class="map-panel-head">
                    <div class="map-panel-title-row">
                        <div><h1>${esc(t('map.title'))}</h1><p>${esc(t('map.subtitle'))}</p></div>
                        <span id="map-result-badge" class="map-result-badge">${esc(t('map.countBadge', { count: 0 }))}</span>
                    </div>
                    <div class="map-search-row">
                        <div class="map-search-input-wrap">
                            ${icon('search', 'ico-sm')}
                            <input id="map-keyword" type="text" maxlength="120" placeholder="${esc(t('map.searchPh'))}" aria-label="${esc(t('map.searchAria'))}">
                        </div>
                        <button type="button" id="map-adv-btn" class="map-adv-btn" aria-expanded="false">
                            ${icon('sliders', 'ico-xs')}<span>${esc(t('map.filterBtn'))}</span><span id="map-adv-count" class="map-adv-dot" hidden>0</span>
                        </button>
                    </div>
                    <div class="map-quick-chips" role="group" aria-label="${esc(t('map.quickFilterAria'))}">
                        <button type="button" class="map-chip is-active" data-qtype="">${esc(t('map.chipAll'))}</button>
                        <button type="button" class="map-chip map-chip--lost" data-qtype="LOST">${icon('alertCircle', 'ico-xs')}<span>${esc(t('map.chipLost'))}</span></button>
                        <button type="button" class="map-chip map-chip--found" data-qtype="FOUND">${icon('checkCircle', 'ico-xs')}<span>${esc(t('map.chipFound'))}</span></button>
                        <button type="button" id="map-quick-reward" class="map-chip map-chip--reward">${icon('gift', 'ico-xs')}<span>${esc(t('map.chipReward'))}</span></button>
                    </div>
                    ${renderAdvFilterBox(areas, cats, esc)}
                </div>
                <div id="map-posts-list" class="map-posts-list"></div>
                <div id="map-posts-pagination" class="map-posts-pagination" hidden></div>
            </div>
        </aside>
        <section class="map-stage">
            <div id="map-main" class="map-canvas"></div>
            <div class="map-hud-tl">
                <button type="button" id="map-toggle-sidebar" class="map-glass-hud map-hud-icon-btn map-hud-icon-btn--collapse" title="${esc(t('map.collapseList'))}" aria-label="${esc(t('map.collapseList'))}">${icon('panelLeftClose', 'ico-md')}</button>
                <div class="map-glass-hud map-stat-pill">
                    <span class="map-stat-item is-lost">${icon('alertCircle', 'ico-xs')}<span><span id="map-stat-lost">0</span> ${esc(t('map.statLost'))}</span></span>
                    <span class="map-stat-divider" aria-hidden="true"></span>
                    <span class="map-stat-item is-found">${icon('checkCircle', 'ico-xs')}<span><span id="map-stat-found">0</span> ${esc(t('map.statFound'))}</span></span>
                </div>
                <button type="button" id="map-search-bounds" class="map-glass-hud map-hud-pill-btn">${icon('search', 'ico-xs')}<span>${esc(t('map.searchBounds'))}</span></button>
            </div>
            <div class="map-hud-tr">
                <button type="button" id="map-my-loc" class="map-glass-hud map-hud-pill-btn map-hud-loc-btn">${icon('crosshair', 'ico-sm')}<span>${esc(t('map.myLoc'))}</span></button>
            </div>
            <div id="map-active-preview" class="map-glass-hud map-active-preview" hidden></div>
        </section>
        <button type="button" id="map-mobile-toggle" class="map-mobile-toggle">${icon('map', 'ico-sm')}<span id="map-mobile-label">${esc(t('map.viewMap'))}</span></button>
    </div>`;
}

function renderMapPostCard(p, selectedId, esc) {
    const isLost = p.type === 'LOST';
    const selCls = selectedId === p.id ? ' is-selected' : '';
    const locText = [p.ward, shortProvince(p.area_name)].filter(Boolean).join(' · ') || t('common.nationwide');
    const thumb = p.thumb_url
        ? `<img src="${esc(p.thumb_url)}" alt="${esc(p.title)}">`
        : renderCategoryFallback(p.category_name, { size: 'sm' });
    const rewardPill = p.has_reward
        ? `<span class="map-reward-pill">${icon('gift', 'ico-2xs')}<span>${esc(t('map.chipReward'))}</span></span>`
        : '';
    return `<article class="map-post-card${selCls}" data-card-id="${esc(p.id)}">
        <div class="map-post-thumb">${thumb}</div>
        <div class="map-post-body">
            <div>
                <div class="map-post-head"><h3>${esc(p.title)}</h3><span class="map-post-status ${isLost ? 'is-lost' : 'is-found'}">${esc(t(isLost ? 'map.chipLost' : 'map.chipFound'))}</span></div>
                <p class="map-post-loc">${esc(locText)}</p>
            </div>
            <div class="map-post-foot">
                <span class="map-post-time">${esc(formatMapDate(p.event_at))}</span>
                <div class="map-post-badges">${rewardPill}<button type="button" class="map-locate-pill" data-locate-id="${esc(p.id)}">${icon('mapPin', 'ico-2xs')}<span>${esc(t('map.locate'))}</span></button></div>
            </div>
        </div>
    </article>`;
}

export function renderMapList(postsListEl, paginationEl, items, { currentPage, selectedId, esc }) {
    if (!items.length) {
        if (paginationEl) { paginationEl.innerHTML = ''; paginationEl.hidden = true; }
        postsListEl.innerHTML = `<div class="map-posts-empty"><strong>${esc(t('map.emptyTitle'))}</strong><p>${esc(t('map.emptyDesc'))}</p><button type="button" id="map-empty-reset" class="primary">${esc(t('map.emptyReset'))}</button></div>`;
        return 1;
    }
    const totalPages = Math.max(1, Math.ceil(items.length / MAP_PAGE_SIZE));
    const safePage = Math.min(Math.max(1, currentPage), totalPages);
    const start = (safePage - 1) * MAP_PAGE_SIZE;
    postsListEl.innerHTML = items.slice(start, start + MAP_PAGE_SIZE).map((p) => renderMapPostCard(p, selectedId, esc)).join('');
    if (paginationEl) {
        const pagerHtml = numberedPager({ page: safePage, totalPages, attr: 'data-map-page', compact: true });
        paginationEl.innerHTML = pagerHtml;
        paginationEl.hidden = !pagerHtml;
    }
    return safePage;
}

export function renderPreviewCard(p, radiusM, esc) {
    const isLost = p.type === 'LOST';
    const locSummary = [p.location_detail, p.ward, shortProvince(p.area_name)].filter(Boolean).join(' · ');
    const dt = formatMapDate(p.event_at);
    const thumb = p.thumb_url
        ? `<img src="${esc(p.thumb_url)}" alt="${esc(p.title)}">`
        : renderCategoryFallback(p.category_name, { size: 'sm' });
    const rewardPill = p.has_reward
        ? `<span class="map-reward-pill">${icon('gift', 'ico-2xs')}<span>${esc(t('map.chipReward'))}</span></span>`
        : '';
    return `<div class="map-preview-inner">
        <div class="map-preview-thumb">${thumb}</div>
        <div class="map-preview-body">
            <div class="map-preview-top">
                <div class="map-preview-tags">
                    <span class="map-preview-tag ${isLost ? 'is-lost' : 'is-found'}">${esc(t(isLost ? 'explore.badgeLost' : 'explore.badgeFound'))}</span>
                    <span class="map-preview-tag is-radius">${esc(t('map.previewRadius', { radius: formatNumber(radiusM) }))}</span>
                    ${rewardPill}
                </div>
                <button type="button" id="map-preview-close" class="map-preview-close" aria-label="${esc(t('map.closePreview'))}">${icon('x', 'ico-sm')}</button>
            </div>
            <h3>${esc(p.title)}</h3>
            <p class="map-preview-desc">${esc(p.description || t('map.previewFallbackDesc'))}</p>
            <div class="map-preview-foot">
                <span class="map-preview-meta">${esc(locSummary)}${dt ? ' · ' + esc(dt) : ''}</span>
                <div class="map-preview-actions"><a href="/posts/${esc(p.id)}" data-nav class="map-preview-link">${esc(t('map.viewDetails'))}</a></div>
            </div>
        </div>
    </div>`;
}
