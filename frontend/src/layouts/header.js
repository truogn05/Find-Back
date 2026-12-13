import { user, get, post } from '../services/api.js';
import { $ } from '../utils/dom.js';
import { link, esc } from '../components/ui.js';
import { icon, initials } from '../components/icons.js';
import { toast } from '../components/toast.js';
import { t, getLocale } from '../utils/preferences.js';

let listenersBound = false;
let lastHeaderKey = null;
let lastBellFetchAt = 0;
let lastAdminBadgeAt = 0;

function isAdminPathActive(href, currentPath) {
    if (href === '/admin') return currentPath === '/admin';
    if (href === '/admin/reports') {
        return currentPath.startsWith('/admin/reports') || currentPath.startsWith('/admin/disputes');
    }
    return currentPath === href || currentPath.startsWith(href + '/');
}

async function hydrateAdminOpenBadge(force = false) {
    if (!user || user.role !== 'ADMIN') return;
    if (!force && Date.now() - lastAdminBadgeAt < 45000) return;
    lastAdminBadgeAt = Date.now();
    try {
        const res = await get('/admin/all-reports?limit=1');
        const openCount = Number(res?.meta?.openCount || 0);
        const badge = $('#admin-open-reports-badge');
        const dot = $('#admin-bell-dot');
        if (badge) {
            badge.textContent = String(openCount);
            badge.hidden = openCount <= 0;
        }
        if (dot) dot.hidden = openCount <= 0;
    } catch {}
}

function bindHeaderEvents() {
    if (listenersBound) return;
    listenersBound = true;

    document.addEventListener('click', async (ev) => {
        const bellToggle = ev.target.closest('#header-bell-btn');
        const userToggle = ev.target.closest('#header-user-btn');
        const readAllBtn = ev.target.closest('#header-read-all');
        const exportCsvBtn = ev.target.closest('#admin-header-export-csv');
        const bellDrop = $('#header-bell-dropdown');
        const userDrop = $('#header-user-dropdown');

        if (exportCsvBtn) {
            ev.preventDefault();
            if (userDrop) userDrop.hidden = true;
            try {
                const [data, { exportAnalyticsCsv }] = await Promise.all([
                    get('/admin/insights?range=7d'),
                    import('../features/admin/charts.js'),
                ]);
                exportAnalyticsCsv(data);
                toast('Đã xuất báo cáo hệ thống (CSV)');
            } catch (err) {
                toast(err.message || 'Không thể xuất báo cáo CSV.');
            }
            return;
        }

        if (bellToggle) {
            ev.stopPropagation();
            if (userDrop) userDrop.hidden = true;
            if (bellDrop) bellDrop.hidden = !bellDrop.hidden;
            return;
        }
        if (userToggle) {
            ev.stopPropagation();
            if (bellDrop) bellDrop.hidden = true;
            if (userDrop) userDrop.hidden = !userDrop.hidden;
            return;
        }
        if (readAllBtn) {
            ev.preventDefault();
            try {
                await post('/notifications/read-all');
                toast('Đã đánh dấu đọc tất cả.');
                if (bellDrop) bellDrop.hidden = true;
                header(null, { forceBell: true });
            } catch (err) {
                toast(err.message);
            }
            return;
        }
        if (
            ev.target.closest('#header-bell-dropdown a') ||
            ev.target.closest('#header-user-dropdown a')
        ) {
            if (bellDrop) bellDrop.hidden = true;
            if (userDrop) userDrop.hidden = true;
            return;
        }
        if (!ev.target.closest('#header-bell-wrap') && bellDrop) bellDrop.hidden = true;
        if (!ev.target.closest('#header-user-wrap') && userDrop) userDrop.hidden = true;
    });
}

function renderAvatarContent(u) {
    if (u?.avatarDataUrl) return `<img src="${esc(u.avatarDataUrl)}" alt="Avatar">`;
    return `<span>${esc(initials(u?.displayName || u?.username || 'FB'))}</span>`;
}

function navPill(path, icoName, label) {
    const active = location.pathname === path ? ' is-active' : '';
    return `<a href="${path}" data-nav class="nav-pill${active}">${icon(icoName, 'ico-xs')}<span>${esc(label)}</span></a>`;
}

