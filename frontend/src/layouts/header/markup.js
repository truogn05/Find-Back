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
    if (u?.avatarDataUrl) return `<img src="${esc(u.avatarDataUrl)}" alt="Avatar">`;
    return `<span>${esc(initials(u?.displayName || u?.username || 'FB'))}</span>`;
}

function navPill(path, icoName, label) {
    const active = location.pathname === path ? ' is-active' : '';
    return `<a href="${path}" data-nav class="nav-pill${active}">${icon(icoName, 'ico-xs')}<span>${esc(label)}</span></a>`;
}

function adminNavPill(path, icoName, label, badgeHtml = '') {
    const active = isAdminPathActive(path, location.pathname) ? ' is-active' : '';
    return `<a href="${path}" data-nav class="nav-pill${active}">${icon(icoName, 'ico-xs', '1.8')}<span>${esc(label)}</span>${badgeHtml}</a>`;
}

function bellDropdownMarkup(u) {
    const readAllBtn = u
        ? `<button type="button" id="header-read-all" class="linkbtn nav-bell-read-all">${esc(t('nav_read_all'))}</button>`
        : '';
    return `<div class="nav-bell-wrap" id="header-bell-wrap">
        <button type="button" id="header-bell-btn" class="nav-bell-btn" aria-label="${esc(t('nav_notifications'))}" title="${esc(t('nav_notifications'))}">
            ${icon('bell', 'ico-md')}<span class="nav-bell-dot" id="header-bell-dot" aria-hidden="true" hidden></span>
        </button>
        <div class="nav-bell-dropdown" id="header-bell-dropdown" hidden>
            <div class="nav-bell-head"><span>${esc(t('nav_notif_new'))}</span>${readAllBtn}</div>
            <div class="nav-bell-list" id="header-bell-list"><div class="nav-bell-empty">Đang tải thông báo…</div></div>
            <div class="nav-bell-foot"><a href="/notifications" data-nav class="nav-bell-all-link">${esc(t('nav_view_all_notif'))}</a></div>
        </div>
    </div>`;
}

function userDropdownMarkup(u) {
    const handle = u.username ? `@${u.username}` : u.email || '';
    const avatarHtml = renderAvatarContent(u);
    const adminLinks =
        u.role === 'ADMIN'
            ? `<div class="nav-dropdown-divider"></div><a href="/admin" data-nav class="nav-dropdown-item">${icon('sliders', 'ico-sm')}<span>${esc(t('menu_admin'))}</span></a><a href="/admin/insights" data-nav class="nav-dropdown-item">${icon('chart', 'ico-sm')}<span>${esc(t('menu_insights'))}</span></a>`
            : '';
    return `<div class="nav-user-wrap" id="header-user-wrap">
        <button type="button" id="header-user-btn" class="nav-user-btn" aria-haspopup="menu">
            <span class="nav-user-avatar">${avatarHtml}</span>
            <span class="nav-user-meta"><strong>${esc(u.displayName || 'Thành viên')}</strong><small>${esc(handle)}</small></span>
            ${icon('chevronDown', 'ico-xs')}
        </button>
        <div class="nav-user-dropdown" id="header-user-dropdown" hidden role="menu">
            <div class="nav-user-summary"><div class="nav-user-summary-avatar">${avatarHtml}</div><div class="nav-user-summary-info"><strong>${esc(u.displayName || 'Thành viên')}</strong><small>${esc(u.email || handle)}</small></div></div>
            <a href="/profile" data-nav class="nav-dropdown-item">${icon('user', 'ico-sm')}<span>${esc(t('menu_profile'))}</span></a>
            <a href="/messenger" data-nav class="nav-dropdown-item">${icon('messageSquare', 'ico-sm')}<span>${esc(t('nav_messages'))}</span></a>
            <div class="nav-dropdown-divider"></div>
            <a href="/settings?tab=info" data-nav class="nav-dropdown-item">${icon('user', 'ico-sm')}<span>${esc(t('menu_info'))}</span></a>
            <a href="/settings?tab=security" data-nav class="nav-dropdown-item">${icon('lock', 'ico-sm')}<span>${esc(t('menu_security'))}</span></a>
            <a href="/settings?tab=privacy" data-nav class="nav-dropdown-item">${icon('shieldCheck', 'ico-sm')}<span>${esc(t('menu_privacy'))}</span></a>
            <a href="/settings?tab=settings" data-nav class="nav-dropdown-item">${icon('sliders', 'ico-sm')}<span>${esc(t('menu_settings'))}</span></a>
            ${adminLinks}
            <div class="nav-dropdown-divider"></div>
            <button type="button" class="nav-dropdown-item is-danger" data-act="logout">${icon('logOut', 'ico-sm')}<span>${esc(t('menu_logout'))}</span></button>
        </div>
    </div>`;
}

