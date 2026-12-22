import { esc } from './ui.js';
import { icon } from './icons.js';
import { renderCategoryFallback } from './category-fallback.js';
import { formatRelativeTime, t, tCategory } from '../utils/preferences.js';

export function shortProvince(name = '') {
    return String(name)
        .replace(/^Thành phố\s+/i, 'TP. ')
        .replace(/^Tỉnh\s+/i, '');
}

export function formatLocation(post) {
    const prov = shortProvince(post.areaName || '');
    if (post.ward && prov) return `${post.ward}, ${prov}`;
    return prov || post.areaName || t('common.vietnam');
}

export function relativeTime(iso) {
    return formatRelativeTime(iso);
}

export function renderListingCard(post, options) {
    const isLost = post.type === 'LOST';
    const badgeClass = isLost ? 'listing-badge--lost' : 'listing-badge--found';
    const badgeLabel = t(isLost ? 'explore.badgeLost' : 'explore.badgeFound');
    const matchScore =
        options && typeof options === 'object' && options.matchScore != null
            ? Number(options.matchScore)
            : null;
    const matchBadge =
        matchScore != null && Number.isFinite(matchScore)
            ? `<span class="listing-match-badge">${Math.round(matchScore * 100)}% ${esc(t('advSearch.matchUnit'))}</span>`
            : '';
    const thumb = post.images?.length
        ? `<img src="${esc(post.images[0].thumbUrl || post.images[0].url)}" alt="${esc(post.title)}" loading="lazy">`
        : renderCategoryFallback(post.categoryName, { size: 'card' });
    const locText = formatLocation(post);
    const timeText = relativeTime(post.eventAt || post.createdAt);
    const catLabel = post.categoryName ? tCategory(post.categoryName) : '';
    const rightMeta = post.hasReward
        ? `<span class="listing-reward-tag">${icon('gift', 'ico-2xs')}<span>${esc(t('explore.hasReward'))}</span></span>`
        : catLabel
          ? `<span class="listing-cat-label">${esc(catLabel)}</span>`
          : '';

    return `<a class="listing-card" data-nav href="/posts/${esc(post.id)}">
        <div class="listing-card-media">
            ${thumb}
            <span class="listing-badge ${badgeClass}">${esc(badgeLabel)}</span>
            ${matchBadge}
        </div>
        <div class="listing-card-body">
            <h3 class="listing-card-title">${esc(post.title)}</h3>
            <div class="listing-card-meta-rows">
                <div class="listing-meta-row" title="${esc(locText)}">
                    ${icon('mapPin', 'ico-xs')}
                    <span class="listing-meta-text">${esc(locText)}</span>
                </div>
                <div class="listing-meta-bottom">
                    <span class="listing-meta-time">
                        ${icon('clock', 'ico-xs')}
                        <span>${esc(timeText)}</span>
                    </span>
                    ${rightMeta}
                </div>
            </div>
        </div>
    </a>`;
}