function bellDropdownMarkup(u) {
    return `<div class="nav-bell-wrap" id="header-bell-wrap">
        <button type="button" id="header-bell-btn" class="nav-bell-btn" aria-label="${esc(t('nav_notifications'))}" title="${esc(t('nav_notifications'))}">
            ${icon('bell', 'ico-md')}
            <span class="nav-bell-dot" id="header-bell-dot" aria-hidden="true" hidden></span>
        </button>
        <div class="nav-bell-dropdown" id="header-bell-dropdown" hidden>
            <div class="nav-bell-head">
                <span>${esc(t('nav_notif_new'))}</span>
                ${u ? `<button type="button" id="header-read-all" class="linkbtn" style="font-size:12px">${esc(t('nav_read_all'))}</button>` : ''}
            </div>
            <div class="nav-bell-list" id="header-bell-list">
                <div class="nav-bell-empty">Đang tải thông báo…</div>
            </div>
            <div class="nav-bell-foot">
                <a href="/notifications" data-nav style="font-size:12.5px;font-weight:700">${esc(t('nav_view_all_notif'))}</a>
            </div>
        </div>
    </div>`;
}

function userDropdownMarkup(u) {
    const handle = u.username ? `@${u.username}` : u.email || '';
    const avatarHtml = renderAvatarContent(u);
    return `<div class="nav-user-wrap" id="header-user-wrap">
        <button type="button" id="header-user-btn" class="nav-user-btn" aria-haspopup="menu">
            <span class="nav-user-avatar">${avatarHtml}</span>
            <span class="nav-user-meta">
                <strong>${esc(u.displayName || 'Thành viên')}</strong>
                <small>${esc(handle)}</small>
            </span>
            ${icon('chevronDown', 'ico-xs')}
        </button>
        <div class="nav-user-dropdown" id="header-user-dropdown" hidden role="menu">
            <div class="nav-user-summary">
                <div class="nav-user-summary-avatar">${avatarHtml}</div>
                <div class="nav-user-summary-info">
                    <strong>${esc(u.displayName || 'Thành viên')}</strong>
                    <small>${esc(u.email || handle)}</small>
                </div>
            </div>
            <a href="/profile" data-nav class="nav-dropdown-item">${icon('user', 'ico-sm')}<span>${esc(t('menu_profile'))}</span></a>
            <a href="/messenger" data-nav class="nav-dropdown-item">${icon('messageSquare', 'ico-sm')}<span>${esc(t('nav_messages'))}</span></a>
            <div class="nav-dropdown-divider"></div>
            <a href="/settings?tab=info" data-nav class="nav-dropdown-item">${icon('user', 'ico-sm')}<span>${esc(t('menu_info'))}</span></a>
            <a href="/settings?tab=security" data-nav class="nav-dropdown-item">${icon('lock', 'ico-sm')}<span>${esc(t('menu_security'))}</span></a>
            <a href="/settings?tab=privacy" data-nav class="nav-dropdown-item">${icon('shieldCheck', 'ico-sm')}<span>${esc(t('menu_privacy'))}</span></a>
            <a href="/settings?tab=settings" data-nav class="nav-dropdown-item">${icon('sliders', 'ico-sm')}<span>${esc(t('menu_settings'))}</span></a>
            ${
                u.role === 'ADMIN'
                    ? `<div class="nav-dropdown-divider"></div>` +
                      `<a href="/admin" data-nav class="nav-dropdown-item">${icon('sliders', 'ico-sm')}<span>${esc(t('menu_admin'))}</span></a>` +
                      `<a href="/admin/insights" data-nav class="nav-dropdown-item">${icon('chart', 'ico-sm')}<span>${esc(t('menu_insights'))}</span></a>`
                    : ''
            }
            <div class="nav-dropdown-divider"></div>
            <button type="button" class="nav-dropdown-item is-danger" data-act="logout">
                ${icon('logOut', 'ico-sm')}<span>${esc(t('menu_logout'))}</span>
            </button>
        </div>
    </div>`;
}