export function renderAdminHeaderMarkup(u) {
    const emailText = u.email || (u.username ? `@${u.username}` : 'admin@findback');
    const avatarHtml = u.avatarDataUrl
        ? `<img src="${esc(u.avatarDataUrl)}" alt="Avatar">`
        : `<span>${esc(initials(u.displayName || 'QV'))}</span>`;
    const badgeHtml = '<span id="admin-open-reports-badge" class="admin-nav-badge" hidden>0</span>';
    return `<div class="shell nav admin-header-shell">
        <div class="header-left">
            <a href="/admin" data-nav class="brand"><span class="logo" aria-hidden="true"><img src="/logo.svg" alt="" class="brand-logo-img"></span>FindBack</a>
            <nav class="navlinks admin-navlinks" id="admin-nav">
                ${adminNavPill('/admin', 'grid', 'Tổng quan')}${adminNavPill('/admin/insights', 'chart', 'Phân tích')}${adminNavPill('/admin/users', 'user', 'Tài khoản')}${adminNavPill('/admin/reports', 'flag', 'Báo cáo & Tranh chấp', badgeHtml)}${adminNavPill('/admin/audit', 'fileText', 'Nhật ký')}
            </nav>
        </div>
        <div class="navend">
            <a href="/admin/reports" data-nav class="nav-bell-btn" title="Báo cáo & Tranh chấp cần xử lý" aria-label="Báo cáo & Tranh chấp cần xử lý" hidden>
                ${icon('bell', 'ico-md')}<span class="nav-bell-dot" id="admin-bell-dot" aria-hidden="true" hidden></span>
            </a>
            <div class="nav-user-wrap" id="header-user-wrap">
                <button type="button" id="header-user-btn" class="nav-user-btn" aria-haspopup="menu">
                    <span class="nav-user-avatar admin-user-avatar">${avatarHtml}</span>
                    <span class="nav-user-meta"><strong>${esc(u.displayName || 'Quản trị viên')}</strong><small>${esc(emailText)}</small></span>
                    ${icon('chevronDown', 'ico-xs')}
                </button>
                <div class="nav-user-dropdown" id="header-user-dropdown" hidden role="menu">
                    <div class="nav-user-summary"><div class="nav-user-summary-avatar admin-user-avatar">${avatarHtml}</div><div class="nav-user-summary-info"><strong>Super Administrator</strong><small>Toàn quyền quản trị hệ thống</small></div></div>
                    <a href="/admin/audit" data-nav class="nav-dropdown-item">${icon('fileText', 'ico-sm')}<span>Xem nhật ký thao tác</span></a>
                    <button type="button" id="admin-header-export-csv" class="nav-dropdown-item">${icon('download', 'ico-sm')}<span>Xuất báo cáo hệ thống (CSV)</span></button>
                    <div class="nav-dropdown-divider"></div>
                    <button type="button" class="nav-dropdown-item is-danger" data-act="logout">${icon('logOut', 'ico-sm')}<span>Đăng xuất</span></button>
                </div>
            </div>
        </div>
    </div>
    <div class="admin-mobile-subnav" id="admin-mobile-nav">
        ${adminNavPill('/admin', 'grid', 'Tổng quan')}${adminNavPill('/admin/insights', 'chart', 'Phân tích')}${adminNavPill('/admin/users', 'user', 'Tài khoản')}${adminNavPill('/admin/reports', 'flag', 'Báo cáo')}${adminNavPill('/admin/audit', 'fileText', 'Nhật ký')}
    </div>`;
}

export function renderPublicHeaderMarkup(u) {
    const authLinks = u
        ? `${navPill('/messenger', 'messageSquare', t('nav_messages'))}${navPill('/me/posts', 'fileText', t('nav_my_posts'))}${navPill('/profile', 'user', t('menu_profile'))}`
        : '';
    const rightEnd = u
        ? `${bellDropdownMarkup(u)}<a href="/new" data-nav class="cta-orange">${icon('plus', 'ico-sm', '2.2')}<span>${esc(t('nav_post'))}</span></a>${userDropdownMarkup(u)}`
        : `${link('/login', t('nav_login'), 'nav-login-link')}<a href="/new?type=LOST" data-nav class="cta-orange">${icon('plus', 'ico-sm', '2.2')}<span>${esc(t('nav_post_lost'))}</span></a>`;
    return `<div class="shell nav"><div class="header-left"><a href="/" data-nav class="brand"><span class="logo" aria-hidden="true"><img src="/logo.svg" alt="" class="brand-logo-img"></span>FindBack</a><nav class="navlinks">${navPill('/posts', 'compass', t('nav_explore'))}${navPill('/map', 'mapPin', t('nav_map'))}${authLinks}</nav></div><div class="navend">${rightEnd}</div></div>`;
}
