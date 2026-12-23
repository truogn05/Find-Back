import { link, esc } from '../../components/ui.js';
import { icon, initials } from '../../components/icons.js';
import { t } from '../../utils/preferences.js';

export function isAdminPathActive(href, currentPath) {
    if (href === '/admin') return currentPath === '/admin';
    if (href === '/admin/reports') {
        return currentPath.startsWith('/admin/reports') || currentPath.startsWith('/admin/disputes');
    }
    return currentPath === href || currentPath.startsWith(href + '/');
}

function renderAvatarContent(u) {
    if (u?.avatarDataUrl) return `<img src="${esc(u.avatarDataUrl)}" alt="${esc(t('common.avatarAlt'))}">`;
    return `<span>${esc(initials(u?.displayName || u?.username || 'FB'))}</span>`;
}

function navPill(path, icoName, label) {
    const isExploreGroup =
        path === '/posts' &&
        (location.pathname === '/posts' || location.pathname === '/posts/search');
    const active = location.pathname === path || isExploreGroup ? ' is-active' : '';
    return `<a href="${path}" data-nav class="nav-pill${active}">${icon(icoName, 'ico-xs')}<span>${esc(label)}</span></a>`;
}

function adminNavPill(path, icoName, label, badgeHtml = '') {
    const active = isAdminPathActive(path, location.pathname) ? ' is-active' : '';
    return `<a href="${path}" data-nav class="nav-pill${active}">${icon(icoName, 'ico-xs', '1.8')}<span>${esc(label)}</span>${badgeHtml}</a>`;
}

function bellDropdownMarkup(u) {
    const readAllBtn = u
        ? `<button type="button" id="header-read-all" class="linkbtn nav-bell-read-all">${esc(t('header.markAllRead'))}</button>`
        : '';
    return `<div class="nav-bell-wrap" id="header-bell-wrap">
        <button type="button" id="header-bell-btn" class="nav-bell-btn" aria-label="${esc(t('header.notifications'))}" title="${esc(t('header.notifications'))}">
            ${icon('bell', 'ico-md')}<span class="nav-bell-dot" id="header-bell-dot" aria-hidden="true" hidden></span>
        </button>
        <div class="nav-bell-dropdown" id="header-bell-dropdown" hidden>
            <div class="nav-bell-head"><span>${esc(t('header.recentNotifications'))}</span>${readAllBtn}</div>
            <div class="nav-bell-list" id="header-bell-list"><div class="nav-bell-empty">${esc(t('header.loadingNotifications'))}</div></div>
            <div class="nav-bell-foot"><a href="/notifications" data-nav class="nav-bell-all-link">${esc(t('header.viewAllNotifications'))}</a></div>
        </div>
    </div>`;
}

function userDropdownMarkup(u) {
    const handle = u.username ? `@${u.username}` : u.email || '';
    const avatarHtml = renderAvatarContent(u);
    const adminLinks =
        u.role === 'ADMIN'
            ? `<div class="nav-dropdown-divider"></div><a href="/admin" data-nav class="nav-dropdown-item">${icon('sliders', 'ico-sm')}<span>${esc(t('header.menuAdmin'))}</span></a><a href="/admin/insights" data-nav class="nav-dropdown-item">${icon('chart', 'ico-sm')}<span>${esc(t('header.menuInsights'))}</span></a>`
            : '';
    return `<div class="nav-user-wrap" id="header-user-wrap">
        <button type="button" id="header-user-btn" class="nav-user-btn" aria-haspopup="menu">
            <span class="nav-user-avatar">${avatarHtml}</span>
            <span class="nav-user-meta"><strong>${esc(u.displayName || t('common.member'))}</strong><small>${esc(handle)}</small></span>
            ${icon('chevronDown', 'ico-xs')}
        </button>
        <div class="nav-user-dropdown" id="header-user-dropdown" hidden role="menu">
            <div class="nav-user-summary"><div class="nav-user-summary-avatar">${avatarHtml}</div><div class="nav-user-summary-info"><strong>${esc(u.displayName || t('common.member'))}</strong><small>${esc(u.email || handle)}</small></div></div>
            <a href="/profile" data-nav class="nav-dropdown-item">${icon('user', 'ico-sm')}<span>${esc(t('header.menuProfile'))}</span></a>
            <a href="/messenger" data-nav class="nav-dropdown-item">${icon('messageSquare', 'ico-sm')}<span>${esc(t('header.messages'))}</span></a>
            <div class="nav-dropdown-divider"></div>
            <a href="/settings?tab=info" data-nav class="nav-dropdown-item">${icon('user', 'ico-sm')}<span>${esc(t('header.menuInfo'))}</span></a>
            <a href="/settings?tab=security" data-nav class="nav-dropdown-item">${icon('lock', 'ico-sm')}<span>${esc(t('header.menuSecurity'))}</span></a>
            <a href="/settings?tab=privacy" data-nav class="nav-dropdown-item">${icon('shieldCheck', 'ico-sm')}<span>${esc(t('header.menuPrivacy'))}</span></a>
            <a href="/settings?tab=settings" data-nav class="nav-dropdown-item">${icon('sliders', 'ico-sm')}<span>${esc(t('header.menuSettings'))}</span></a>
            ${adminLinks}
            <div class="nav-dropdown-divider"></div>
            <button type="button" class="nav-dropdown-item is-danger" data-act="logout">${icon('logOut', 'ico-sm')}<span>${esc(t('header.menuLogout'))}</span></button>
        </div>
    </div>`;
}

