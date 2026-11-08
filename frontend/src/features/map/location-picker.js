import {
    PRESETS,
    initial,
    escHtml,
    library,
    attachTiles,
    searchPlaces,
} from './leaflet-runtime.js';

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
