import { esc } from '../components/ui.js';
import { api, peekApiCache, setApiCache } from '../services/api.js';
import { catalogs, peekCatalogs } from '../features/posts/catalogs.js';
import { icon, categoryIcon, categoryIconName } from '../components/icons.js';
import { renderListingCard, shortProvince } from '../components/listing-card.js';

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

const HERO_SAMPLE_PINS = [
    {
        title: 'Ví da',
        type: 'LOST',
        statusText: 'Thất lạc · TP. Hà Nội',
        iconName: 'wallet',
    },
    {
        title: 'Tai nghe AirPods',
        type: 'LOST',
        statusText: 'Thất lạc · TP. HCM',
        iconName: 'headphones',
    },
    {
        title: 'Túi Balenciaga',
        type: 'FOUND',
        statusText: 'Nhặt được · TP. Hà Nội',
        iconName: 'bag',
    },
];

function renderHeroPins() {
    return HERO_SAMPLE_PINS.map((item) => {
        const isFound = item.type === 'FOUND';
        const iconBoxCls = isFound ? 'home-pin-icon-box--found' : 'home-pin-icon-box--lost';
        const statusClass = isFound ? 'home-pin-status--found' : 'home-pin-status--lost';
        return `<div class="home-map-pin-card">
                <span class="home-pin-icon-box ${iconBoxCls}">${icon(item.iconName, 'ico-sm')}</span>
                <span class="home-pin-info">
                    <span class="home-pin-title">${esc(item.title)}</span>
                    <span class="home-pin-status ${statusClass}">${esc(item.statusText)}</span>
                </span>
            </div>`;
    }).join('');
}

let homeBootstrap = null;

function homeSkeletonCards(count = 6) {
    return Array.from(
        { length: count },
        () =>
            '<div class="skel-card"><div class="fb-skel skel-media"></div><div class="skel-body"><div class="fb-skel skel-line"></div><div class="fb-skel skel-line skel-line--short"></div><div class="fb-skel skel-line skel-line--sm"></div></div></div>'
    ).join('');
}

