let leaflet;

export const PRESETS = [];

export const initial = [21.006, 105.843]; // Default center: DH Bach Khoa Ha Noi; not the user's location.
export const DEFAULT_ZOOM = 15;
export const MIN_ZOOM = 5;
export const VIETNAM_BOUNDS = [
    [7.5, 101.5],
    [24.0, 118.0],
];

export const escHtml = (x) =>
    String(x ?? '').replace(
        /[&<>"']/g,
        (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]
    );

function loadCss(href) {
    return new Promise((resolve, reject) => {
        for (const el of document.querySelectorAll('link[rel="stylesheet"]')) {
            if (el.getAttribute('href') === href) {
                resolve();
                return;
            }
        }
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        link.onload = () => resolve();
        link.onerror = () => {
            link.remove();
            reject(Error('Không tải được CSS bản đồ.'));
        };
        document.head.append(link);
    });
}

function loadScript(src) {
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = () => resolve();
        s.onerror = () => {
            s.remove();
            reject(Error('Không tải được thư viện bản đồ.'));
        };
        document.head.append(s);
    });
}

export async function library() {
    if (!leaflet)
        leaflet = (async () => {
            if (!window.L) {
                try {
                    await Promise.all([
                        loadCss('/vendor/leaflet/leaflet.css'),
                        loadScript('/vendor/leaflet/leaflet.js'),
                    ]);
                } catch {
                    await Promise.all([
                        loadCss('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'),
                        loadScript('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'),
                    ]);
                }
            }
            if (!window.L) throw Error('Không khởi tạo được thư viện bản đồ.');
            return window.L;
        })().catch((e) => {
            leaflet = null;
            throw e;
        });
    return leaflet;
}

export function attachTiles(L, map) {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
}

export async function searchPlaces(query) {
    const r = await fetch('/api/v1/geo/search?q=' + encodeURIComponent(query));
    const j = await r.json().catch(() => null);
    if (!r.ok) throw Error(j?.error?.message || 'Không tìm kiếm được địa điểm.');
    return j.data || [];
}
