let leaflet;
function loadScript(src) {
    return new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        s.onerror = () => reject(Error('Không tải được thư viện bản đồ.'));
        document.head.append(s);
    });
}
async function library() {
    if (!leaflet)
        leaflet = (async () => {
            if (!window.L) {
                const css = document.createElement('link');
                css.rel = 'stylesheet';
                css.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css';
                document.head.append(css);
                await loadScript('https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js');
            }
            return window.L;
        })().catch((e) => {
            leaflet = null;
            throw e;
        });
    return leaflet;
}
const initial = [21.006, 105.843]; // Default viewport only; not the user's location.
export function locationFields(p) {
    const x = p?.location;
    return `<fieldset class="full v2-location"><legend>Vị trí trên bản đồ (không bắt buộc)</legend><p>Chỉ lưu vị trí gần đúng; không đánh dấu nơi ở hoặc nơi cất đồ riêng tư.</p><div class="v2-map" data-picker></div><div class="v2-row"><label>Vĩ độ<input name="lat" type="number" step="any" min="-90" max="90" value="${x?.lat ?? ''}"></label><label>Kinh độ<input name="lng" type="number" step="any" min="-180" max="180" value="${x?.lng ?? ''}"></label><label>Độ làm tròn (m)<select name="precision">${[100, 150, 300, 500, 1000].map((n) => `<option value="${n}" ${n === (x?.precision_m || 150) ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div><button type="button" class="secondary" data-locate>Vị trí thiết bị</button> <button type="button" class="secondary" data-clear-location>Xóa vị trí</button></fieldset>`;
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
    const lat = root.querySelector('[name=lat]'),
        lng = root.querySelector('[name=lng]');
    let map, marker;
    const update = (a, b) => {
        lat.value = a.toFixed(6);
        lng.value = b.toFixed(6);
        if (map) {
            if (!marker) marker = window.L.circleMarker([a, b], { radius: 8 }).addTo(map);
            else marker.setLatLng([a, b]);
        }
    };
    root.querySelector('[data-clear-location]').onclick = () => {
        lat.value = lng.value = '';
        if (marker) {
            marker.remove();
            marker = null;
        }
    };
    root.querySelector('[data-locate]').onclick = () =>
        navigator.geolocation?.getCurrentPosition(
            (p) => {
                update(p.coords.latitude, p.coords.longitude);
                map?.setView([p.coords.latitude, p.coords.longitude], 16);
            },
            () => alert('Không lấy được vị trí. Hãy chọn trên bản đồ.')
        );
    try {
        const L = await library();
        if (!el.isConnected) return () => {};
        map = L.map(el).setView(lat.value && lng.value ? [+lat.value, +lng.value] : initial, 15);
        tiles(L, map);
        if (lat.value && lng.value) update(+lat.value, +lng.value);
        map.on('click', (e) => update(e.latlng.lat, e.latlng.lng));
    } catch (e) {
        el.textContent = e.message + ' Bạn vẫn có thể nhập tọa độ.';
    }
    return () => map?.remove();
}
function tiles(L, map) {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
}
export async function mapPage(root, ctx) {
    const { get, esc } = ctx;
    const cats = await get('/categories');
    root.innerHTML = `<h1>Bản đồ đồ thất lạc</h1><p>Khám phá vị trí gần đúng do cộng đồng chia sẻ.</p><form id="map-filter" class="panel v2-row"><label>Loại tin<select name="type"><option value="">Tất cả</option><option value="LOST">Mất đồ</option><option value="FOUND">Nhặt được</option></select></label><label>Danh mục<select name="categoryId"><option value="">Tất cả</option>${cats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label><label>Từ ngày<input name="from" type="date"></label><label>Đến ngày<input name="to" type="date"></label><label>Bán kính (m)<input name="radius" type="number" min="50" max="50000" value="1000"></label><button class="primary">Lọc</button><button type="button" id="map-center" class="secondary">Tìm quanh tâm bản đồ</button><button type="button" id="map-all" class="secondary">Bỏ bán kính</button><label><input type="checkbox" id="map-heat"> Mật độ theo vùng</label></form><div class="v2-map-layout"><div class="v2-map large" id="map-main"></div><aside class="panel" id="map-results"></aside></div><p class="v2-muted">Đỏ: mất đồ · Xanh: nhặt được. Dữ liệu không biểu thị vị trí chính xác.</p>`;
    let map,
        layer,
        center = null,
        disposed = false;
    try {
        const L = await library();
        if (!root.querySelector('#map-main')) return () => {};
        map = L.map(root.querySelector('#map-main')).setView(initial, 15);
        tiles(L, map);
        layer = L.layerGroup().addTo(map);
        const refresh = async () => {
            const q = new URLSearchParams(new FormData(root.querySelector('#map-filter')));
            if (center) {
                q.set('lat', center.lat);
                q.set('lng', center.lng);
            }
            const rows = await get('/map/posts?' + q);
            if (disposed) return;
            layer.clearLayers();
            const heat = root.querySelector('#map-heat').checked;
            const buckets = new Map();
            const groups = new Map();
            for (const p of rows) {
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
            if (!heat)
                for (const group of groups.values()) {
                    const p = group[0];
                    if (group.length > 1) {
                        const pos = [
                            group.reduce((sum, x) => sum + x.lat, 0) / group.length,
                            group.reduce((sum, x) => sum + x.lng, 0) / group.length,
                        ];
                        const box = document.createElement('div');
                        for (const item of group) {
                            const a = document.createElement('a');
                            a.href = '/posts/' + item.id;
                            a.dataset.nav = '';
                            a.textContent = item.title;
                            box.append(a, document.createElement('br'));
                        }
                        L.circleMarker(pos, {
                            radius: Math.min(22, 10 + Math.sqrt(group.length) * 2),
                            color: '#175b55',
                            fillOpacity: 0.7,
                        })
                            .bindTooltip(String(group.length), {
                                permanent: true,
                                direction: 'center',
                            })
                            .bindPopup(box)
                            .addTo(layer);
                        continue;
                    }
                    const node = document.createElement('a');
                    node.href = '/posts/' + p.id;
                    node.dataset.nav = '';
                    node.textContent = p.title;
                    L.circleMarker([p.lat, p.lng], {
                        radius: 8,
                        color: p.type === 'LOST' ? '#b84c45' : '#19745e',
                        fillOpacity: 0.8,
                    })
                        .bindPopup(node)
                        .addTo(layer);
                }
            if (heat)
                for (const [key, n] of buckets)
                    L.circleMarker(key.split(',').map(Number), {
                        radius: Math.min(45, 8 + 5 * Math.sqrt(n)),
                        color: '#ca6b25',
                        fillOpacity: 0.32,
                    })
                        .bindTooltip(`${n} tin`)
                        .addTo(layer);
            root.querySelector('#map-results').innerHTML =
                `<h2>${rows.length} tin</h2>${rows.map((p) => `<a class="listrow" data-nav href="/posts/${p.id}"><div><strong>${esc(p.title)}</strong><p>${p.type === 'LOST' ? 'Mất đồ' : 'Nhặt được'} ${p.distance_m != null ? '· ' + p.distance_m + ' m' : ''}</p></div></a>`).join('') || '<p>Chưa có tin gắn tọa độ.</p>'}`;
        };
        const run = () => refresh().catch((e) => ctx.toast(e.message));
        root.querySelector('#map-filter').onsubmit = (e) => {
            e.preventDefault();
            run();
        };
        root.querySelector('#map-center').onclick = () => {
            center = map.getCenter();
            run();
        };
        root.querySelector('#map-all').onclick = () => {
            center = null;
            run();
        };
        root.querySelector('#map-heat').onchange = run;
        map.on('zoomend', run);
        await refresh();
    } catch (e) {
        const x = root.querySelector('#map-main');
        if (x) x.textContent = e.message;
    }
    return () => {
        disposed = true;
        map?.remove();
    };
}