function renderHomeMarkup({ cats, areas, posts, isSkeleton = false }) {
    return `<div class="home-page">
        <section class="home-hero">
            <div class="home-container home-hero-inner">
                <div class="home-hero-grid">
                    <div class="home-hero-main">
                        <p class="home-eyebrow"><span class="home-eyebrow-dot"></span>CỘNG ĐỒNG TÌM ĐỒ THẤT LẠC VIỆT NAM</p>
                        <h1 class="home-headline">Đồ thất lạc. <span>Hy vọng</span> tìm lại.</h1>
                        <p class="home-lead">Đăng tin mất đồ, kết nối trực tiếp với người nhặt được và đối chiếu tự động bằng hình ảnh AI. Bàn giao hai phía minh bạch, an toàn.</p>

                        <div class="home-search-widget">
                            <div class="home-search-tabs" role="tablist" aria-label="Chế độ tìm kiếm">
                                <button type="button" class="home-search-tab is-active" data-home-tab="ALL">Tất cả</button>
                                <button type="button" class="home-search-tab" data-home-tab="LOST">Đồ bị mất</button>
                                <button type="button" class="home-search-tab" data-home-tab="FOUND">Nhặt được đồ</button>
                            </div>

                            <form class="home-search-bar" id="home-search-form">
                                <div class="home-search-field home-search-field--keyword">
                                    <span class="home-search-icon">${icon('search', 'ico-sm')}</span>
                                    <input id="home-keyword-input" class="home-search-input" type="text" placeholder="Nhập đồ vật cần tìm: ví da, AirPods, mèo..." aria-label="Từ khóa tìm kiếm">
                                </div>
                                <span class="home-search-divider" aria-hidden="true"></span>
                                <div class="home-search-field home-search-field--location">
                                    <span class="home-search-icon">${icon('mapPin', 'ico-sm')}</span>
                                    <select id="home-location-input" class="home-search-input" aria-label="Tỉnh thành">
                                        <option value="">Toàn quốc</option>
                                        ${areas.map((a) => `<option value="${esc(a.name)}">${esc(shortProvince(a.name))}</option>`).join('')}
                                    </select>
                                </div>
                                <a class="home-ai-search-btn" data-nav href="/image-search">
                                    ${icon('scanFrame', 'ico-sm')}
                                    <span>Tìm bằng ảnh AI</span>
                                </a>
                                <button type="submit" class="home-search-submit">Tìm kiếm</button>
                            </form>
                        </div>

                        <div class="home-cta-row">
                            <button type="button" class="home-btn-primary" id="home-scroll-lost">
                                ${icon('search', 'ico-sm', '2')}
                                <span>Tìm đồ ngay</span>
                            </button>
                            <a class="home-btn-outline-orange" data-nav href="/new?type=FOUND">
                                ${icon('plus', 'ico-sm', '2')}
                                <span>Tôi nhặt được đồ</span>
                            </a>
                        </div>

                        <div class="guest-benefits">
                            <span style="display:inline-flex;align-items:center;gap:6px">${icon('check', 'ico-sm', '2')} Kết nối cộng đồng</span>
                            <span style="display:inline-flex;align-items:center;gap:6px">${icon('check', 'ico-sm', '2')} Đối chiếu ảnh AI</span>
                            <span style="display:inline-flex;align-items:center;gap:6px">${icon('check', 'ico-sm', '2')} Bàn giao hai phía an toàn</span>
                        </div>
                    </div>

                    <div class="home-hero-visual">
                        <div class="home-map-card">
                            <div class="home-map-stage">
                                <svg class="home-map-svg" viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                                    <path d="M0 60h400M0 130h400M0 200h400M80 0v260M180 0v260M280 0v260" stroke="#CBD5E1" stroke-dasharray="4 4"/>
                                    <circle cx="235" cy="140" r="38" stroke="#10B981" stroke-width="1.5" class="home-radar-ring"/>
                                    <circle cx="235" cy="140" r="6" fill="#0D5C4D"/>
                                </svg>

                                <div class="home-map-pins">${renderHeroPins()}</div>

                                <div class="home-scanner-stack">
                                    <a class="home-scanner-card" data-nav href="/image-search" aria-label="Tìm kiếm bằng hình ảnh AI">
                                        <div class="home-scanner-frame">
                                            ${icon('scanBox', 'ico-lg', '1.5')}
                                            <span class="home-scan-line" aria-hidden="true"></span>
                                        </div>
                                        <span class="home-scanner-label">AI Match</span>
                                        <span class="home-scanner-score">Khớp 96%</span>
                                    </a>
                                </div>
                            </div>
                        </div>

                        <div class="home-steps-grid">
                            <article class="home-step-card">
                                <h2 class="home-step-title">1. Đăng tin</h2>
                                <p class="home-step-desc">Ảnh, vị trí &amp; đặc điểm</p>
                            </article>
                            <article class="home-step-card">
                                <h2 class="home-step-title">2. AI Đối ứng</h2>
                                <p class="home-step-desc">So khớp ảnh &amp; tọa độ</p>
                            </article>
                            <article class="home-step-card">
                                <h2 class="home-step-title">3. Bàn giao</h2>
                                <p class="home-step-desc">Xác minh &amp; nhận lại</p>
                            </article>
                        </div>
                    </div>
                </div>
            </div>
        </section>

        <section class="home-category-section" aria-label="Danh mục phổ biến">
            <div class="home-category-bar">
                <span class="home-category-heading">Danh mục phổ biến:</span>
                <div class="home-category-list" id="home-category-list">
                    ${cats
                        .map(
                            (
                                cat
                            ) => `<button type="button" class="home-category-pill" data-home-cat="${esc(cat.id)}">
                                ${categoryIcon(cat.name, 'ico-xs')}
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
                            <span class="home-count-badge" id="home-count-badge">${isSkeleton ? '…' : `${posts.length} tin`}</span>
                        </div>
                        <div class="home-quick-filters" id="home-quick-filters">
                            <button type="button" class="home-qfilter-btn is-active" data-home-qfilter="ALL">Tất cả</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="LOST">Đồ thất lạc</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="FOUND">Đồ nhặt được</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="Hà Nội">Hà Nội</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="Hồ Chí Minh">TP. HCM</button>
                        </div>
                    </div>
                    <a href="/posts" data-nav class="home-view-all-link">
                        <span>Xem tất cả</span>
                        ${icon('arrowRight', 'ico-sm', '2')}
                    </a>
                </div>

                <div class="home-listings-grid" id="home-listings-grid">
                    ${isSkeleton ? homeSkeletonCards(6) : posts.map(renderListingCard).join('')}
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

export function homeShell() {
    const cachedCat = peekCatalogs();
    const cats = cachedCat ? sortCategories(cachedCat[0]) : [];
    const areas = cachedCat ? cachedCat[1] : [];
    const cachedPosts = peekApiCache('/posts?limit=24')?.data?.data || null;
    return renderHomeMarkup({
        cats,
        areas,
        posts: cachedPosts || [],
        isSkeleton: !cachedPosts,
    });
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
