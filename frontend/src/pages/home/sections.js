import { esc } from '../../components/ui.js';
import { icon, categoryIcon } from '../../components/icons.js';
import { renderListingCard, shortProvince } from '../../components/listing-card.js';
import { formatNumber, t, tCategory } from '../../utils/preferences.js';

const CATEGORY_ORDER = ['Ví & Giấy tờ', 'Điện thoại & Laptop', 'Thú cưng', 'Chìa khóa', 'Balo & Túi xách', 'Trang sức', 'Khác'];
const HERO_SAMPLE_PINS = [
    { titleKey: 'home.pinWallet', type: 'LOST', statusKey: 'home.pinLostHanoi', iconName: 'wallet' },
    { titleKey: 'home.pinAirpods', type: 'LOST', statusKey: 'home.pinLostHcm', iconName: 'headphones' },
    { titleKey: 'home.pinBag', type: 'FOUND', statusKey: 'home.pinFoundHanoi', iconName: 'bag' },
];

export function sortCategories(cats) {
    return [...cats].sort((a, b) => {
        const ia = CATEGORY_ORDER.indexOf(a.name);
        const ib = CATEGORY_ORDER.indexOf(b.name);
        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
}

function renderHeroPins() {
    return HERO_SAMPLE_PINS.map((item) => {
        const isFound = item.type === 'FOUND';
        const iconBoxCls = isFound ? 'home-pin-icon-box--found' : 'home-pin-icon-box--lost';
        const statusCls = isFound ? 'home-pin-status--found' : 'home-pin-status--lost';
        return `<div class="home-map-pin-card"><span class="home-pin-icon-box ${iconBoxCls}">${icon(item.iconName, 'ico-sm')}</span><span class="home-pin-info"><span class="home-pin-title">${esc(t(item.titleKey))}</span><span class="home-pin-status ${statusCls}">${esc(t(item.statusKey))}</span></span></div>`;
    }).join('');
}

function homeSkeletonCards(count = 6) {
    return Array.from(
        { length: count },
        () => '<div class="skel-card"><div class="fb-skel skel-media"></div><div class="skel-body"><div class="fb-skel skel-line"></div><div class="fb-skel skel-line skel-line--short"></div><div class="fb-skel skel-line skel-line--sm"></div></div></div>'
    ).join('');
}

function renderHeroVisual() {
    return `<div class="home-hero-visual">
        <div class="home-map-card"><div class="home-map-stage">
            <svg class="home-map-svg" viewBox="0 0 400 260" fill="none" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <path d="M0 60h400M0 130h400M0 200h400M80 0v260M180 0v260M280 0v260" stroke="#CBD5E1" stroke-dasharray="4 4" class="home-map-grid-path"/>
                <circle cx="235" cy="140" r="38" stroke="#10B981" stroke-width="1.5" class="home-radar-ring"/>
                <circle cx="235" cy="140" r="6" fill="#0D5C4D" class="home-radar-dot"/>
            </svg>
            <div class="home-map-pins">${renderHeroPins()}</div>
            <div class="home-scanner-stack">
                <a class="home-scanner-card" data-nav href="/image-search" aria-label="${esc(t('home.aiSearchAria'))}">
                    <div class="home-scanner-frame">${icon('scanBox', 'ico-lg', '1.5')}<span class="home-scan-line" aria-hidden="true"></span></div>
                    <span class="home-scanner-label">${esc(t('home.aiMatchLabel'))}</span>
                    <span class="home-scanner-score">${esc(t('home.aiMatchScore'))}</span>
                </a>
            </div>
        </div></div>
        <div class="home-steps-grid">
            <article class="home-step-card"><h2 class="home-step-title">${esc(t('home.step1Title'))}</h2><p class="home-step-desc">${esc(t('home.step1Desc'))}</p></article>
            <article class="home-step-card"><h2 class="home-step-title">${esc(t('home.step2Title'))}</h2><p class="home-step-desc">${esc(t('home.step2Desc'))}</p></article>
            <article class="home-step-card"><h2 class="home-step-title">${esc(t('home.step3Title'))}</h2><p class="home-step-desc">${esc(t('home.step3Desc'))}</p></article>
        </div>
    </div>`;
}

export function renderHomeMarkup({ cats, areas, posts, isSkeleton = false }) {
    const areaOpts = areas.map((a) => `<option value="${esc(a.name)}">${esc(shortProvince(a.name))}</option>`).join('');
    const catPills = cats.map((cat) => `<button type="button" class="home-category-pill" data-home-cat="${esc(cat.id)}">${categoryIcon(cat.name, 'ico-xs')}<span>${esc(tCategory(cat.name))}</span></button>`).join('');
    const gridHtml = isSkeleton ? homeSkeletonCards(6) : posts.map(renderListingCard).join('');
    const countText = isSkeleton ? '…' : t('home.countBadge', { count: formatNumber(posts.length) });

    return `<div class="home-page">
        <section class="home-hero"><div class="home-container home-hero-inner"><div class="home-hero-grid">
            <div class="home-hero-main">
                <p class="home-eyebrow"><span class="home-eyebrow-dot"></span>${esc(t('home.eyebrow'))}</p>
                <h1 class="home-headline">${esc(t('home.headlineStart'))} <span>${esc(t('home.headlineAccent'))}</span> ${esc(t('home.headlineEnd'))}</h1>
                <p class="home-lead">${esc(t('home.lead'))}</p>
                <div class="home-search-widget">
                    <div class="home-search-tabs" role="tablist" aria-label="${esc(t('home.searchTabsAria'))}">
                        <button type="button" class="home-search-tab is-active" data-home-tab="ALL">${esc(t('home.tabAll'))}</button>
                        <button type="button" class="home-search-tab" data-home-tab="LOST">${esc(t('home.tabLost'))}</button>
                        <button type="button" class="home-search-tab" data-home-tab="FOUND">${esc(t('home.tabFound'))}</button>
                    </div>
                    <form class="home-search-bar" id="home-search-form">
                        <div class="home-search-field home-search-field--keyword"><span class="home-search-icon">${icon('search', 'ico-sm')}</span><input id="home-keyword-input" class="home-search-input" type="text" placeholder="${esc(t('home.keywordPh'))}" aria-label="${esc(t('home.keywordAria'))}"></div>
                        <span class="home-search-divider" aria-hidden="true"></span>
                        <div class="home-search-field home-search-field--location"><span class="home-search-icon">${icon('mapPin', 'ico-sm')}</span><select id="home-location-input" class="home-search-input" aria-label="${esc(t('home.locationAria'))}"><option value="">${esc(t('common.nationwide'))}</option>${areaOpts}</select></div>
                        <a class="home-ai-search-btn" data-nav href="/image-search">${icon('scanFrame', 'ico-sm')}<span>${esc(t('home.aiSearchBtn'))}</span></a>
                        <button type="submit" class="home-search-submit">${esc(t('home.searchSubmit'))}</button>
                    </form>
                </div>
                <div class="home-cta-row">
                    <button type="button" class="home-btn-primary" id="home-scroll-lost">${icon('search', 'ico-sm', '2')}<span>${esc(t('home.ctaFindNow'))}</span></button>
                    <a class="home-btn-outline-orange" data-nav href="/new?type=FOUND">${icon('plus', 'ico-sm', '2')}<span>${esc(t('home.ctaIFound'))}</span></a>
                </div>
                <div class="guest-benefits">
                    <span class="home-benefit-item">${icon('check', 'ico-sm', '2')} ${esc(t('home.benefitCommunity'))}</span>
                    <span class="home-benefit-item">${icon('check', 'ico-sm', '2')} ${esc(t('home.benefitAi'))}</span>
                    <span class="home-benefit-item">${icon('check', 'ico-sm', '2')} ${esc(t('home.benefitSafe'))}</span>
                </div>
            </div>
            ${renderHeroVisual()}
        </div></div></section>
        <section class="home-category-section" aria-label="${esc(t('home.popularCatsAria'))}">
            <div class="home-category-bar"><span class="home-category-heading">${esc(t('home.popularCatsLabel'))}</span><div class="home-category-list" id="home-category-list">${catPills}</div></div>
        </section>
        <div class="home-container">
            <section class="home-listings" id="home-listings">
                <div class="home-listings-head">
                    <div class="home-listings-head-left">
                        <div class="home-listings-title-row"><h2>${esc(t('home.latestTitle'))}</h2><p class="home-listings-subtitle">${esc(t('home.latestSubtitle'))}</p><span class="home-count-badge" id="home-count-badge">${esc(countText)}</span></div>
                        <div class="home-quick-filters" id="home-quick-filters">
                            <button type="button" class="home-qfilter-btn is-active" data-home-qfilter="ALL">${esc(t('home.qfAll'))}</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="LOST">${esc(t('home.qfLost'))}</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="FOUND">${esc(t('home.qfFound'))}</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="Hà Nội">${esc(t('home.qfHanoi'))}</button>
                            <button type="button" class="home-qfilter-btn" data-home-qfilter="Hồ Chí Minh">${esc(t('home.qfHcm'))}</button>
                        </div>
                    </div>
                    <a href="/posts" data-nav class="home-view-all-link"><span>${esc(t('home.viewAll'))}</span>${icon('arrowRight', 'ico-sm', '2')}</a>
                </div>
                <div class="home-listings-grid" id="home-listings-grid">${gridHtml}</div>
                <div class="home-empty-state" id="home-empty-state" hidden><h3>${esc(t('home.emptyTitle'))}</h3><p>${esc(t('home.emptyDesc'))}</p><button type="button" class="home-btn-primary" id="home-reset-filters">${esc(t('home.resetFilters'))}</button></div>
            </section>
            <div class="home-notice-wrap"><div class="notice">${esc(t('home.safetyNotice'))}</div></div>
        </div>
    </div>`;
}
