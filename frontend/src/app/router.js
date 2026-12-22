import { get, post, api, user, token, setSession, prefetchApi } from '../services/api.js';
import { $, app } from '../utils/dom.js';
import { empty, esc, btn, link } from '../components/ui.js';
import { toast } from '../components/toast.js';
import { hydrate } from '../components/post-card.js';
import { viewState } from '../stores/view-state.js';
import { header } from '../layouts/header.js';
import { isV2, publicV2, mountV2 } from '../features/index.js';
import { homeShell, mountHome } from '../pages/home.js';
import { exploreShell, mountExplore } from '../features/posts/list.js';
import { mountAdvancedSearch } from '../features/matching/advanced-search.js';
import { catalogs } from '../features/posts/catalogs.js';
import { mountDetail } from '../features/posts/detail.js';
import { mountPublicProfile } from '../features/users/public-profile.js';
import { chat } from '../features/claims/pages.js';
import { notifications } from '../features/notifications/page.js';
import { resolveCoreRoute } from './routes/route-table.js';
import { t } from '../utils/preferences.js';
import { mountAuthPage, mountRegisterCompletePage } from './routes/mount-auth.js';
import { mountPostEditorRoute } from './routes/mount-post-editor.js';

const EXPLORE_SHELL_PATHS = new Set([
    '/posts',
    '/me/posts',
    '/admin/posts',
    '/admin/users',
    '/admin/reports',
    '/admin/audit',
]);

export async function nav(p, replace = false, { skipGuard = false } = {}) {
    if (!skipGuard && typeof viewState.beforeLeave === 'function') {
        const ok = await viewState.beforeLeave(p);
        if (!ok) return;
        viewState.beforeLeave = null;
    }
    history[replace ? 'replaceState' : 'pushState']({}, '', p);
    scrollTo(0, 0);
    render();
}
addEventListener('popstate', render);
document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-nav]');
    if (a && !e.ctrlKey && !e.metaKey && e.button === 0) {
        e.preventDefault();
        nav(a.getAttribute('href'));
    }
});

