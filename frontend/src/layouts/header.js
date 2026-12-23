import { user, get, post } from '../services/api.js';
import { $ } from '../utils/dom.js';
import { esc } from '../components/ui.js';
import { toast } from '../components/toast.js';
import { formatDateTime, getLocale, t } from '../utils/preferences.js';
import {
    isAdminPathActive,
    renderAdminHeaderMarkup,
    renderPublicHeaderMarkup,
} from './header/markup.js';

let listenersBound = false;
let lastHeaderKey = null;
let lastBellFetchAt = 0;
let lastAdminBadgeAt = 0;

function notifLabel(type) {
    const key = `notifType.${type}`;
    const label = t(key);
    return label === key ? type : label;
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
        if (badge) { badge.textContent = String(openCount); badge.hidden = openCount <= 0; }
        if (dot) dot.hidden = openCount <= 0;
    } catch {}
}

async function hydrateBellNotifications(force = false) {
    if (!user || (!force && Date.now() - lastBellFetchAt < 60000)) return;
    lastBellFetchAt = Date.now();
    try {
        const res = await get('/notifications?limit=4');
        const listEl = $('#header-bell-list');
        const dotEl = $('#header-bell-dot');
        if (!listEl || !Array.isArray(res)) return;
        if (!res.length) {
            if (dotEl) dotEl.hidden = true;
            return (listEl.innerHTML = `<div class="nav-bell-empty">${esc(t('header.emptyNotifications'))}</div>`);
        }
        if (dotEl) dotEl.hidden = !res.some((n) => !n.read_at);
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
                const dotCls = n.read_at ? ' is-read' : '';
                return `<a href="${esc(href)}" data-nav class="nav-bell-item"><span class="nav-bell-item-dot${dotCls}"></span><div><p>${esc(notifLabel(n.type))}</p><small>${esc(formatDateTime(n.created_at))}</small></div></a>`;
            })
            .join('');
    } catch {}
}

function bindHeaderEvents() {
    if (listenersBound) return;
    listenersBound = true;
    document.addEventListener('click', async (ev) => {
        const bellDrop = $('#header-bell-dropdown');
        const userDrop = $('#header-user-dropdown');
        if (ev.target.closest('#admin-header-export-csv')) {
            ev.preventDefault();
            if (userDrop) userDrop.hidden = true;
            try {
                const [data, { exportAnalyticsCsv }] = await Promise.all([
                    get('/admin/insights?range=7d'),
                    import('../features/admin/charts.js'),
                ]);
                exportAnalyticsCsv(data);
                toast(t('header.adminExportSuccess'));
            } catch (err) {
                toast(err.message || t('header.adminExportError'));
            }
            return;
        }
        if (ev.target.closest('#header-bell-btn')) {
            ev.stopPropagation();
            if (userDrop) userDrop.hidden = true;
            if (bellDrop) bellDrop.hidden = !bellDrop.hidden;
            return;
        }
        if (ev.target.closest('#header-user-btn')) {
            ev.stopPropagation();
            if (bellDrop) bellDrop.hidden = true;
            if (userDrop) userDrop.hidden = !userDrop.hidden;
            return;
        }
        if (ev.target.closest('#header-read-all')) {
            ev.preventDefault();
            try {
                await post('/notifications/read-all');
                toast(t('header.markAllReadToast'));
                if (bellDrop) bellDrop.hidden = true;
                header(null, { forceBell: true });
            } catch (err) {
                toast(err.message);
            }
            return;
        }
        if (ev.target.closest('#header-bell-dropdown a, #header-user-dropdown a')) {
            if (bellDrop) bellDrop.hidden = true;
            if (userDrop) userDrop.hidden = true;
            return;
        }
        if (!ev.target.closest('#header-bell-wrap') && bellDrop) bellDrop.hidden = true;
        if (!ev.target.closest('#header-user-wrap') && userDrop) userDrop.hidden = true;
    });
    document.addEventListener('keydown', (ev) => {
        if (ev.key !== 'Escape') return;
        const bellDrop = $('#header-bell-dropdown');
        const userDrop = $('#header-user-dropdown');
        if (bellDrop) bellDrop.hidden = true;
        if (userDrop) userDrop.hidden = true;
    });
}

export function header(overrideUser = null, { forceBell = false } = {}) {
    bindHeaderEvents();
    const u = overrideUser || user;
    const isAdmin = u?.role === 'ADMIN';
    const loc = getLocale();
    const key = [u?.id || '', u?.displayName || '', u?.username || '', u?.avatarDataUrl || '', u?.role || '', loc].join('|');
    const host = $('#header');
    if (lastHeaderKey === key && host?.firstElementChild) {
        if (isAdmin) {
            host.querySelectorAll('#admin-nav a[data-nav], #admin-mobile-nav a[data-nav]').forEach((a) =>
                a.classList.toggle('is-active', isAdminPathActive(a.getAttribute('href'), location.pathname))
            );
            const ud = $('#header-user-dropdown');
            if (ud) ud.hidden = true;
            return hydrateAdminOpenBadge(forceBell);
        }
        host.querySelectorAll('.navlinks a[data-nav], #public-mobile-nav a[data-nav]').forEach((a) => {
            const href = a.getAttribute('href');
            const isExploreGroup =
                href === '/posts' &&
                (location.pathname === '/posts' || location.pathname === '/posts/search');
            a.classList.toggle('is-active', href === location.pathname || isExploreGroup);
        });
        const bd = $('#header-bell-dropdown');
        const ud = $('#header-user-dropdown');
        if (bd) bd.hidden = true;
        if (ud) ud.hidden = true;
        if (user) hydrateBellNotifications(forceBell);
        return;
    }
    lastHeaderKey = key;
    if (isAdmin) {
        host.innerHTML = renderAdminHeaderMarkup(u);
        return hydrateAdminOpenBadge(forceBell);
    }
    host.innerHTML = renderPublicHeaderMarkup(u);
    if (user) hydrateBellNotifications(forceBell);
}