export function renderAdminHeaderMarkup(u) {
    const emailText = u.email || (u.username ? `@${u.username}` : 'admin@findback');
    const avatarHtml = u.avatarDataUrl
        ? `<img src="${esc(u.avatarDataUrl)}" alt="${esc(t('common.avatarAlt'))}">`
        : `<span>${esc(initials(u.displayName || 'QV'))}</span>`;
    const badgeHtml = '<span id="admin-open-reports-badge" class="admin-nav-badge" hidden>0</span>';
    return `<div class="shell nav admin-header-shell">
        <div class="header-left">
            <a href="/admin" data-nav class="brand"><span class="logo" aria-hidden="true"><img src="/logo.svg" alt="" class="brand-logo-img"></span>FindBack</a>
            <nav class="navlinks admin-navlinks" id="admin-nav">
                ${adminNavPill('/admin', 'grid', t('header.adminOverview'))}${adminNavPill('/admin/insights', 'chart', t('header.adminInsights'))}${adminNavPill('/admin/users', 'user', t('header.adminUsers'))}${adminNavPill('/admin/reports', 'flag', t('header.adminReports'), badgeHtml)}${adminNavPill('/admin/audit', 'fileText', t('header.adminAudit'))}
            </nav>
        </div>
        <div class="navend">
            <a href="/admin/reports" data-nav class="nav-bell-btn" title="${esc(t('header.adminPendingAria'))}" aria-label="${esc(t('header.adminPendingAria'))}" hidden>
                ${icon('bell', 'ico-md')}<span class="nav-bell-dot" id="admin-bell-dot" aria-hidden="true" hidden></span>
            </a>
            <div class="nav-user-wrap" id="header-user-wrap">
                <button type="button" id="header-user-btn" class="nav-user-btn" aria-haspopup="menu">
                    <span class="nav-user-avatar admin-user-avatar">${avatarHtml}</span>
                    <span class="nav-user-meta"><strong>${esc(u.displayName || t('common.adminFallback'))}</strong><small>${esc(emailText)}</small></span>
                    ${icon('chevronDown', 'ico-xs')}
                </button>
                <div class="nav-user-dropdown" id="header-user-dropdown" hidden role="menu">
                    <div class="nav-user-summary"><div class="nav-user-summary-avatar admin-user-avatar">${avatarHtml}</div><div class="nav-user-summary-info"><strong>${esc(t('header.adminSuperRole'))}</strong><small>${esc(t('header.adminFullAccess'))}</small></div></div>
                    <a href="/settings?tab=settings" data-nav class="nav-dropdown-item">${icon('sliders', 'ico-sm')}<span>${esc(t('header.menuSettings'))}</span></a>
                    <a href="/admin/audit" data-nav class="nav-dropdown-item">${icon('fileText', 'ico-sm')}<span>${esc(t('header.adminViewAudit'))}</span></a>
                    <button type="button" id="admin-header-export-csv" class="nav-dropdown-item">${icon('download', 'ico-sm')}<span>${esc(t('header.adminExportCsv'))}</span></button>
                    <div class="nav-dropdown-divider"></div>
                    <button type="button" class="nav-dropdown-item is-danger" data-act="logout">${icon('logOut', 'ico-sm')}<span>${esc(t('header.menuLogout'))}</span></button>
                </div>
            </div>
        </div>
    </div>
    <div class="admin-mobile-subnav" id="admin-mobile-nav">
        ${adminNavPill('/admin', 'grid', t('header.adminOverview'))}${adminNavPill('/admin/insights', 'chart', t('header.adminInsights'))}${adminNavPill('/admin/users', 'user', t('header.adminUsers'))}${adminNavPill('/admin/reports', 'flag', t('header.adminReportsShort'))}${adminNavPill('/admin/audit', 'fileText', t('header.adminAudit'))}
    </div>`;
}

export function renderPublicHeaderMarkup(u) {
    const authLinks = u
        ? `${navPill('/messenger', 'messageSquare', t('header.messages'))}${navPill('/me/posts', 'fileText', t('header.myPosts'))}${navPill('/profile', 'user', t('header.menuProfile'))}`
        : '';
    const navItems = `${navPill('/posts', 'compass', t('header.explore'))}${navPill('/map', 'mapPin', t('header.map'))}${authLinks}`;
    const rightEnd = u
        ? `${bellDropdownMarkup(u)}<a href="/new" data-nav class="cta-orange">${icon('plus', 'ico-sm', '2.2')}<span class="cta-orange-label">${esc(t('header.postItem'))}</span></a>${userDropdownMarkup(u)}`
        : link('/login', t('header.login'), 'nav-login-link');
    return `<div class="shell nav"><div class="header-left"><a href="/" data-nav class="brand"><span class="logo" aria-hidden="true"><img src="/logo.svg" alt="" class="brand-logo-img"></span>FindBack</a><nav class="navlinks">${navItems}</nav></div><div class="navend">${rightEnd}</div></div><nav class="public-mobile-subnav" id="public-mobile-nav" aria-label="Primary navigation">${navItems}</nav>`;
}
