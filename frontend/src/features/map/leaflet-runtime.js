let leaflet;

export const PRESETS = [
    { name: 'Thư viện Tạ Quang Bửu', lat: 21.0047, lng: 105.8443 },
    { name: 'Giảng đường C2 / D9', lat: 21.0062, lng: 105.8431 },
    { name: 'Sân vận động Bách Khoa', lat: 21.0031, lng: 105.8468 },
    { name: 'Căn tin / Ký túc xá', lat: 21.0054, lng: 105.8456 },
    { name: 'Cổng Parabol', lat: 21.0073, lng: 105.843 },
];

export const initial = [21.006, 105.843]; // Default viewport only; not the user's location.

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

export function attachTiles(L, map, onFallback) {
    const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    });
    const carto = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
        {
            subdomains: 'abcd',
            maxZoom: 20,
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        }
    );
    const cartoLight = L.tileLayer(
        'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
        {
            subdomains: 'abcd',
            maxZoom: 20,
            attribution:
                '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>',
        }
    );

    const layers = [
        { name: 'OpenStreetMap', layer: osm },
        { name: 'Carto Voyager', layer: carto },
        { name: 'Carto Sáng', layer: cartoLight },
    ];
    let currentIdx = 0;
    let errors = 0;
    let loadedAny = false;

    const watchLayer = (idx) => {
        const { layer } = layers[idx];
        layer.on('tileload', () => {
            loadedAny = true;
            errors = 0;
        });
        layer.on('tileerror', () => {
            if (idx !== currentIdx) return;
            errors += 1;
            if (!loadedAny && errors >= 3 && currentIdx < layers.length - 1) {
                map.removeLayer(layers[currentIdx].layer);
                currentIdx += 1;
                errors = 0;
                layers[currentIdx].layer.addTo(map);
                onFallback?.(layers[currentIdx].name);
            }
        });
    };

    layers.forEach((_, idx) => watchLayer(idx));
    osm.addTo(map);
    L.control
        .layers(
            {
                OpenStreetMap: osm,
                'Carto Voyager': carto,
                'Carto Sáng': cartoLight,
            },
            null,
            { position: 'topright' }
        )
        .addTo(map);
}

export async function searchPlaces(query) {
    const r = await fetch('/api/v1/geo/search?q=' + encodeURIComponent(query));
    const j = await r.json().catch(() => null);
    if (!r.ok) throw Error(j?.error?.message || 'Không tìm kiếm được địa điểm.');
    return j.data || [];
}
