import { initial, DEFAULT_ZOOM, library, attachTiles } from './leaflet-runtime.js';
import { icon } from '../../components/icons.js';
import { shortProvince } from '../../components/listing-card.js';

const MY_LOCATION_RADIUS_M = 5000;

export async function mapPage(root, ctx) {
    const { get, esc } = ctx;
    const [cats, areas] = await Promise.all([get('/categories'), get('/areas')]);
    const urlParams = new URLSearchParams(location.search);
    const focusPostId = urlParams.get('postId');

    root.innerHTML = `
        <div class="explore-head">
            <div>
                <h1>Bản đồ đồ thất lạc</h1>
                <p>Khám phá vị trí gần đúng do cộng đồng chia sẻ.</p>
            </div>
        </div>
        <div class="explore-layout">
            <aside class="explore-sidebar">
                <form id="map-filter" class="explore-filter-form">
                    <div class="explore-sidebar-head">
                        <h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>Bộ lọc bản đồ</span></h2>
                        <button type="button" id="map-reset" class="explore-reset-btn">Xóa lọc</button>
                    </div>
                    <div class="explore-filter-group explore-filter-group--first">
                        <span class="explore-filter-label">Từ khóa</span>
                        <div class="explore-search-input-wrap">
                            ${icon('search', 'ico-sm')}
                            <input name="q" type="text" maxlength="120" placeholder="Tên đồ vật, khu vực...">
                        </div>
                    </div>
                    <div class="explore-filter-group">
                        <div class="explore-label-row">
                            <span class="explore-filter-label">Tỉnh / Thành phố</span>
                            <button type="button" id="map-my-loc" class="explore-inline-action">Sử dụng vị trí của tôi</button>
                        </div>
                        <select name="areaId" id="map-area" aria-label="Tỉnh / Thành phố">
                            <option value="">Toàn quốc</option>
                            ${areas.map((a) => `<option value="${esc(a.id)}">${esc(shortProvince(a.name))}</option>`).join('')}
                        </select>
                        <span class="explore-filter-label">Phường / Xã</span>
                        <select name="ward" id="map-ward" aria-label="Phường / Xã" disabled>
                            <option value="">Tất cả Phường / Xã</option>
                        </select>
                    </div>
                    <div class="explore-filter-group">
                        <span class="explore-filter-label">Loại tin</span>
                        <select name="type" aria-label="Loại tin">
                            <option value="">Tất cả</option>
                            <option value="LOST">Mất đồ</option>
                            <option value="FOUND">Nhặt được</option>
                        </select>
                    </div>
                    <div class="explore-filter-group">
                        <span class="explore-filter-label">Danh mục</span>
                        <select name="categoryId" aria-label="Danh mục">
                            <option value="">Tất cả</option>
                            ${cats.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}
                        </select>
                    </div>
                    <div class="explore-filter-group">
                        <span class="explore-filter-label">Khoảng thời gian</span>
                        <div class="explore-date-stack">
                            <label>Từ ngày<input name="from" type="date"></label>
                            <label>Đến ngày<input name="to" type="date"></label>
                        </div>
                    </div>
                    <div class="explore-filter-group">
                        <label class="explore-option-item">
                            <input type="checkbox" id="map-heat">
                            <span>Mật độ theo vùng</span>
                        </label>
                    </div>
                    <button class="primary explore-apply-btn">Lọc bản đồ</button>
                </form>
            </aside>
            <div class="explore-main map-main-col">
                <div class="v2-map large" id="map-main"></div>
                <div class="map-meta-bar">
                    <p class="v2-map-status v2-muted" id="map-status">Đang tải bản đồ…</p>
                    <p class="v2-muted map-legend-note">Đỏ: mất đồ · Xanh: nhặt được · Vị trí hiển thị là vị trí gần đúng.</p>
                </div>
                <section class="panel map-results-panel" id="map-results"></section>
            </div>
        </div>
    `;

    let map,
        layer,
        searchCircle = null,
        center = null,
        cachedRows = [],
        disposed = false,
        resizeTimer;
    const markersByPostId = new Map();

    const filterForm = root.querySelector('#map-filter');
    const areaSelect = root.querySelector('#map-area');
    const wardSelect = root.querySelector('#map-ward');

    const setStatus = (msg) => {
        const el = root.querySelector('#map-status');
        if (el) el.textContent = msg;
    };

    const resetWardSelect = () => {
        wardSelect.innerHTML = '<option value="">Tất cả Phường / Xã</option>';
        wardSelect.value = '';
        wardSelect.disabled = true;
    };

    const makePopupNode = (p) => {
        const wrap = document.createElement('div');
        wrap.className = 'v2-map-popup';
        const kind = p.type === 'LOST' ? 'Mất đồ' : 'Nhặt được';
        const dt = p.event_at
            ? new Date(p.event_at).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })
            : '';
        const areaText = [p.ward, p.area_name].filter(Boolean).join(', ');
        wrap.innerHTML = `${p.thumb_url ? `<img src="${esc(p.thumb_url)}" alt="${esc(p.title)}" class="v2-popup-thumb">` : ''}
            <div class="v2-popup-meta">
                <span class="badge ${p.type === 'LOST' ? 'lost' : 'found'}">${kind}</span>
                <a href="/posts/${esc(p.id)}" data-nav><strong>${esc(p.title)}</strong></a>
                <small>${esc(areaText)}${p.category_name ? ' · ' + esc(p.category_name) : ''}${dt ? ' · ' + esc(dt) : ''}</small>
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
            searchCircle = L.circle([center.lat, center.lng], {
                radius: MY_LOCATION_RADIUS_M,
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
        aside.innerHTML = `<div class="map-results-head"><h2>${cachedRows.length} tin có vị trí</h2></div>${
            cachedRows.length
                ? `<div class="map-results-grid">${cachedRows
                      .map((p) => {
                          const locLabel = [p.ward, p.area_name].filter(Boolean).join(', ');
                          return `<div class="listrow v2-map-row">
                            <a data-nav href="/posts/${esc(p.id)}">
                                <strong>${esc(p.title)}</strong>
                                <p>${p.type === 'LOST' ? 'Mất đồ' : 'Nhặt được'}${locLabel ? ' · ' + esc(locLabel) : ''}${p.distance_m != null ? ' · ' + p.distance_m + ' m' : ''}</p>
                            </a>
                            <button type="button" class="secondary" data-focus-post="${esc(p.id)}">Định vị</button>
                        </div>`;
                      })
                      .join('')}</div>`
                : '<p class="v2-muted">Chưa có tin gắn tọa độ phù hợp bộ lọc.</p>'
        }`;
    };

    const fitViewportAfterFetch = async (rows, areaId, ward) => {
        if (disposed || !map || !window.L || center || focusPostId) return;
        if (rows.length > 0) {
            const bounds = window.L.latLngBounds(rows.map((r) => [r.lat, r.lng]));
            map.fitBounds(bounds, { padding: [36, 36], maxZoom: 15 });
            return;
        }
        if (areaId || ward) {
            const areaOpt = areaSelect.options[areaSelect.selectedIndex];
            const areaLabel = areaOpt && areaOpt.value ? areaOpt.textContent.trim() : '';
            const term = [ward, areaLabel].filter(Boolean).join(', ');
            if (term.length >= 2) {
                try {
                    const places = await get('/geo/search?q=' + encodeURIComponent(term));
                    if (!disposed && Array.isArray(places) && places.length) {
                        map.setView([places[0].lat, places[0].lng], ward ? 14 : 11);
                        return;
                    }
                } catch {}
            }
        }
        map.setView(initial, DEFAULT_ZOOM);
    };

    const fetchPosts = async () => {
        const q = new URLSearchParams(new FormData(filterForm));
        const areaId = areaSelect.value;
        const ward = wardSelect.value;
        if (center) {
            q.set('lat', center.lat);
            q.set('lng', center.lng);
            q.set('radius', String(MY_LOCATION_RADIUS_M));
        }
        const rows = await get('/map/posts?' + q);
        if (disposed) return;
        cachedRows = rows;
        await fitViewportAfterFetch(rows, areaId, ward);
        renderMarkers();
        renderSidebar();
        setStatus(
            center
                ? `Đang hiển thị ${rows.length} tin trong bán kính 5 km quanh vị trí của bạn.`
                : `Hiển thị ${rows.length} tin có vị trí.`
        );
    };

    const runFetch = () => fetchPosts().catch((e) => ctx.toast(e.message));

    try {
        const L = await library();
        if (disposed || !root.querySelector('#map-main')) return () => {};
        map = L.map(root.querySelector('#map-main')).setView(initial, DEFAULT_ZOOM);
        attachTiles(L, map, (layerName) => {
            setStatus(`Nguồn bản đồ mặc định không phản hồi, đã chuyển sang ${layerName}.`);
        });
        layer = L.layerGroup().addTo(map);
        requestAnimationFrame(() => !disposed && map?.invalidateSize());
        resizeTimer = setTimeout(() => !disposed && map?.invalidateSize(), 250);

        filterForm.onsubmit = (e) => {
            e.preventDefault();
            runFetch();
        };

        areaSelect.onchange = async () => {
            center = null;
            const areaId = areaSelect.value;
            resetWardSelect();
            if (areaId) {
                try {
                    const wards = await get(`/areas/${areaId}/wards`);
                    if (disposed) return;
                    const list = Array.isArray(wards) ? wards : [];
                    wardSelect.innerHTML =
                        '<option value="">Tất cả Phường / Xã</option>' +
                        list
                            .map(
                                (w) => `<option value="${esc(w.name)}">${esc(w.name)}</option>`
                            )
                            .join('');
                    wardSelect.disabled = false;
                } catch {
                    resetWardSelect();
                }
            }
            runFetch();
        };

        wardSelect.onchange = () => {
            center = null;
            runFetch();
        };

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
                    areaSelect.value = '';
                    resetWardSelect();
                    map.setView([center.lat, center.lng], 13);
                    runFetch();
                },
                () =>
                    setStatus(
                        'Không lấy được vị trí thiết bị. Hãy kiểm tra quyền vị trí trên trình duyệt.'
                    )
            );
        };

        root.querySelector('#map-reset').onclick = () => {
            filterForm.reset();
            center = null;
            resetWardSelect();
            map.setView(initial, DEFAULT_ZOOM);
            runFetch();
        };

        root.querySelector('#map-heat').onchange = () => renderMarkers();
        map.on('zoomend', renderMarkers);

        root.querySelector('#map-results').onclick = (e) => {
            const btn = e.target.closest('[data-focus-post]');
            if (!btn) return;
            const target = cachedRows.find((r) => r.id === btn.dataset.focusPost);
            if (!target) return;
            map.setView([target.lat, target.lng], 16);
            renderMarkers();
            markersByPostId.get(target.id)?.openPopup();
        };

        await fetchPosts();
        if (!disposed && focusPostId) {
            const target = cachedRows.find((r) => r.id === focusPostId);
            if (target) {
                map.setView([target.lat, target.lng], 16);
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