async function hydrateBellNotifications(force = false) {
    if (!user) return;
    if (!force && Date.now() - lastBellFetchAt < 60000) return;
    lastBellFetchAt = Date.now();
    try {
        const res = await get('/notifications?limit=4');
        const listEl = $('#header-bell-list');
        const dotEl = $('#header-bell-dot');
        if (!listEl || !Array.isArray(res)) return;
        if (!res.length) {
            if (dotEl) dotEl.hidden = true;
            listEl.innerHTML = '<div class="nav-bell-empty">Chưa có thông báo mới.</div>';
            return;
        }
        const unread = res.some((n) => !n.read_at);
        if (dotEl) dotEl.hidden = !unread;
        const labels = {
            CLAIM_SUBMITTED: 'Có yêu cầu nhận đồ mới cho tin của bạn',
            CLAIM_ACCEPTED: 'Yêu cầu nhận đồ đã được chấp nhận',
            CLAIM_REJECTED: 'Yêu cầu nhận đồ đã bị từ chối',
            CLAIM_COMPLETED: 'Bàn giao đồ đã hoàn tất',
            CLAIM_CANCELLED: 'Yêu cầu nhận đồ đã bị hủy',
            CLAIM_DISPUTED: 'Có tranh chấp mới cần xử lý',
            DISPUTE_RESOLVED: 'Tranh chấp đã được phân xử',
            CHAT_MESSAGE: 'Bạn có tin nhắn mới trong hộp thư',
            CHAT_REQUEST: 'Bạn có lời mời trò chuyện mới',
            MATCH: 'Có tin đối ứng mới phù hợp',
            WATCH_MATCH: 'Có tin mới khớp từ khóa theo dõi',
            MODERATED: 'Tin đăng của bạn đã được kiểm duyệt',
            NEW_LOGIN: 'Phát hiện đăng nhập mới vào tài khoản',
        };
        listEl.innerHTML = res
            .slice(0, 3)
            .map((n) => {
                const href = n.payload?.conversationId
                    ? `/messenger/${n.payload.conversationId}`
                    : n.payload?.claimId
                      ? `/claims/${n.payload.claimId}`
                      : n.payload?.postId
                        ? `/posts/${n.payload.postId}`
                        : '/notifications';
                return `<a href="${href}" data-nav class="nav-bell-item">
                    <span class="nav-bell-item-dot${n.read_at ? ' is-read' : ''}"></span>
                    <div>
                        <p>${esc(labels[n.type] || n.type)}</p>
                        <small>${esc(new Date(n.created_at).toLocaleString('vi-VN'))}</small>
                    </div>
                </a>`;
            })
            .join('');
    } catch {}
}

function adminNavPill(path, icoName, label, badgeHtml = '') {
    const active = isAdminPathActive(path, location.pathname) ? ' is-active' : '';
    return `<a href="${path}" data-nav class="nav-pill${active}">${icon(icoName, 'ico-xs', '1.8')}<span>${esc(label)}</span>${badgeHtml}</a>`;
}

function adminHeaderMarkup(u) {
    const emailText = u.email || (u.username ? `@${u.username}` : 'admin@findback');
    const avatarHtml = u.avatarDataUrl
        ? `<img src="${esc(u.avatarDataUrl)}" alt="Avatar">`
        : `<span>${esc(initials(u.displayName || 'QV'))}</span>`;
    const badgeHtml =
        '<span id="admin-open-reports-badge" class="admin-nav-badge" hidden>0</span>';
    return `<div class="shell nav admin-header-shell">
        <div class="header-left">
            <a href="/admin" data-nav class="brand"><span class="logo" aria-hidden="true"><img src="/logo.svg" alt="" class="brand-logo-img"></span>FindBack</a>
            <nav class="navlinks admin-navlinks" id="admin-nav">
                ${adminNavPill('/admin', 'grid', 'Tổng quan')}
                ${adminNavPill('/admin/insights', 'chart', 'Phân tích')}
                ${adminNavPill('/admin/users', 'user', 'Tài khoản')}
                ${adminNavPill('/admin/reports', 'flag', 'Báo cáo & Tranh chấp', badgeHtml)}
                ${adminNavPill('/admin/audit', 'fileText', 'Nhật ký')}
            </nav>
        </div>
        <div class="navend">
            <a href="/admin/reports" data-nav class="nav-bell-btn" title="Báo cáo & Tranh chấp cần xử lý" aria-label="Báo cáo & Tranh chấp cần xử lý" hidden style="display:none">
                ${icon('bell', 'ico-md')}
                <span class="nav-bell-dot" id="admin-bell-dot" aria-hidden="true" hidden></span>
            </a>
            <div class="nav-user-wrap" id="header-user-wrap">
                <button type="button" id="header-user-btn" class="nav-user-btn" aria-haspopup="menu">
                    <span class="nav-user-avatar admin-user-avatar">${avatarHtml}</span>
                    <span class="nav-user-meta">
                        <strong>${esc(u.displayName || 'Quản trị viên')}</strong>
                        <small>${esc(emailText)}</small>
                    </span>
                    ${icon('chevronDown', 'ico-xs')}
                </button>
                <div class="nav-user-dropdown" id="header-user-dropdown" hidden role="menu">
                    <div class="nav-user-summary">
                        <div class="nav-user-summary-avatar admin-user-avatar">${avatarHtml}</div>
                        <div class="nav-user-summary-info">
                            <strong>Super Administrator</strong>
                            <small>Toàn quyền quản trị hệ thống</small>
                        </div>
                    </div>
                    <a href="/admin/audit" data-nav class="nav-dropdown-item">${icon('fileText', 'ico-sm')}<span>Xem nhật ký thao tác</span></a>
                    <button type="button" id="admin-header-export-csv" class="nav-dropdown-item">${icon('download', 'ico-sm')}<span>Xuất báo cáo hệ thống (CSV)</span></button>
                    <div class="nav-dropdown-divider"></div>
                    <button type="button" class="nav-dropdown-item is-danger" data-act="logout">
                        ${icon('logOut', 'ico-sm')}<span>Đăng xuất</span>
                    </button>
                </div>
            </div>
        </div>
    </div>
    <div class="admin-mobile-subnav" id="admin-mobile-nav">
        ${adminNavPill('/admin', 'grid', 'Tổng quan')}
        ${adminNavPill('/admin/insights', 'chart', 'Phân tích')}
        ${adminNavPill('/admin/users', 'user', 'Tài khoản')}
        ${adminNavPill('/admin/reports', 'flag', 'Báo cáo')}
        ${adminNavPill('/admin/audit', 'fileText', 'Nhật ký')}
    </div>`;
}