function prefetchForHref(href) {
    if (!href) return;
    const clean = href.split('#')[0];
    if (clean === '/posts') {
        catalogs().catch(() => {});
        prefetchApi('/posts?limit=24&page=1');
    } else if (clean === '/') {
        catalogs().catch(() => {});
        prefetchApi('/posts?limit=8');
    } else if (clean === '/me/posts' && user) {
        catalogs().catch(() => {});
        prefetchApi('/me/posts?limit=24&page=1');
    } else if (clean === '/profile' && user) {
        prefetchApi('/me/profile');
    } else {
        const m = clean.match(/^\/posts\/([^/?#]+)$/);
        if (m) prefetchApi('/posts/' + m[1]);
    }
}
document.addEventListener(
    'pointerenter',
    (e) => {
        const a = e.target?.closest?.('a[data-nav]');
        if (a) prefetchForHref(a.getAttribute('href'));
    },
    { capture: true }
);
document.addEventListener('focusin', (e) => {
    const a = e.target?.closest?.('a[data-nav]');
    if (a) prefetchForHref(a.getAttribute('href'));
});

function shellForPath(p) {
    if (p === '/') return homeShell();
    if (p === '/posts') return exploreShell('public');
    if (p === '/me/posts' && user) return exploreShell('own');
    if (p === '/admin/posts' && user?.role === 'ADMIN') return exploreShell('admin');
    if (/^\/posts\/[^/]+$/.test(p) && p !== '/posts/new') {
        return '<div class="skel-detail"><div class="fb-skel skel-media"></div><div class="skel-body"><div class="fb-skel skel-line skel-line--lg"></div><div class="fb-skel skel-line"></div><div class="fb-skel skel-line skel-line--short"></div></div></div>';
    }
    if (p === '/profile' || /^\/users\/[^/]+$/.test(p)) {
        const cards = '<div class="skel-card"><div class="fb-skel skel-media"></div><div class="skel-body"><div class="fb-skel skel-line"></div><div class="fb-skel skel-line skel-line--short"></div></div></div>'.repeat(3);
        return `<div class="skel-profile"><div class="fb-skel skel-media"></div><div class="skel-grid">${cards}</div></div>`;
    }
    return `<div class="loading">${esc(t('common.loadingData'))}</div>`;
}

function requireUser(admin = false) {
    if (!user) {
        nav('/login?next=' + encodeURIComponent(location.pathname + location.search), true);
        return false;
    }
    if (admin && user.role !== 'ADMIN') {
        app.innerHTML = empty(t('common.noAdminAccess'));
        return false;
    }
    return true;
}

function handleRedirects() {
    let p = location.pathname;
    const legacyTabs = { '/info': 'info', '/account': 'security', '/watches': 'privacy' };
    if (legacyTabs[p]) {
        history.replaceState({}, '', `/settings?tab=${legacyTabs[p]}`);
        p = '/settings';
    }
    if (p === '/image-search') {
        history.replaceState({}, '', '/posts/search');
        p = '/posts/search';
    }
    if (p === '/settings' && user) {
        const ws = app.querySelector('.account-workspace[data-settings-workspace="1"]');
        if (ws && typeof ws.__switchSettingsTab === 'function') {
            header();
            ws.__switchSettingsTab(new URLSearchParams(location.search).get('tab') || 'info', false);
            return { redirected: true };
        }
    }
    if ((p === '/' || p === '/admin/posts') && user?.role === 'ADMIN') {
        nav('/admin', true);
        return { redirected: true };
    }
    if ((p === '/login' || p === '/register') && user) {
        nav(user.role === 'ADMIN' ? '/admin' : '/', true);
        return { redirected: true };
    }
    return { redirected: false, path: p };
}

function startPollingForRoute(p, e) {
    if (p.startsWith('/claims/')) {
        const x = $('#chat');
        if (x) x.scrollTop = x.scrollHeight;
        viewState.timer = setInterval(async () => {
            if (document.hidden || e !== viewState.epoch || !$('#chat')) return;
            try {
                const cur = $('#chat');
                const h = await chat(cur.dataset.id);
                if (e === viewState.epoch && h !== cur.innerHTML) {
                    cur.innerHTML = h;
                    cur.scrollTop = cur.scrollHeight;
                }
            } catch {}
        }, 6000);
    } else if (p === '/notifications') {
        viewState.timer = setInterval(async () => {
            if (document.hidden || e !== viewState.epoch) return;
            try {
                const h = await notifications();
                if (e === viewState.epoch) app.innerHTML = h;
            } catch {}
        }, 10000);
    }
}

function mountResolvedView(p, e, resolved) {
    if (p === '/') viewState.cleanup = mountHome(app, { nav });
    else if (p === '/posts') viewState.cleanup = mountExplore(app);
    else if (p === '/posts/search') viewState.cleanup = mountAdvancedSearch(app, { nav });
    else if (resolved.detailPid) viewState.cleanup = mountDetail(app, resolved.detailPid);
    else if (resolved.profileUid) viewState.cleanup = mountPublicProfile(app, resolved.profileUid);
    if (p === '/login' || p === '/register') return mountAuthPage(p, e, setSession, nav);
    if (p === '/register/complete') return mountRegisterCompletePage(e);
    if (p === '/new' || p.endsWith('/edit')) return mountPostEditorRoute(app, p, e, user, nav);
    startPollingForRoute(p, e);
}

export async function render() {
    const redir = handleRedirects();
    if (redir.redirected) return;
    const p = redir.path;
    const e = ++viewState.epoch;
    viewState.controller?.abort();
    const controller = new AbortController();
    viewState.controller = controller;
    viewState.beforeLeave = null;
    viewState.cleanup?.();
    viewState.cleanup = null;
    clearInterval(viewState.timer);
    viewState.urls.forEach(URL.revokeObjectURL);
    viewState.urls = [];
    header();
    document.body.classList.toggle('is-map-page', p === '/map');
    document.body.classList.toggle('is-explore-page', EXPLORE_SHELL_PATHS.has(p));
    app.classList.toggle('is-home', p === '/');
    app.classList.toggle('is-messenger', p === '/messenger' || p.startsWith('/messenger/'));
    app.innerHTML = shellForPath(p);
    try {
        if (isV2(p)) {
            if (!publicV2(p) && !requireUser(p.startsWith('/admin'))) return;
            const root = document.createElement('section');
            app.replaceChildren(root);
            const cleanup = await mountV2(
                root,
                { get, post, api, esc, user, toast, nav, token: () => token },
                p
            );
            if (e !== viewState.epoch) return cleanup?.();
            viewState.cleanup = typeof cleanup === 'function' ? cleanup : null;
            return;
        }
        const resolved = await resolveCoreRoute(p, { signal: controller.signal, user, requireUser, nav });
        if (resolved.handled || e !== viewState.epoch) return;
        app.innerHTML = resolved.html || empty(t('common.notFoundPage'));
        hydrate({ signal: controller.signal }).catch(() => {});
        await mountResolvedView(p, e, resolved);
    } catch (err) {
        if (err?.name === 'AbortError' || e !== viewState.epoch) return;
        app.innerHTML = `<div class="notice error">${esc(err.message)}</div>${btn(t('common.retry'), 'reload')} ${link('/', t('common.home'), 'secondary')}`;
    }
}
