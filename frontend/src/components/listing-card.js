import { esc } from './ui.js';
import { icon } from './icons.js';

export function shortProvince(name = '') {
    return String(name)
        .replace(/^Thành phố\s+/i, 'TP. ')
        .replace(/^Tỉnh\s+/i, '');
}

export function formatLocation(post) {
    const prov = shortProvince(post.areaName || '');
    if (post.ward && prov) return `${post.ward}, ${prov}`;
    return prov || post.areaName || 'Việt Nam';
}

export function relativeTime(iso) {
    const diffMs = Date.now() - Date.parse(iso);
    if (!Number.isFinite(diffMs) || diffMs < 0) return 'Vừa xong';
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return `${Math.max(1, mins)} phút trước`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} giờ trước`;
    const days = Math.floor(hours / 24);
    if (days === 1) return 'Hôm qua';
    if (days < 30) return `${days} ngày trước`;
    return new Date(iso).toLocaleDateString('vi-VN');
}

export function renderListingCard(post) {
    const isLost = post.type === 'LOST';
    const badgeClass = isLost ? 'listing-badge--lost' : 'listing-badge--found';
    const badgeLabel = isLost ? 'THẤT LẠC' : 'NHẶT ĐƯỢC';
    const thumb = post.images?.length
        ? `<img src="${esc(post.images[0].thumbUrl || post.images[0].url)}" alt="${esc(post.title)}" loading="lazy">`
        : `<div class="listing-card-placeholder">${esc(post.categoryName || 'FindBack')}</div>`;
    const locText = formatLocation(post);
    const timeText = relativeTime(post.eventAt || post.createdAt);

    return `<a class="listing-card" data-nav href="/posts/${esc(post.id)}">
        <div class="listing-card-media">
            ${thumb}
            <span class="listing-badge ${badgeClass}">${badgeLabel}</span>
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
                    ${
                        post.hasReward
                            ? `<span class="listing-reward-tag">${icon('gift', 'ico-2xs')}<span>Có hậu tạ</span></span>`
                            : ''
                    }
                </div>
            </div>
        </div>
    </a>`;
}
