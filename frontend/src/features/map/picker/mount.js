import { attachTiles, library } from '../leaflet-runtime.js';
import { createAreaPanner, createPinRenderer, VIETNAM_CENTER, VIETNAM_ZOOM } from './pin.js';

function queryPickerRefs(root, el) {
    return {
        el,
        lat: root.querySelector('[name=lat]'),
        lng: root.querySelector('[name=lng]'),
        precisionEl: root.querySelector('[name=precision]'),
        statusEl: root.querySelector('[data-map-status]'),
        pinTipEl: root.querySelector('#pf-map-tip'),
        pinSummaryEl: root.querySelector('#pf-pin-summary'),
        pinCoordsEl: root.querySelector('#pf-pin-coords'),
        clearBtn: root.querySelector('[data-clear-location]'),
        locateBtn: root.querySelector('[data-locate]'),
        mapHead: root.querySelector('#pf-map-head'),
        mapBody: root.querySelector('#pf-map-body'),
        toggleBtn: root.querySelector('#pf-map-toggle'),
        toggleLabel: root.querySelector('#pf-map-toggle-label'),
        areaSelect: root.querySelector('#post-area-select'),
        wardHidden: root.querySelector('#ward-value'),
    };
}

function bindPickerControls(root, refs, actions) {
    const refreshFromInputs = () => {
        const a = Number(refs.lat?.value);
        const b = Number(refs.lng?.value);
        if (refs.lat?.value !== '' && refs.lng?.value !== '' && Number.isFinite(a) && Number.isFinite(b)) {
            actions.drawMarker(a, b);
        }
    };

    refs.lat?.addEventListener('change', actions.syncFromInputs);
    refs.lng?.addEventListener('change', actions.syncFromInputs);
    refs.precisionEl?.addEventListener('change', refreshFromInputs);

    if (refs.toggleBtn) {
        refs.toggleBtn.onclick = () => {
            const isOpen = refs.toggleBtn.getAttribute('aria-expanded') === 'true';
            actions.setMapOpen(!isOpen);
        };
    }
    if (refs.clearBtn) {
        refs.clearBtn.onclick = () => {
            actions.clearPin();
            actions.setStatus('Đã xóa điểm ghim khỏi tin đăng.', true);
        };
    }
    if (refs.locateBtn) {
        refs.locateBtn.onclick = () => {
            if (!navigator.geolocation) {
                actions.setStatus(
                    'Trình duyệt không hỗ trợ định vị. Hãy bấm trực tiếp lên bản đồ.',
                    true
                );
                return;
            }
            actions.setStatus('Đang lấy vị trí thiết bị…', true);
            navigator.geolocation.getCurrentPosition(
                (p) => actions.update(p.coords.latitude, p.coords.longitude, true),
                () =>
                    actions.setStatus(
                        'Không lấy được vị trí thiết bị. Hãy bấm trực tiếp lên bản đồ để ghim.',
                        true
                    )
            );
        };
    }

    root.__refreshPinAppearance = refreshFromInputs;
    root.__panMapToArea = actions.panMapToArea;
    root.__setMapOpen = actions.setMapOpen;
}

export async function mountPicker(root) {
    const el = root.querySelector('[data-picker]');
    if (!el) return () => {};
    const refs = queryPickerRefs(root, el);
    const state = {
        map: null,
        marker: null,
        circle: null,
        disposed: false,
        resizeTimer: null,
        areaSeq: 0,
        pendingAreaTarget: null,
    };

    const { setStatus, syncPinUi, drawMarker, clearPin } = createPinRenderer(root, refs, state);
    const panMapToArea = createAreaPanner(refs, state);

    const update = (a, b, pan = false) => {
        if (!Number.isFinite(a) || !Number.isFinite(b)) return;
        if (refs.lat) refs.lat.value = a.toFixed(6);
        if (refs.lng) refs.lng.value = b.toFixed(6);
        drawMarker(a, b);
        syncPinUi(true, a, b);
        setStatus('', false);
        if (pan && state.map) state.map.setView([a, b], Math.max(state.map.getZoom(), 15));
        root.__syncPostFormUI?.();
    };

    const ensureMapInitialized = async () => {
        if (state.map) {
            requestAnimationFrame(() => !state.disposed && state.map?.invalidateSize());
            return true;
        }
        try {
            const L = await library();
            if (state.disposed || !el.isConnected) return false;
            const hasCoords = Boolean(refs.lat?.value && refs.lng?.value);
            const startPos = hasCoords ? [+refs.lat.value, +refs.lng.value] : VIETNAM_CENTER;
            state.map = L.map(el).setView(startPos, hasCoords ? 15 : VIETNAM_ZOOM);
            attachTiles(L, state.map, (layerName) => {
                setStatus(`Nguồn bản đồ mặc định chậm, đã tự chuyển sang ${layerName}.`, true);
            });
            if (hasCoords) {
                drawMarker(+refs.lat.value, +refs.lng.value);
                syncPinUi(true, +refs.lat.value, +refs.lng.value);
            } else if (state.pendingAreaTarget) {
                panMapToArea(state.pendingAreaTarget.provinceName, state.pendingAreaTarget.wardName);
            }
            state.map.on('click', (e) => update(e.latlng.lat, e.latlng.lng));
            requestAnimationFrame(() => !state.disposed && state.map?.invalidateSize());
            state.resizeTimer = setTimeout(() => !state.disposed && state.map?.invalidateSize(), 180);
            return true;
        } catch (e) {
            el.textContent = e.message + ' Bạn vẫn có thể chọn khu vực phía trên.';
            setStatus(e.message, true);
            return false;
        }
    };

    const setMapOpen = async (open) => {
        if (open && refs.areaSelect && !refs.areaSelect.value) {
            setStatus('Vui lòng chọn Tỉnh / Thành phố trước để mở bản đồ.', true);
            refs.areaSelect.focus();
            open = false;
        }
        if (refs.mapBody) refs.mapBody.hidden = !open;
        if (refs.mapHead) refs.mapHead.classList.toggle('is-open', open);
        if (refs.locateBtn) refs.locateBtn.hidden = !open;
        if (refs.toggleBtn) refs.toggleBtn.setAttribute('aria-expanded', String(open));
        if (refs.toggleLabel) refs.toggleLabel.textContent = open ? 'Thu gọn' : 'Mở bản đồ';
        if (!open) return;
        setStatus('', false);
        const ready = await ensureMapInitialized();
        if (ready && !refs.lat?.value && !refs.lng?.value && refs.areaSelect?.value) {
            const provName = refs.areaSelect.selectedOptions?.[0]?.textContent?.trim() || '';
            panMapToArea(provName, refs.wardHidden?.value?.trim() || '');
        }
    };

    const syncFromInputs = async () => {
        const a = Number(refs.lat?.value);
        const b = Number(refs.lng?.value);
        if (refs.lat?.value !== '' && refs.lng?.value !== '' && Number.isFinite(a) && Number.isFinite(b)) {
            await setMapOpen(true);
            drawMarker(a, b);
            syncPinUi(true, a, b);
        } else {
            clearPin();
        }
    };

    bindPickerControls(root, refs, {
        setStatus,
        drawMarker,
        clearPin,
        update,
        setMapOpen,
        syncFromInputs,
        panMapToArea,
    });

    if (refs.lat?.value && refs.lng?.value) await ensureMapInitialized();

    return () => {
        state.disposed = true;
        clearTimeout(state.resizeTimer);
        delete root.__refreshPinAppearance;
        delete root.__panMapToArea;
        delete root.__setMapOpen;
        state.map?.remove();
    };
}
