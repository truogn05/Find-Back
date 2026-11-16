import { esc, link } from '../components/ui.js';
import { get } from '../services/api.js';
import { catalogs } from '../features/posts/catalogs.js';

const ICONS = {
    search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>`,
    pin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`,
    camera: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`,
    send: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>`,
    clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>`,
    wallet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"/></svg>`,
    phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></svg>`,
    pet: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.5a3.5 3.5 0 0 1-6.84 1.045Q6.52 17.48 4.46 16.84A3.5 3.5 0 0 1 5.5 10Z"/></svg>`,
    key: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 18v3c0 .6.4 1 1 1h4v-3h3v-3h2l1.4-1.4a6.5 6.5 0 1 0-4-4Z"/><circle cx="16.5" cy="7.5" r=".5" fill="currentColor"/></svg>`,
    bag: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><path d="M9 6V4a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2"/><path d="M8 21v-5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v5"/></svg>`,
    gem: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12l4 6-10 13L2 9Z"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/></svg>`,
    more: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>`,
};

const CATEGORY_ORDER = [
    'Ví & Giấy tờ',
    'Điện thoại & Laptop',
    'Thú cưng',
    'Chìa khóa',
    'Balo & Túi xách',
    'Trang sức',
    'Khác',
];

function sortCategories(cats) {
    return [...cats].sort((a, b) => {
        const ia = CATEGORY_ORDER.indexOf(a.name);
        const ib = CATEGORY_ORDER.indexOf(b.name);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
}

function categoryIcon(name) {
    if (name.includes('Ví')) return ICONS.wallet;
    if (name.includes('Điện thoại')) return ICONS.phone;
    if (name.includes('Thú cưng')) return ICONS.pet;
    if (name.includes('Chìa khóa')) return ICONS.key;
    if (name.includes('Balo')) return ICONS.bag;
    if (name.includes('Trang sức')) return ICONS.gem;
    return ICONS.more;
}

function shortProvince(name = '') {
    return name.replace(/^Thành phố\s+/i, '').replace(/^Tỉnh\s+/i, '');
}

function formatLocation(post) {
    const prov = shortProvince(post.areaName || '');
    if (post.ward && prov) return `${post.ward}, ${prov}`;
    return prov || post.areaName || 'Việt Nam';
}

function relativeTime(iso) {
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

function renderListingCard(post) {
    const isLost = post.type === 'LOST';
    const badgeClass = isLost ? 'listing-badge--lost' : 'listing-badge--found';
    const badgeLabel = isLost ? 'THẤT LẠC' : 'NHẶT ĐƯỢC';
    const thumb = post.images?.length
        ? `<img src="${esc(post.images[0].url)}" alt="${esc(post.title)}" loading="lazy">`
        : `<div class="listing-card-placeholder">${esc(post.categoryName || 'FindBack')}</div>`;
    return `<a class="listing-card" data-nav href="/posts/${esc(post.id)}">
        <div class="listing-card-media">
            ${thumb}
            <span class="listing-badge ${badgeClass}">${badgeLabel}</span>
        </div>
        <div class="listing-card-body">
            <h3 class="listing-card-title">${esc(post.title)}</h3>
            <div class="listing-card-meta">
                <span class="listing-meta-item" title="${esc(formatLocation(post))}">
                    ${ICONS.pin}
                    <span class="listing-meta-text">${esc(formatLocation(post))}</span>
                </span>
                <span class="listing-meta-item">
                    ${ICONS.clock}
                    <span>${esc(relativeTime(post.eventAt || post.createdAt))}</span>
                </span>
                ${post.hasReward ? `<span class="listing-reward-tag">🎁 Có hậu tạ</span>` : ''}
            </div>
        </div>
    </a>`;
}

function pickHeroPins(posts) {
    if (!posts.length) return [];
    const chosen = [];
    const seen = new Set();
    const firstFound = posts.find((p) => p.type === 'FOUND');
    const firstLost = posts.find((p) => p.type === 'LOST');
    for (const candidate of [firstFound, firstLost, ...posts]) {
        if (candidate && !seen.has(candidate.id)) {
            seen.add(candidate.id);
            chosen.push(candidate);
        }
        if (chosen.length === 3) break;
    }
    return chosen;
}

function renderHeroPins(posts) {
    const featured = pickHeroPins(posts);
    if (!featured.length) return '';
    return featured
        .map((post) => {
            const isFound = post.type === 'FOUND';
            const statusClass = isFound ? 'home-pin-status--found' : 'home-pin-status--lost';
            const statusText = isFound ? 'Nhặt được' : 'Thất lạc';
            const imgSrc = post.images?.[0]?.url || '/images/ai-scan-sample.jpg';
            return `<a class="home-map-pin-card" data-nav href="/posts/${esc(post.id)}">
                <img class="home-pin-thumb" src="${esc(imgSrc)}" alt="${esc(post.title)}" loading="lazy">
                <span class="home-pin-info">
                    <span class="home-pin-title">${esc(post.title)}</span>
                    <span class="home-pin-status ${statusClass}">${statusText}</span>
                </span>
            </a>`;
        })
        .join('');
}

let homeBootstrap = null;

export async function home() {
    const [[rawCats, areas], posts] = await Promise.all([catalogs(), get('/posts?limit=24')]);
    const cats = sortCategories(rawCats);
    homeBootstrap = { cats, areas, posts };
    const secondThumb = posts[1]?.images?.[0]?.url || '/images/ai-scan-sample.jpg';

    return `<div class="home-page">
        <section class="home-hero">
            <div class="home-container home-hero-inner">
                <div class="home-hero-grid">
                    <div class="home-hero-main">
                        <p class="home-eyebrow"><span class="home-eyebrow-dot"></span>ỨNG DỤNG TÌM ĐỒ THẤT LẠC</p>
                        <h1 class="home-headline">Đồ thất lạc. <span>Hy vọng</span> tìm lại.</h1>
                        <p class="home-lead">Đăng tin mất đồ, kết nối với người nhặt được và tìm kiếm bằng hình ảnh AI. FindBack giúp việc hoàn trả đồ vật đơn giản, an toàn và nhanh chóng.</p>

                        <div class="home-search-widget">
                            <div class="home-search-tabs" role="tablist" aria-label="Chế độ tìm kiếm">
                                <button type="button" class="home-search-tab is-active" data-home-tab="ALL">Tất cả</button>
                                <button type="button" class="home-search-tab" data-home-tab="LOST">Đồ bị mất</button>
                                <button type="button" class="home-search-tab" data-home-tab="FOUND">Nhặt được đồ</button>
                            </div>

                            <form class="home-search-bar" id="home-search-form">
                                <div class="home-search-field home-search-field--keyword">
                                    <span class="home-search-icon">${ICONS.search}</span>
                                    <input id="home-keyword-input" class="home-search-input" type="text" placeholder="Nhập tên đồ vật, từ khóa..." aria-label="Từ khóa tìm kiếm">
                                </div>
                                <span class="home-search-divider" aria-hidden="true"></span>
                                <div class="home-search-field home-search-field--location">
                                    <span class="home-search-icon">${ICONS.pin}</span>
                                    <input id="home-location-input" class="home-search-input" type="text" list="home-province-list" placeholder="Khu vực..." aria-label="Khu vực">
                                    <datalist id="home-province-list">
                                        ${areas.map((a) => `<option value="${esc(shortProvince(a.name))}"></option>`).join('')}
                                    </datalist>
                                </div>
                                <a class="home-ai-search-btn" data-nav href="/image-search">
                                    ${ICONS.camera}
                                    <span>Tìm bằng ảnh AI</span>
                                </a>
                                <button type="submit" class="home-search-submit">Tìm kiếm</button>
                            </form>
                        </div>

                        <div class="home-cta-row">
                            <button type="button" class="home-btn-primary" id="home-scroll-lost">
                                <span style="width:16px;height:16px;display:inline-flex">${ICONS.search}</span>
                                <span>Tìm đồ ngay</span>
                            </button>
                            <a class="home-btn-outline-orange" data-nav href="/new?type=FOUND">
                                <span style="width:16px;height:16px;display:inline-flex">${ICONS.send}</span>
                                <span>Tôi nhặt được đồ</span>
                            </a>
                        </div>

                        <div class="guest-benefits"><span>✓ Kết nối cộng đồng</span><span>✓ Tìm kiếm thông minh</span><span>✓ Bàn giao hai phía</span></div>
                    </div>

                    <div class="home-hero-visual">
                        <div class="home-map-card">
                            <div class="home-map-stage">
                                <svg class="home-map-svg" viewBox="0 0 500 320" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                                    <rect width="500" height="320" fill="#F2F7F4"/>
                                    <path d="M20 15H145L125 95H20V15Z" fill="#DDF1E4"/>
                                    <path d="M320 180H475V295H350L320 180Z" fill="#DDF1E4"/>
                                    <circle cx="240" cy="80" r="38" fill="#E3F4EA"/>
                                    <path d="M350 -10C325 65 375 110 310 175C255 230 275 280 230 335" stroke="#CBE7F6" stroke-width="26" stroke-linecap="round"/>
                                    <path d="M0 115L500 85" stroke="#FFFFFF" stroke-width="10"/>
                                    <path d="M0 220L500 245" stroke="#FFFFFF" stroke-width="8"/>
                                    <path d="M150 0L185 320" stroke="#FFFFFF" stroke-width="10"/>
                                    <path d="M310 0L275 320" stroke="#FFFFFF" stroke-width="8"/>
                                    <path d="M60 0L410 320" stroke="#FFFFFF" stroke-width="6" stroke-opacity="0.85"/>
                                    <path d="M430 0L120 320" stroke="#FFFFFF" stroke-width="5" stroke-opacity="0.8"/>
                                    <circle cx="252" cy="155" r="56" fill="#F97316" fill-opacity="0.08" class="home-radar-ring"/>
                                    <circle cx="252" cy="155" r="36" fill="#F97316" fill-opacity="0.14"/>
                                    <circle cx="252" cy="155" r="18" fill="#F97316" fill-opacity="0.22"/>
                                    <path d="M252 108C236.536 108 224 120.536 224 136C224 156.5 252 182 252 182C252 182 280 156.5 280 136C280 120.536 267.464 108 252 108Z" fill="#F97316"/>
                                    <circle cx="252" cy="135" r="10.5" fill="#FFFFFF"/>
                                </svg>

                                <div class="home-map-pins">${renderHeroPins(posts)}</div>

                                <div class="home-scanner-stack">
                                    <a class="home-scanner-card" data-nav href="/image-search" aria-label="Tìm kiếm bằng hình ảnh AI">
                                        <img class="home-scanner-img" src="/images/ai-scan-sample.jpg" alt="Quét nhận diện đồ vật bằng AI">
                                        <span class="home-scanner-corner home-scanner-corner--tl" aria-hidden="true"></span>
                                        <span class="home-scanner-corner home-scanner-corner--tr" aria-hidden="true"></span>
                                        <span class="home-scanner-corner home-scanner-corner--bl" aria-hidden="true"></span>
                                        <span class="home-scanner-corner home-scanner-corner--br" aria-hidden="true"></span>
                                        <span class="home-scan-line" aria-hidden="true"></span>
                                    </a>
                                    <a class="home-scanner-card" data-nav href="/image-search" aria-label="So khớp hình ảnh AI">
                                        <div class="home-scanner-match-row">
                                            <img class="home-scanner-mini-thumb" src="${esc(secondThumb)}" alt="Ảnh đối ứng AI">
                                            <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                                                <path d="M4 10C10 5 18 5 24 10" stroke="#6EE7B7" stroke-width="1.8" stroke-dasharray="3 2" stroke-linecap="round"/>
                                                <path d="M21 6.5L24.5 10L20.5 12" stroke="#6EE7B7" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                                                <path d="M24 18C18 23 10 23 4 18" stroke="#6EE7B7" stroke-width="1.8" stroke-dasharray="3 2" stroke-linecap="round"/>
                                                <path d="M7 21.5L3.5 18L7.5 16" stroke="#6EE7B7" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                                            </svg>
                                        </div>
                                        <span class="home-scanner-label">AI Khớp 96%</span>
                                        <span class="home-scanner-corner home-scanner-corner--tl home-scanner-corner--mint" aria-hidden="true"></span>
                                        <span class="home-scanner-corner home-scanner-corner--br home-scanner-corner--mint" aria-hidden="true"></span>
                                    </a>
                                </div>
                            </div>
                        </div>

                        <div class="home-steps-grid">
                            <article class="home-step-card">
                                <h2 class="home-step-title">1. Đăng tin nhanh</h2>
                                <p class="home-step-desc">Ảnh, khu vực, thời gian &amp; đặc điểm</p>
                            </article>
                            <article class="home-step-card">
                                <h2 class="home-step-title">2. AI Tìm đối ứng</h2>
                                <p class="home-step-desc">Tự động so khớp hình ảnh &amp; vị trí</p>
                            </article>
                            <article class="home-step-card">
                                <h2 class="home-step-title">3. Nhận lại đồ</h2>
                                <p class="home-step-desc">Xác minh an toàn &amp; bàn giao trực tiếp</p>
                            </article>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="home-category-section" aria-label="Danh mục phổ biến">
            <div class="home-category-bar">
                <span class="home-category-heading">Danh mục phổ biến</span>
                <div class="home-category-list" id="home-category-list">
                    ${cats
                        .map(
                            (
                                cat
                            ) => `<button type="button" class="home-category-pill" data-home-cat="${esc(cat.id)}">
                                ${categoryIcon(cat.name)}
                                <span>${esc(cat.name)}</span>
                            </button>`
                        )
                        .join('')}
                </div>
            </div>
        </section>

        <div class="home-container">
            <section class="home-listings" id="home-listings">
                <div class="home-listings-head">
                    <div class="home-listings-head-left">
                        <div class="home-listings-title-row">
                            <h2>Tin mới nhất</h2>
                            <p class="home-listings-subtitle">Đồ thất lạc &amp; nhặt được vừa cập nhật</p>
                            <span class="home-count-badge" id="home-count-badge">${posts.length} tin</span>
                        </div>
                        <div class="home-quick-filters" id="home-quick-filters">
                            <button type="button" class="home-qfilter-btn is-active" data-home-qfilter="ALL">Tất cả</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="LOST">Đồ thất lạc</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="FOUND">Đồ nhặt được</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="Hà Nội">Hà Nội</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="Hồ Chí Minh">TP. HCM</button>
                        </div>
                    </div>
                    ${link('/posts', 'Xem tất cả →', 'home-view-all-link')}
                </div>

                <div class="home-listings-grid" id="home-listings-grid">
                    ${posts.map(renderListingCard).join('')}
                </div>

                <div class="home-empty-state" id="home-empty-state" hidden>
                    <h3>Không tìm thấy tin đăng phù hợp</h3>
                    <p>Thử đổi từ khóa, khu vực hoặc xem lại toàn bộ tin mới nhất.</p>
                    <button type="button" class="home-btn-primary" id="home-reset-filters">Xem tất cả tin đăng</button>
                </div>
            </section>

            <div class="home-notice-wrap">
                <div class="notice">Không công khai giấy tờ hoặc dấu hiệu bí mật. Hãy hẹn bàn giao ở nơi công cộng. AI chỉ hỗ trợ tìm kiếm, không chứng minh quyền sở hữu.</div>
            </div>
        </div>
    </div>`;
}

export function mountHome(root) {
    if (!homeBootstrap) return () => {};
    const { posts } = homeBootstrap;
    const ac = new AbortController();
    const { signal } = ac;

    const state = {
        type: 'ALL',
        city: '',
        categoryId: '',
        keyword: '',
        location: '',
    };

    const grid = root.querySelector('#home-listings-grid');
    const emptyEl = root.querySelector('#home-empty-state');
    const countBadge = root.querySelector('#home-count-badge');
    const keywordInput = root.querySelector('#home-keyword-input');
    const locationInput = root.querySelector('#home-location-input');

    function syncUI() {
        root.querySelectorAll('[data-home-tab]').forEach((btn) => {
            btn.classList.toggle('is-active', btn.dataset.homeTab === state.type);
        });
        root.querySelectorAll('[data-home-cat]').forEach((btn) => {
            btn.classList.toggle('is-active', btn.dataset.homeCat === state.categoryId);
        });
        root.querySelectorAll('[data-home-qfilter]').forEach((btn) => {
            const val = btn.dataset.homeQfilter;
            const active =
                (val === 'ALL' && state.type === 'ALL' && !state.city) ||
                (val === state.type && !state.city) ||
                (state.city && val === state.city);
            btn.classList.toggle('is-active', Boolean(active));
        });
    }

    function applyFilter() {
        const kw = state.keyword.toLocaleLowerCase('vi');
        const loc = state.location.toLocaleLowerCase('vi');
        const city = state.city.toLocaleLowerCase('vi');

        const filtered = posts.filter((p) => {
            if (state.type !== 'ALL' && p.type !== state.type) return false;
            if (state.categoryId && p.categoryId !== state.categoryId) return false;
            if (city && !(p.areaName || '').toLocaleLowerCase('vi').includes(city)) return false;
            if (kw) {
                const hay = `${p.title} ${p.description} ${p.categoryName || ''}`.toLocaleLowerCase(
                    'vi'
                );
                if (!hay.includes(kw)) return false;
            }
            if (loc) {
                const locHay =
                    `${p.areaName || ''} ${p.ward || ''} ${p.locationDetail || ''}`.toLocaleLowerCase(
                        'vi'
                    );
                if (!locHay.includes(loc)) return false;
            }
            return true;
        });

        if (countBadge) countBadge.textContent = `${filtered.length} tin`;
        if (!filtered.length) {
            if (grid) grid.innerHTML = '';
            if (emptyEl) emptyEl.hidden = false;
        } else {
            if (emptyEl) emptyEl.hidden = true;
            if (grid) grid.innerHTML = filtered.map(renderListingCard).join('');
        }
        syncUI();
    }

    root.addEventListener(
        'click',
        (ev) => {
            const tabBtn = ev.target.closest('[data-home-tab]');
            if (tabBtn) {
                state.type = tabBtn.dataset.homeTab;
                state.city = '';
                applyFilter();
                return;
            }
            const catBtn = ev.target.closest('[data-home-cat]');
            if (catBtn) {
                const id = catBtn.dataset.homeCat;
                state.categoryId = state.categoryId === id ? '' : id;
                applyFilter();
                return;
            }
            const qfBtn = ev.target.closest('[data-home-qfilter]');
            if (qfBtn) {
                const val = qfBtn.dataset.homeQfilter;
                if (val === 'ALL') {
                    state.type = 'ALL';
                    state.city = '';
                } else if (val === 'LOST' || val === 'FOUND') {
                    state.type = val;
                    state.city = '';
                } else {
                    state.city = val;
                    state.type = 'ALL';
                }
                applyFilter();
                return;
            }
            if (ev.target.closest('#home-scroll-lost')) {
                state.type = 'LOST';
                state.city = '';
                applyFilter();
                root.querySelector('#home-listings')?.scrollIntoView({ behavior: 'smooth' });
                return;
            }
            if (ev.target.closest('#home-reset-filters')) {
                state.type = 'ALL';
                state.city = '';
                state.categoryId = '';
                state.keyword = '';
                state.location = '';
                if (keywordInput) keywordInput.value = '';
                if (locationInput) locationInput.value = '';
                applyFilter();
            }
        },
        { signal }
    );

    const searchForm = root.querySelector('#home-search-form');
    if (searchForm) {
        searchForm.addEventListener(
            'submit',
            (ev) => {
                ev.preventDefault();
                state.keyword = keywordInput?.value.trim() || '';
                state.location = locationInput?.value.trim() || '';
                applyFilter();
                root.querySelector('#home-listings')?.scrollIntoView({ behavior: 'smooth' });
            },
            { signal }
        );
    }

    return () => ac.abort();
}
