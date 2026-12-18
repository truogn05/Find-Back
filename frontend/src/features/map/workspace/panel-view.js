import { icon, categoryIcon } from '../../../components/icons.js';
import { shortProvince } from '../../../components/listing-card.js';
import { numberedPager } from '../../../components/ui.js';

export const MAP_PAGE_SIZE = 24;

export function formatMapDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

function renderAdvFilterBox(areas, cats, esc) {
    const areaOpts = areas
        .map((a) => `<option value="${esc(a.id)}">${esc(shortProvince(a.name))}</option>`)
        .join('');
    const catOpts = cats
        .map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`)
        .join('');
    return `<div id="map-adv-box" class="map-adv-box" hidden>
        <div class="map-adv-grid-2">
            <div class="map-adv-field">
                <label for="map-area">Tỉnh / Thành phố</label>
                <select id="map-area"><option value="">Toàn quốc</option>${areaOpts}</select>
            </div>
            <div class="map-adv-field">
                <label for="map-ward">Phường / Xã</label>
                <select id="map-ward" disabled><option value="">Tất cả Phường / Xã</option></select>
            </div>
        </div>
        <div class="map-adv-loc-row"><button type="button" id="map-fill-my-addr" class="explore-inline-action">Sử dụng vị trí của tôi</button></div>
        <div class="map-adv-field">
            <label for="map-category">Danh mục</label>
            <select id="map-category"><option value="">Tất cả danh mục</option>${catOpts}</select>
        </div>
        <div class="map-adv-grid-2">
            <div class="map-adv-field"><label for="map-from">Từ ngày</label><input id="map-from" type="date"></div>
            <div class="map-adv-field"><label for="map-to">Đến ngày</label><input id="map-to" type="date"></div>
        </div>
        <div class="map-adv-foot">
            <button type="button" id="map-reset" class="explore-reset-btn">Xóa tất cả lọc</button>
            <button type="button" id="map-adv-done" class="map-adv-done">Xong</button>
        </div>
    </div>`;
}

export function renderMapWorkspaceMarkup(areas, cats, esc) {
    return `<div class="map-workspace">
        <aside id="map-left-panel" class="map-panel">
            <div class="map-panel-inner">
                <div class="map-panel-head">
                    <div class="map-panel-title-row">
                        <div><h1>Bản đồ đồ thất lạc</h1><p>Vị trí gần đúng do cộng đồng chia sẻ</p></div>
                        <span id="map-result-badge" class="map-result-badge">0 tin</span>
                    </div>
                    <div class="map-search-row">
                        <div class="map-search-input-wrap">
                            ${icon('search', 'ico-sm')}
                            <input id="map-keyword" type="text" maxlength="120" placeholder="Tìm ví da, AirPods, thú cưng, đường..." aria-label="Từ khóa tìm kiếm trên bản đồ">
                        </div>
                        <button type="button" id="map-adv-btn" class="map-adv-btn" aria-expanded="false">
                            ${icon('sliders', 'ico-xs')}<span>Lọc</span><span id="map-adv-count" class="map-adv-dot" hidden>0</span>
                        </button>
                    </div>
                    <div class="map-quick-chips" role="group" aria-label="Lọc nhanh theo loại tin">
                        <button type="button" class="map-chip is-active" data-qtype="">Tất cả</button>
                        <button type="button" class="map-chip map-chip--lost" data-qtype="LOST">${icon('alertCircle', 'ico-xs')}<span>Thất lạc</span></button>
                        <button type="button" class="map-chip map-chip--found" data-qtype="FOUND">${icon('checkCircle', 'ico-xs')}<span>Nhặt được</span></button>
                        <button type="button" id="map-quick-reward" class="map-chip map-chip--reward">${icon('gift', 'ico-xs')}<span>Có hậu tạ</span></button>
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
                <button type="button" id="map-toggle-sidebar" class="map-glass-hud map-hud-icon-btn map-hud-icon-btn--collapse" title="Thu gọn danh sách" aria-label="Thu gọn danh sách">${icon('panelLeftClose', 'ico-md')}</button>
                <div class="map-glass-hud map-stat-pill">
                    <span class="map-stat-item is-lost">${icon('alertCircle', 'ico-xs')}<span><span id="map-stat-lost">0</span> thất lạc</span></span>
                    <span class="map-stat-divider" aria-hidden="true"></span>
                    <span class="map-stat-item is-found">${icon('checkCircle', 'ico-xs')}<span><span id="map-stat-found">0</span> nhặt được</span></span>
                </div>
                <button type="button" id="map-search-bounds" class="map-glass-hud map-hud-pill-btn">${icon('search', 'ico-xs')}<span>Tìm trong vùng này</span></button>
            </div>
            <div class="map-hud-tr">
                <button type="button" id="map-my-loc" class="map-glass-hud map-hud-pill-btn map-hud-loc-btn">${icon('crosshair', 'ico-sm')}<span>Vị trí của tôi</span></button>
            </div>
            <div id="map-active-preview" class="map-glass-hud map-active-preview" hidden></div>
        </section>
        <button type="button" id="map-mobile-toggle" class="map-mobile-toggle">${icon('map', 'ico-sm')}<span id="map-mobile-label">Xem bản đồ</span></button>
    </div>`;
}

function renderMapPostCard(p, selectedId, esc) {
    const isLost = p.type === 'LOST';
    const selCls = selectedId === p.id ? ' is-selected' : '';
    const locText = [p.ward, shortProvince(p.area_name)].filter(Boolean).join(' · ') || 'Toàn quốc';
    const thumb = p.thumb_url
        ? `<img src="${esc(p.thumb_url)}" alt="${esc(p.title)}">`
        : categoryIcon(p.category_name, 'ico-lg');
    const rewardPill = p.has_reward
        ? `<span class="map-reward-pill">${icon('gift', 'ico-2xs')}<span>Có hậu tạ</span></span>`
        : '';
    return `<article class="map-post-card${selCls}" data-card-id="${esc(p.id)}">
        <div class="map-post-thumb">${thumb}</div>
        <div class="map-post-body">
            <div>
                <div class="map-post-head"><h3>${esc(p.title)}</h3><span class="map-post-status ${isLost ? 'is-lost' : 'is-found'}">${isLost ? 'Thất lạc' : 'Nhặt được'}</span></div>
                <p class="map-post-loc">${esc(locText)}</p>
            </div>
            <div class="map-post-foot">
                <span class="map-post-time">${esc(formatMapDate(p.event_at))}</span>
                <div class="map-post-badges">${rewardPill}<button type="button" class="map-locate-pill" data-locate-id="${esc(p.id)}">${icon('mapPin', 'ico-2xs')}<span>Định vị</span></button></div>
            </div>
        </div>
    </article>`;
}

export function renderMapList(postsListEl, paginationEl, items, { currentPage, selectedId, esc }) {
    if (!items.length) {
        if (paginationEl) { paginationEl.innerHTML = ''; paginationEl.hidden = true; }
        postsListEl.innerHTML = '<div class="map-posts-empty"><strong>Không tìm thấy tin nào phù hợp</strong><p>Thử mở rộng khu vực bản đồ hoặc xóa bớt điều kiện lọc.</p><button type="button" id="map-empty-reset" class="primary">Đặt lại bộ lọc</button></div>';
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
        : categoryIcon(p.category_name, 'ico-lg');
    const rewardPill = p.has_reward
        ? `<span class="map-reward-pill">${icon('gift', 'ico-2xs')}<span>Có hậu tạ</span></span>`
        : '';
    return `<div class="map-preview-inner">
        <div class="map-preview-thumb">${thumb}</div>
        <div class="map-preview-body">
            <div class="map-preview-top">
                <div class="map-preview-tags">
                    <span class="map-preview-tag ${isLost ? 'is-lost' : 'is-found'}">${isLost ? 'THẤT LẠC' : 'NHẶT ĐƯỢC'}</span>
                    <span class="map-preview-tag is-radius">Bán kính ±${radiusM}m</span>
                    ${rewardPill}
                </div>
                <button type="button" id="map-preview-close" class="map-preview-close" aria-label="Đóng xem nhanh">${icon('x', 'ico-sm')}</button>
            </div>
            <h3>${esc(p.title)}</h3>
            <p class="map-preview-desc">${esc(p.description || 'Xem chi tiết để biết thêm thông tin mô tả và liên hệ.')}</p>
            <div class="map-preview-foot">
                <span class="map-preview-meta">${esc(locSummary)}${dt ? ' · ' + esc(dt) : ''}</span>
                <div class="map-preview-actions"><a href="/posts/${esc(p.id)}" data-nav class="map-preview-link">Xem chi tiết</a></div>
            </div>
        </div>
    </div>`;
}
