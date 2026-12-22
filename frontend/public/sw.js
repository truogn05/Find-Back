const CACHE = 'findback-shell-v35';
const SHELL = [
    '/',
    '/style.css',
    '/features/v2.css',
    '/manifest.webmanifest',
    '/logo.svg',
    '/app.js',
    '/ai.js',
    '/features/index.js',
    '/features/map.js',
    '/features/messenger.js',
    '/features/panels.js',
    '/features/identity.js',
    '/src/app/bootstrap.js',
    '/src/app/events.js',
    '/src/app/router.js',
    '/src/components/account-locked-modal.js',
    '/src/components/account-shell.js',
    '/src/components/category-fallback.js',
    '/src/components/custom-select.js',
    '/src/components/dialog.js',
    '/src/components/icons.js',
    '/src/components/listing-card.js',
    '/src/components/loading-overlay.js',
    '/src/components/panel-events.js',
    '/src/components/post-card.js',
    '/src/components/review-modal.js',
    '/src/components/toast.js',
    '/src/components/ui.js',
    '/src/features/admin/insights.js',
    '/src/features/admin/navigation.js',
    '/src/features/admin/pages.js',
    '/src/features/admin/views/lock-modal.js',
    '/src/features/admin/views/role-modal.js',
    '/src/features/auth/account.js',
    '/src/features/auth/identity.js',
    '/src/features/auth/login-page.js',
    '/src/features/auth/recovery.js',
    '/src/features/centers/page.js',
    '/src/features/claims/pages.js',
    '/src/features/handover/page.js',
    '/src/features/index.js',
    '/src/features/map/leaflet-runtime.js',
    '/src/features/map/location-picker.js',
    '/src/features/map/map.js',
    '/src/features/map/page.js',
    '/src/features/matching/advanced-search.js',
    '/src/features/matching/advanced-search/actions.js',
    '/src/features/matching/advanced-search/results.js',
    '/src/features/matching/advanced-search/views.js',
    '/src/features/matching/embedder.js',
    '/src/features/matching/pages.js',
    '/src/features/messenger/messenger.js',
    '/src/features/notifications/page.js',
    '/src/features/posts/catalogs.js',
    '/src/features/posts/detail.js',
    '/src/features/posts/form.js',
    '/src/features/posts/list.js',
    '/src/features/settings/page.js',
    '/src/features/users/profile.js',
    '/src/features/users/public-profile.js',
    '/src/features/watches/page.js',
    '/src/layouts/header.js',
    '/src/pages/home.js',
    '/src/services/api.js',
    '/src/stores/view-state.js',
    '/src/styles/base.css',
    '/src/styles/account.css',
    '/src/styles/home.css',
    '/src/styles/workspace.css',
    '/src/features/auth/registration-state.js',
    '/images/findback-journey.svg',
    '/images/findback-community.svg',
    '/src/styles/community.css',
    '/src/utils/dom.js',
    '/src/utils/preferences.js',
    '/src/i18n/index.js',
    '/src/i18n/intl.js',
];
self.addEventListener('install', (event) =>
    event.waitUntil(
        caches
            .open(CACHE)
            .then((c) => c.addAll(SHELL))
            .then(() => self.skipWaiting())
    )
);
self.addEventListener('activate', (event) =>
    event.waitUntil(
        caches
            .keys()
            .then((keys) =>
                Promise.all(
                    keys
                        .filter((k) => k !== CACHE && k.startsWith('findback-shell-'))
                        .map((k) => caches.delete(k))
                )
            )
            .then(() => self.clients.claim())
    )
);
// Never cache authenticated responses or user images.
self.addEventListener('fetch', (event) => {
    const u = new URL(event.request.url);
    if (
        event.request.method !== 'GET' ||
        u.origin !== self.location.origin ||
        u.pathname.startsWith('/api/')
    )
        return;
    if (event.request.mode === 'navigate') {
        event.respondWith(fetch(event.request).catch(() => caches.match('/')));
        return;
    }
    if (SHELL.includes(u.pathname))
        event.respondWith(fetch(event.request).catch(() => caches.match(event.request)));
});
self.addEventListener('push', (event) => {
    let d = {};
    try {
        d = event.data.json();
    } catch {}
    event.waitUntil(
        self.registration.showNotification(d.title || 'FindBack', {
            body: d.body || 'Bạn có thông báo mới.',
            icon: '/logo.svg',
            data: { url: '/notifications' },
        })
    );
});
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(self.clients.openWindow('/notifications'));
});
