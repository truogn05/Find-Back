import { icon } from '../../components/icons.js';
import { attachTiles, escHtml, library, searchPlaces } from './leaflet-runtime.js';

const VIETNAM_CENTER = [16.0471, 108.2068];
const VIETNAM_ZOOM = 5;

export function locationFields(p) {
    const x = p?.location;
    const hasCoords = x?.lat != null && x?.lng != null && x.lat !== '' && x.lng !== '';
    const latVal = hasCoords ? Number(x.lat).toFixed(6) : '';
    const lngVal = hasCoords ? Number(x.lng).toFixed(6) : '';
    const coordsPreview = hasCoords ? `${Number(x.lat).toFixed(4)}, ${Number(x.lng).toFixed(4)}` : '';
    const prec = Number(x?.precision_m || 150);
    const radiusOptions = [...new Set([150, 300, 500, prec])].sort((a, b) => a - b);
    const initialArea = [p?.ward, p?.areaName].filter(Boolean).join(', ');
    const startOpen = hasCoords;

    return `<div class="pf-map-box">
        <div class="pf-map-head${startOpen ? ' is-open' : ''}" id="pf-map-head">
            <div class="pf-map-area">
                <div class="pf-map-area-ico">${icon('mapPin', 'ico-sm')}</div>
                <div class="pf-map-area-text">
                    <span class="pf-map-area-kicker">Ghim vị trí trên bản đồ (tùy chọn)</span>
                    <strong class="pf-map-area-label" id="pf-map-area-label">${
                        initialArea
                            ? escHtml(initialArea)
                            : 'Chọn Tỉnh / Thành phố trước để mở bản đồ'
                    }</strong>
                </div>
            </div>
            <div class="pf-map-head-actions">
                <button type="button" class="pf-gps-btn" data-locate${startOpen ? '' : ' hidden'}>
                    ${icon('crosshair', 'ico-xs')}
                    <span>Lấy vị trí hiện tại</span>
                </button>
                <button type="button" class="pf-map-toggle-btn" id="pf-map-toggle" aria-expanded="${startOpen ? 'true' : 'false'}">
                    <span id="pf-map-toggle-label">${startOpen ? 'Thu gọn' : 'Mở bản đồ'}</span>
                    ${icon('chevronDown', 'ico-xs')}
                </button>
            </div>
        </div>

        <input type="hidden" name="lat" value="${latVal}">
        <input type="hidden" name="lng" value="${lngVal}">

        <div class="pf-map-body" id="pf-map-body"${startOpen ? '' : ' hidden'}>
            <div class="pf-map-stage">
                <div class="pf-map-canvas" data-picker></div>
                <div class="pf-map-tip" id="pf-map-tip"${hasCoords ? ' hidden' : ''}>
                    Bấm trực tiếp 1 điểm trên bản đồ để ghim vị trí gần đúng
                </div>
            </div>

            <div class="pf-pin-summary" id="pf-pin-summary"${hasCoords ? '' : ' hidden'}>
                <div class="pf-pin-summary-left">
                    <div class="pf-pin-ok-ico">${icon('check', 'ico-sm')}</div>
                    <div class="pf-pin-summary-text">
                        <strong>Đã ghim điểm gần đúng trên bản đồ</strong>
                        <span>Tọa độ làm tròn: <code id="pf-pin-coords">${escHtml(coordsPreview)}</code> · Không hiển thị địa chỉ nhà riêng</span>
                    </div>
                </div>
                <div class="pf-pin-summary-actions">
                    <label class="pf-radius-box">
                        <span>Bán kính:</span>
                        <select name="precision" aria-label="Bán kính làm tròn">
                            ${radiusOptions
                                .map(
                                    (n) =>
                                        `<option value="${n}" ${n === prec ? 'selected' : ''}>±${n}m</option>`
                                )
                                .join('')}
                        </select>
                    </label>
                    <button type="button" class="pf-clear-pin-btn" data-clear-location>Xóa ghim</button>
                </div>
            </div>
        </div>

        <p class="pf-map-status" data-map-status hidden></p>
    </div>`;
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
    const pinTipEl = root.querySelector('#pf-map-tip');
    const pinSummaryEl = root.querySelector('#pf-pin-summary');
    const pinCoordsEl = root.querySelector('#pf-pin-coords');
    const clearBtn = root.querySelector('[data-clear-location]');
    const locateBtn = root.querySelector('[data-locate]');
    const mapHead = root.querySelector('#pf-map-head');
    const mapBody = root.querySelector('#pf-map-body');
    const toggleBtn = root.querySelector('#pf-map-toggle');
    const toggleLabel = root.querySelector('#pf-map-toggle-label');
    const areaSelect = root.querySelector('#post-area-select');
    const wardHidden = root.querySelector('#ward-value');

    let map;
    let marker;
    let circle;
    let disposed = false;
    let resizeTimer;
    let areaSeq = 0;
    let pendingAreaTarget = null;

    const getPinColor = () => {
        const typeVal = root.querySelector('[name=type]')?.value;
        return typeVal === 'FOUND' ? '#10b981' : '#ef4444';
    };

    const setStatus = (msg, show = true) => {
        if (!statusEl) return;
        statusEl.textContent = msg || '';
        statusEl.hidden = !show || !msg;
    };

    const syncPinUi = (hasPin, a, b) => {
        if (pinTipEl) pinTipEl.hidden = hasPin;
        if (pinSummaryEl) pinSummaryEl.hidden = !hasPin;
        if (pinCoordsEl) {
            pinCoordsEl.textContent =
                hasPin && Number.isFinite(a) && Number.isFinite(b)
                    ? `${a.toFixed(4)}, ${b.toFixed(4)}`
                    : '';
        }
    };

    const drawMarker = (a, b) => {
        if (!map || !window.L) return;
        const r = Math.min(5000, Math.max(100, Number(precisionEl?.value || 150)));
        const color = getPinColor();
        const pinIcon = window.L.divIcon({
            className: '',
            iconSize: [34, 34],
            iconAnchor: [17, 32],
            html: `<div class="fb-drop-pin" style="background:${color};"></div>`,
        });

        if (!marker) {
            marker = window.L.marker([a, b], { icon: pinIcon }).addTo(map);
        } else {
            marker.setLatLng([a, b]);
            marker.setIcon(pinIcon);
        }
        if (!circle) {
            circle = window.L.circle([a, b], {
                radius: r,
                color,
                fillColor: color,
                fillOpacity: 0.14,
                weight: 2,
                dashArray: '6 6',
            }).addTo(map);
        } else {
            circle.setLatLng([a, b]);
            circle.setRadius(r);
            circle.setStyle({ color, fillColor: color });
        }
    };

    const clearPin = () => {
        if (lat) lat.value = '';
        if (lng) lng.value = '';
        if (marker) {
            marker.remove();
            marker = null;
        }
        if (circle) {
            circle.remove();
            circle = null;
        }
        syncPinUi(false);
        root.__syncPostFormUI?.();
    };

    const panMapToArea = async (provinceName, wardName) => {
        const cleanProv = String(provinceName || '').trim();
        const cleanWard = String(wardName || '').trim();
        pendingAreaTarget = cleanProv ? { provinceName: cleanProv, wardName: cleanWard } : null;
        const seq = ++areaSeq;
        if (!map) return;
        if (!cleanProv) {
            if (!lat?.value || !lng?.value) {
                map.setView(VIETNAM_CENTER, VIETNAM_ZOOM);
            }
            return;
        }
        const query = cleanWard ? `${cleanWard}, ${cleanProv}` : cleanProv;
        try {
            const list = await searchPlaces(query);
            if (disposed || seq !== areaSeq || !map) return;
            if (list.length) {
                map.setView([list[0].lat, list[0].lng], cleanWard ? 14 : 11);
                return;
            }
            if (cleanWard) {
                const provList = await searchPlaces(cleanProv);
                if (disposed || seq !== areaSeq || !map) return;
                if (provList.length) {
                    map.setView([provList[0].lat, provList[0].lng], 11);
                }
            }
        } catch {
            // Keep current map center on geo search failure
        }
    };

    const ensureMapInitialized = async () => {
        if (map) {
            requestAnimationFrame(() => !disposed && map?.invalidateSize());
            return true;
        }
        try {
            const L = await library();
            if (disposed || !el.isConnected) return false;
            const hasCoords = Boolean(lat?.value && lng?.value);
            const startPos = hasCoords ? [+lat.value, +lng.value] : VIETNAM_CENTER;
            map = L.map(el).setView(startPos, hasCoords ? 15 : VIETNAM_ZOOM);
            attachTiles(L, map, (layerName) => {
                setStatus(`Nguồn bản đồ mặc định chậm, đã tự chuyển sang ${layerName}.`, true);
            });
            if (hasCoords) {
                drawMarker(+lat.value, +lng.value);
                syncPinUi(true, +lat.value, +lng.value);
            } else if (pendingAreaTarget) {
                panMapToArea(pendingAreaTarget.provinceName, pendingAreaTarget.wardName);
            }
            map.on('click', (e) => update(e.latlng.lat, e.latlng.lng));
            requestAnimationFrame(() => !disposed && map?.invalidateSize());
            resizeTimer = setTimeout(() => !disposed && map?.invalidateSize(), 180);
            return true;
        } catch (e) {
            el.textContent = e.message + ' Bạn vẫn có thể chọn khu vực phía trên.';
            setStatus(e.message, true);
            return false;
        }
    };

    const setMapOpen = async (open) => {
        if (open && areaSelect && !areaSelect.value) {
            setStatus('Vui lòng chọn Tỉnh / Thành phố trước để mở bản đồ.', true);
            areaSelect.focus();
            open = false;
        }
        if (mapBody) mapBody.hidden = !open;
        if (mapHead) mapHead.classList.toggle('is-open', open);
        if (locateBtn) locateBtn.hidden = !open;
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(open));
        if (toggleLabel) toggleLabel.textContent = open ? 'Thu gọn' : 'Mở bản đồ';
        if (open) {
            setStatus('', false);
            const ready = await ensureMapInitialized();
            if (ready && !lat?.value && !lng?.value && areaSelect?.value) {
                const provName = areaSelect.selectedOptions?.[0]?.textContent?.trim() || '';
                const wardName = wardHidden?.value?.trim() || '';
                panMapToArea(provName, wardName);
            }
        }
    };

    const update = (a, b, pan = false) => {
        if (!Number.isFinite(a) || !Number.isFinite(b)) return;
        if (lat) lat.value = a.toFixed(6);
        if (lng) lng.value = b.toFixed(6);
        drawMarker(a, b);
        syncPinUi(true, a, b);
        setStatus('', false);
        if (pan && map) map.setView([a, b], Math.max(map.getZoom(), 15));
        root.__syncPostFormUI?.();
    };

    const syncFromInputs = async () => {
        const a = Number(lat?.value);
        const b = Number(lng?.value);
        if (lat?.value !== '' && lng?.value !== '' && Number.isFinite(a) && Number.isFinite(b)) {
            await setMapOpen(true);
            drawMarker(a, b);
            syncPinUi(true, a, b);
        } else {
            clearPin();
        }
    };

    const onPrecisionChange = () => {
        const a = Number(lat?.value);
        const b = Number(lng?.value);
        if (lat?.value !== '' && lng?.value !== '' && Number.isFinite(a) && Number.isFinite(b)) {
            drawMarker(a, b);
        }
    };

    lat?.addEventListener('change', syncFromInputs);
    lng?.addEventListener('change', syncFromInputs);
    precisionEl?.addEventListener('change', onPrecisionChange);

    if (toggleBtn) {
        toggleBtn.onclick = () => {
            const isOpen = toggleBtn.getAttribute('aria-expanded') === 'true';
            setMapOpen(!isOpen);
        };
    }

    if (clearBtn) {
        clearBtn.onclick = () => {
            clearPin();
            setStatus('Đã xóa điểm ghim khỏi tin đăng.', true);
        };
    }

    if (locateBtn) {
        locateBtn.onclick = () => {
            if (!navigator.geolocation) {
                setStatus('Trình duyệt không hỗ trợ định vị. Hãy bấm trực tiếp lên bản đồ.', true);
                return;
            }
            setStatus('Đang lấy vị trí thiết bị…', true);
            navigator.geolocation.getCurrentPosition(
                (p) => update(p.coords.latitude, p.coords.longitude, true),
                () =>
                    setStatus(
                        'Không lấy được vị trí thiết bị. Hãy bấm trực tiếp lên bản đồ để ghim.',
                        true
                    )
            );
        };
    }

    root.__refreshPinAppearance = () => {
        const a = Number(lat?.value);
        const b = Number(lng?.value);
        if (lat?.value !== '' && lng?.value !== '' && Number.isFinite(a) && Number.isFinite(b)) {
            drawMarker(a, b);
        }
    };

    root.__panMapToArea = panMapToArea;
    root.__setMapOpen = setMapOpen;

    if (lat?.value && lng?.value) {
        await ensureMapInitialized();
    }

    return () => {
        disposed = true;
        clearTimeout(resizeTimer);
        delete root.__refreshPinAppearance;
        delete root.__panMapToArea;
        delete root.__setMapOpen;
        map?.remove();
    };
}
