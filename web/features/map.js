let leaflet;

const PRESETS = [
    { name: 'Thư viện Tạ Quang Bửu', lat: 21.0047, lng: 105.8443 },
    { name: 'Giảng đường C2 / D9', lat: 21.0062, lng: 105.8431 },
    { name: 'Sân vận động Bách Khoa', lat: 21.0031, lng: 105.8468 },
    { name: 'Căn tin / Ký túc xá', lat: 21.0054, lng: 105.8456 },
    { name: 'Cổng Parabol', lat: 21.0073, lng: 105.843 },
];

const initial = [21.006, 105.843]; // Default viewport only; not the user's location.

const escHtml = (x) =>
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

async function library() {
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

function attachTiles(L, map, onFallback) {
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

async function searchPlaces(query) {
    const r = await fetch('/api/v1/geo/search?q=' + encodeURIComponent(query));
    const j = await r.json().catch(() => null);
    if (!r.ok) throw Error(j?.error?.message || 'Không tìm kiếm được địa điểm.');
    return j.data || [];
}

export function locationFields(p) {
    const x = p?.location;
    const latVal = x?.lat != null ? Number(x.lat) : '';
    const lngVal = x?.lng != null ? Number(x.lng) : '';
    const prec = Number(x?.precision_m || 150);
    return `<fieldset class="full v2-location">
        <legend>Vị trí trên bản đồ (không bắt buộc)</legend>
        <p>Chỉ lưu vị trí gần đúng; không đánh dấu nơi ở hoặc nơi cất đồ riêng tư.</p>
        <div class="v2-map-tools">
            <div class="v2-geo-search">
                <input type="text" data-geo-query placeholder="Tìm địa điểm (vd: Thư viện Tạ Quang Bửu, Bách Khoa…)" maxlength="120">
                <button type="button" class="secondary" data-geo-btn>Tìm địa điểm</button>
            </div>
            <div class="v2-chips">
                ${PRESETS.map((c) => `<button type="button" class="v2-chip" data-preset="${c.lat},${c.lng}">${escHtml(c.name)}</button>`).join('')}
            </div>
            <div class="v2-geo-results" data-geo-results hidden></div>
        </div>
        <div class="v2-map" data-picker></div>
        <p class="v2-map-status v2-muted" data-map-status>Bấm lên bản đồ hoặc chọn khu vực để gắn vị trí.</p>
        <div class="v2-row">
            <label>Vĩ độ<input name="lat" type="number" step="any" min="-90" max="90" value="${latVal}"></label>
            <label>Kinh độ<input name="lng" type="number" step="any" min="-180" max="180" value="${lngVal}"></label>
            <label>Độ làm tròn (m)<select name="precision">${[100, 150, 300, 500, 1000].map((n) => `<option value="${n}" ${n === prec ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
        </div>
        <button type="button" class="secondary" data-locate>Vị trí thiết bị</button>
        <button type="button" class="secondary" data-clear-location>Xóa vị trí</button>
    </fieldset>`;
}

export function readLocation(b) {
    if (!b.lat && !b.lng) return null;
    return {
        lat: b.lat === '' ? null : Number(b.lat),
        lng: b.lng === '' ? null : Number(b.lng),
        precision: Number(b.precision || 150),
    };
}

export async function mountPicker(root) {
    const el = root.querySelector('[data-picker]');
    if (!el) return () => {};
    const lat = root.querySelector('[name=lat]');
    const lng = root.querySelector('[name=lng]');
    const precisionEl = root.querySelector('[name=precision]');
    const statusEl = root.querySelector('[data-map-status]');
    const geoInput = root.querySelector('[data-geo-query]');
    const geoBtn = root.querySelector('[data-geo-btn]');
    const geoResults = root.querySelector('[data-geo-results]');

    let map,
        marker,
        circle,
        disposed = false,
        resizeTimer;

    const setStatus = (msg) => {
        if (statusEl) statusEl.textContent = msg;
    };

    const drawMarker = (a, b) => {
        if (!map || !window.L) return;
        const r = Math.min(5000, Math.max(100, Number(precisionEl?.value || 150)));
        if (!marker) {
            marker = window.L.circleMarker([a, b], {
                radius: 8,
                color: '#14564f',
                fillColor: '#19745e',
                fillOpacity: 0.9,
            }).addTo(map);
        } else {
            marker.setLatLng([a, b]);
        }
        if (!circle) {
            circle = window.L.circle([a, b], {
                radius: r,
                color: '#14564f',
                fillColor: '#14564f',
                fillOpacity: 0.1,
                weight: 1.5,
                dashArray: '6 4',
            }).addTo(map);
        } else {
            circle.setLatLng([a, b]);
            circle.setRadius(r);
        }
    };

    const update = (a, b, pan = false) => {
        if (!Number.isFinite(a) || !Number.isFinite(b)) return;
        lat.value = a.toFixed(6);
        lng.value = b.toFixed(6);
        drawMarker(a, b);
        if (pan && map) map.setView([a, b], Math.max(map.getZoom(), 16));
        setStatus(
            `Đã chọn tọa độ ${a.toFixed(5)}, ${b.toFixed(5)} (làm tròn ${precisionEl?.value || 150} m khi lưu).`
        );
    };

    const syncFromInputs = () => {
        const a = Number(lat.value);
        const b = Number(lng.value);
        if (lat.value !== '' && lng.value !== '' && Number.isFinite(a) && Number.isFinite(b)) {
            drawMarker(a, b);
        }
    };

    lat.addEventListener('change', syncFromInputs);
    lng.addEventListener('change', syncFromInputs);
    precisionEl?.addEventListener('change', syncFromInputs);

    root.querySelector('[data-clear-location]').onclick = () => {
        lat.value = lng.value = '';
        if (marker) {
            marker.remove();
            marker = null;
        }
        if (circle) {
            circle.remove();
            circle = null;
        }
        setStatus('Đã xóa vị trí khỏi tin đăng.');
    };

    root.querySelector('[data-locate]').onclick = () => {
        if (!navigator.geolocation) {
            setStatus('Trình duyệt không hỗ trợ định vị. Hãy chọn trực tiếp trên bản đồ.');
            return;
        }
        setStatus('Đang lấy vị trí thiết bị…');
        navigator.geolocation.getCurrentPosition(
            (p) => update(p.coords.latitude, p.coords.longitude, true),
            () =>
                setStatus(
                    'Không lấy được vị trí thiết bị. Hãy chọn khu vực hoặc bấm trực tiếp lên bản đồ.'
                )
        );
    };

    for (const chip of root.querySelectorAll('[data-preset]')) {
        chip.onclick = () => {
            const [a, b] = chip.dataset.preset.split(',').map(Number);
            update(a, b, true);
        };
    }

    const runGeoSearch = async () => {
        const q = (geoInput?.value || '').trim();
        if (q.length < 2) {
            setStatus('Nhập ít nhất 2 ký tự để tìm địa điểm.');
            return;
        }
        setStatus('Đang tìm kiếm địa điểm…');
        try {
            const list = await searchPlaces(q);
            if (disposed) return;
            if (!list.length) {
                geoResults.hidden = true;
                setStatus('Không tìm thấy địa điểm phù hợp. Hãy bấm trực tiếp lên bản đồ.');
                return;
            }
            geoResults.innerHTML = list
                .map(
                    (item) =>
                        `<button type="button" class="v2-geo-item" data-pick="${item.lat},${item.lng}">${escHtml(item.name)}</button>`
                )
                .join('');
            geoResults.hidden = false;
            setStatus(`Tìm thấy ${list.length} kết quả.`);
        } catch (err) {
            setStatus(err.message);
        }
    };

    if (geoBtn) geoBtn.onclick = runGeoSearch;
    if (geoInput) {
        geoInput.onkeydown = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                runGeoSearch();
            }
        };
    }
    if (geoResults) {
        geoResults.onclick = (e) => {
            const btn = e.target.closest('[data-pick]');
            if (!btn) return;
            const [a, b] = btn.dataset.pick.split(',').map(Number);
            update(a, b, true);
            geoResults.hidden = true;
        };
    }

    try {
        const L = await library();
        if (disposed || !el.isConnected) return () => {};
        const startPos = lat.value && lng.value ? [+lat.value, +lng.value] : initial;
        map = L.map(el).setView(startPos, 15);
        attachTiles(L, map, (layerName) => {
            setStatus(`Nguồn bản đồ mặc định chậm, đã tự chuyển sang ${layerName}.`);
        });
        if (lat.value && lng.value) drawMarker(+lat.value, +lng.value);
        map.on('click', (e) => update(e.latlng.lat, e.latlng.lng));
        requestAnimationFrame(() => !disposed && map?.invalidateSize());
        resizeTimer = setTimeout(() => !disposed && map?.invalidateSize(), 250);
    } catch (e) {
        el.textContent = e.message + ' Bạn vẫn có thể nhập tọa độ hoặc chọn khu vực.';
        setStatus(e.message);
    }

    return () => {
        disposed = true;
        clearTimeout(resizeTimer);
        map?.remove();
    };
}

export async function mapPage(root, ctx) {
    const { get, esc } = ctx;
    const cats = await get('/categories');
    const urlParams = new URLSearchParams(location.search);
    const focusPostId = urlParams.get('postId');

    root.innerHTML = `
        <h1>Bản đồ đồ thất lạc</h1>
        <p>Khám phá vị trí gần đúng do cộng đồng chia sẻ.</p>
        <div class="panel v2-map-tools">
            <div class="v2-geo-search">
                <input id="map-place-search" type="text" placeholder="Tìm khu vực, tên đường hoặc tòa nhà…" maxlength="120">
                <button type="button" id="map-place-btn" class="secondary">Tìm địa điểm</button>
                <button type="button" id="map-my-loc" class="secondary">Vị trí của tôi</button>
            </div>
            <div class="v2-chips">
                ${PRESETS.map((c) => `<button type="button" class="v2-chip" data-jump="${c.lat},${c.lng}">${esc(c.name)}</button>`).join('')}
            </div>
            <div class="v2-geo-results" id="map-geo-results" hidden></div>
            <p class="v2-map-status v2-muted" id="map-status">Đang tải bản đồ…</p>
        </div>
        <form id="map-filter" class="panel v2-row">
            <label>Loại tin<select name="type"><option value="">Tất cả</option><option value="LOST">Mất đồ</option><option value="FOUND">Nhặt được</option></select></label>
            <label>Danh mục<select name="categoryId"><option value="">Tất cả</option>${cats.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>
            <label>Từ ngày<input name="from" type="date"></label>
            <label>Đến ngày<input name="to" type="date"></label>
            <label>Bán kính (m)<input name="radius" type="number" min="50" max="50000" value="1000"></label>
            <button class="primary">Lọc</button>
            <button type="button" id="map-center" class="secondary">Lọc quanh tâm bản đồ</button>
            <button type="button" id="map-all" class="secondary">Bỏ bán kính</button>
            <label><input type="checkbox" id="map-heat"> Mật độ theo vùng</label>
        </form>
        <div class="v2-map-layout">
            <div class="v2-map large" id="map-main"></div>
            <aside class="panel" id="map-results"></aside>
        </div>
        <p class="v2-muted">Đỏ: mất đồ · Xanh: nhặt được. Dữ liệu không biểu thị vị trí chính xác.</p>
    `;

    let map,
        layer,
        searchCircle = null,
        center = null,
        cachedRows = [],
        disposed = false,
        resizeTimer;
    const markersByPostId = new Map();

    const setStatus = (msg) => {
        const el = root.querySelector('#map-status');
        if (el) el.textContent = msg;
    };

    const makePopupNode = (p) => {
        const wrap = document.createElement('div');
        wrap.className = 'v2-map-popup';
        const kind = p.type === 'LOST' ? 'Mất đồ' : 'Nhặt được';
        const dt = p.event_at
            ? new Date(p.event_at).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
            : '';
        wrap.innerHTML = `${p.thumb_url ? `<img src="${esc(p.thumb_url)}" alt="${esc(p.title)}" class="v2-popup-thumb">` : ''}
            <div class="v2-popup-meta">
                <span class="badge ${p.type === 'LOST' ? 'lost' : 'found'}">${kind}</span>
                <a href="/posts/${esc(p.id)}" data-nav><strong>${esc(p.title)}</strong></a>
                <small>${esc(p.area_name || '')}${p.category_name ? ' · ' + esc(p.category_name) : ''}${dt ? ' · ' + esc(dt) : ''}</small>
            </div>`;
        return wrap;
    };

    const renderMarkers = () => {
        if (disposed || !map || !layer || !window.L) return;
        const L = window.L;
        layer.clearLayers();
        markersByPostId.clear();

        if (searchCircle) {
            searchCircle.remove();
            searchCircle = null;
        }
        if (center) {
            const radius = Math.min(
                50000,
                Math.max(50, Number(root.querySelector('[name=radius]').value || 1000))
            );
            searchCircle = L.circle([center.lat, center.lng], {
                radius,
                color: '#14564f',
                fillColor: '#14564f',
                fillOpacity: 0.08,
                weight: 1.5,
                dashArray: '6 4',
            }).addTo(layer);
        }

        const heat = root.querySelector('#map-heat').checked;
        const buckets = new Map();
        const groups = new Map();

        for (const p of cachedRows) {
            if (heat) {
                const key = [Math.round(p.lat * 500) / 500, Math.round(p.lng * 500) / 500].join(
                    ','
                );
                buckets.set(key, (buckets.get(key) || 0) + 1);
                continue;
            }
            const point = map.project([p.lat, p.lng], map.getZoom());
            const key = `${Math.floor(point.x / 48)},${Math.floor(point.y / 48)}`;
            if (!groups.has(key)) groups.set(key, []);
            groups.get(key).push(p);
        }

        if (!heat) {
            for (const group of groups.values()) {
                if (group.length > 1) {
                    const pos = [
                        group.reduce((sum, x) => sum + x.lat, 0) / group.length,
                        group.reduce((sum, x) => sum + x.lng, 0) / group.length,
                    ];
                    const box = document.createElement('div');
                    box.className = 'v2-map-cluster-list';
                    for (const item of group) {
                        const row = document.createElement('div');
                        const tag = item.type === 'LOST' ? 'Mất' : 'Nhặt';
                        row.innerHTML = `<span class="badge ${item.type === 'LOST' ? 'lost' : 'found'}">${tag}</span> <a href="/posts/${esc(item.id)}" data-nav>${esc(item.title)}</a>`;
                        box.append(row);
                    }
                    const clusterMarker = L.circleMarker(pos, {
                        radius: Math.min(22, 10 + Math.sqrt(group.length) * 2),
                        color: '#175b55',
                        fillOpacity: 0.75,
                    })
                        .bindTooltip(String(group.length), {
                            permanent: true,
                            direction: 'center',
                        })
                        .bindPopup(box)
                        .addTo(layer);
                    for (const item of group) markersByPostId.set(item.id, clusterMarker);
                    continue;
                }
                const p = group[0];
                const m = L.circleMarker([p.lat, p.lng], {
                    radius: 8,
                    color: p.type === 'LOST' ? '#b84c45' : '#19745e',
                    fillOpacity: 0.85,
                })
                    .bindPopup(makePopupNode(p))
                    .addTo(layer);
                markersByPostId.set(p.id, m);
            }
        } else {
            for (const [key, n] of buckets) {
                L.circleMarker(key.split(',').map(Number), {
                    radius: Math.min(45, 8 + 5 * Math.sqrt(n)),
                    color: '#ca6b25',
                    fillOpacity: 0.35,
                })
                    .bindTooltip(`${n} tin`)
                    .addTo(layer);
            }
        }
    };

    const renderSidebar = () => {
        const aside = root.querySelector('#map-results');
        if (!aside) return;
        aside.innerHTML = `<h2>${cachedRows.length} tin</h2>${
            cachedRows
                .map(
                    (p) =>
                        `<div class="listrow v2-map-row">
                            <a data-nav href="/posts/${esc(p.id)}">
                                <strong>${esc(p.title)}</strong>
                                <p>${p.type === 'LOST' ? 'Mất đồ' : 'Nhặt được'}${p.area_name ? ' · ' + esc(p.area_name) : ''}${p.distance_m != null ? ' · ' + p.distance_m + ' m' : ''}</p>
                            </a>
                            <button type="button" class="secondary" data-focus-post="${esc(p.id)}">Định vị</button>
                        </div>`
                )
                .join('') || '<p>Chưa có tin gắn tọa độ phù hợp bộ lọc.</p>'
        }`;
    };

    const fetchPosts = async () => {
        const q = new URLSearchParams(new FormData(root.querySelector('#map-filter')));
        if (center) {
            q.set('lat', center.lat);
            q.set('lng', center.lng);
        }
        const rows = await get('/map/posts?' + q);
        if (disposed) return;
        cachedRows = rows;
        renderMarkers();
        renderSidebar();
        setStatus(
            center
                ? `Đang lọc ${rows.length} tin trong bán kính ${root.querySelector('[name=radius]').value || 1000} m.`
                : `Hiển thị ${rows.length} tin có vị trí.`
        );
    };

    const runFetch = () => fetchPosts().catch((e) => ctx.toast(e.message));

    try {
        const L = await library();
        if (disposed || !root.querySelector('#map-main')) return () => {};
        map = L.map(root.querySelector('#map-main')).setView(initial, 15);
        attachTiles(L, map, (layerName) => {
            setStatus(`Nguồn bản đồ mặc định không phản hồi, đã chuyển sang ${layerName}.`);
        });
        layer = L.layerGroup().addTo(map);
        requestAnimationFrame(() => !disposed && map?.invalidateSize());
        resizeTimer = setTimeout(() => !disposed && map?.invalidateSize(), 250);

        root.querySelector('#map-filter').onsubmit = (e) => {
            e.preventDefault();
            runFetch();
        };
        root.querySelector('#map-center').onclick = () => {
            center = map.getCenter();
            runFetch();
        };
        root.querySelector('#map-all').onclick = () => {
            center = null;
            runFetch();
        };
        root.querySelector('#map-heat').onchange = () => renderMarkers();
        map.on('zoomend', renderMarkers);

        root.querySelector('#map-my-loc').onclick = () => {
            if (!navigator.geolocation) {
                setStatus('Trình duyệt không hỗ trợ định vị.');
                return;
            }
            setStatus('Đang xác định vị trí của bạn…');
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    if (disposed) return;
                    center = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                    map.setView([center.lat, center.lng], 16);
                    runFetch();
                },
                () =>
                    setStatus(
                        'Không lấy được vị trí thiết bị. Hãy kiểm tra quyền vị trí trên trình duyệt.'
                    )
            );
        };

        for (const chip of root.querySelectorAll('[data-jump]')) {
            chip.onclick = () => {
                const [a, b] = chip.dataset.jump.split(',').map(Number);
                map.setView([a, b], 16);
                setStatus(
                    `Đã chuyển tâm bản đồ tới ${chip.textContent}. Bấm "Lọc quanh tâm bản đồ" để lọc theo bán kính.`
                );
            };
        }

        const placeInput = root.querySelector('#map-place-search');
        const placeResults = root.querySelector('#map-geo-results');
        const runPlaceSearch = async () => {
            const q = placeInput.value.trim();
            if (q.length < 2) {
                setStatus('Nhập ít nhất 2 ký tự để tìm địa điểm.');
                return;
            }
            setStatus('Đang tìm kiếm địa điểm…');
            try {
                const list = await searchPlaces(q);
                if (disposed) return;
                if (!list.length) {
                    placeResults.hidden = true;
                    setStatus('Không tìm thấy địa điểm phù hợp.');
                    return;
                }
                placeResults.innerHTML = list
                    .map(
                        (item) =>
                            `<button type="button" class="v2-geo-item" data-jump-result="${item.lat},${item.lng}">${esc(item.name)}</button>`
                    )
                    .join('');
                placeResults.hidden = false;
                setStatus(`Tìm thấy ${list.length} địa điểm.`);
            } catch (err) {
                setStatus(err.message);
            }
        };
        root.querySelector('#map-place-btn').onclick = runPlaceSearch;
        placeInput.onkeydown = (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                runPlaceSearch();
            }
        };
        placeResults.onclick = (e) => {
            const btn = e.target.closest('[data-jump-result]');
            if (!btn) return;
            const [a, b] = btn.dataset.jumpResult.split(',').map(Number);
            map.setView([a, b], 16);
            placeResults.hidden = true;
            setStatus('Đã di chuyển bản đồ tới địa điểm đã chọn.');
        };

        root.querySelector('#map-results').onclick = (e) => {
            const btn = e.target.closest('[data-focus-post]');
            if (!btn) return;
            const target = cachedRows.find((r) => r.id === btn.dataset.focusPost);
            if (!target) return;
            map.setView([target.lat, target.lng], 17);
            renderMarkers();
            markersByPostId.get(target.id)?.openPopup();
        };

        await fetchPosts();
        if (!disposed && focusPostId) {
            const target = cachedRows.find((r) => r.id === focusPostId);
            if (target) {
                map.setView([target.lat, target.lng], 17);
                renderMarkers();
                markersByPostId.get(target.id)?.openPopup();
            }
        }
    } catch (e) {
        const x = root.querySelector('#map-main');
        if (x) x.textContent = e.message;
        setStatus(e.message);
    }

    return () => {
        disposed = true;
        clearTimeout(resizeTimer);
        map?.remove();
    };
}