export function header(overrideUser = null, { forceBell = false } = {}) {
    bindHeaderEvents();
    const u = overrideUser || user;
    const isAdmin = u?.role === 'ADMIN';
    const key = [
        u?.id || '',
        u?.displayName || '',
        u?.username || '',
        u?.avatarDataUrl || '',
        u?.role || '',
        getLocale(),
    ].join('|');
    const host = $('#header');
    if (lastHeaderKey === key && host?.firstElementChild) {
        if (isAdmin) {
            host.querySelectorAll('#admin-nav a[data-nav], #admin-mobile-nav a[data-nav]').forEach(
                (a) => {
                    a.classList.toggle(
                        'is-active',
                        isAdminPathActive(a.getAttribute('href'), location.pathname)
                    );
                }
            );
            const userDrop = $('#header-user-dropdown');
            if (userDrop) userDrop.hidden = true;
            hydrateAdminOpenBadge(forceBell);
            return;
        }
        host.querySelectorAll('.navlinks a[data-nav]').forEach((a) => {
            a.classList.toggle('is-active', a.getAttribute('href') === location.pathname);
        });
        const bellDrop = $('#header-bell-dropdown');
        const userDrop = $('#header-user-dropdown');
        if (bellDrop) bellDrop.hidden = true;
        if (userDrop) userDrop.hidden = true;
        if (user) hydrateBellNotifications(forceBell);
        return;
    }
    lastHeaderKey = key;
    if (isAdmin) {
        host.innerHTML = adminHeaderMarkup(u);
        hydrateAdminOpenBadge(forceBell);
        return;
    }
    host.innerHTML =
        `<div class="shell nav">` +
        `<div class="header-left">` +
        `<a href="/" data-nav class="brand"><span class="logo" aria-hidden="true"><img src="/logo.svg" alt="" class="brand-logo-img"></span>FindBack</a>` +
        `<nav class="navlinks">` +
        `${navPill('/posts', 'compass', t('nav_explore'))}` +
        `${navPill('/map', 'mapPin', t('nav_map'))}` +
        `${u ? navPill('/messenger', 'messageSquare', t('nav_messages')) : ''}` +
        `${u ? navPill('/me/posts', 'fileText', t('nav_my_posts')) : ''}` +
        `${u ? navPill('/profile', 'user', t('menu_profile')) : ''}` +
        `</nav>` +
        `</div>` +
        `<div class="navend">` +
        `${u ? bellDropdownMarkup(u) : ''}` +
        `${
            u
                ? `<a href="/new" data-nav class="cta-orange">${icon('plus', 'ico-sm', '2.2')}<span>${esc(t('nav_post'))}</span></a>` +
                  userDropdownMarkup(u)
                : `${link('/login', t('nav_login'), 'nav-login-link')}<a href="/new?type=LOST" data-nav class="cta-orange">${icon('plus', 'ico-sm', '2.2')}<span>${esc(t('nav_post_lost'))}</span></a>`
        }` +
        `</div></div>`;
    if (user) hydrateBellNotifications(forceBell);
}
