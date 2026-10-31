const CACHE = 'findback-shell-v2';
const SHELL = [
    '/',
    '/style.css',
    '/features/v2.css',
    '/manifest.webmanifest',
    '/icon.svg',
    '/app.js',
    '/ai.js',
    '/features/index.js',
    '/features/map.js',
    '/features/messenger.js',
    '/features/panels.js',
    '/features/identity.js',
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
            icon: '/icon.svg',
            data: { url: '/notifications' },
        })
    );
});
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(self.clients.openWindow('/notifications'));
});
