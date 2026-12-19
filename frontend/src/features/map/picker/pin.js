import { searchPlaces } from '../leaflet-runtime.js';

export const VIETNAM_CENTER = [16.0471, 108.2068];
export const VIETNAM_ZOOM = 5;

export function createPinRenderer(root, refs, state) {
    const setStatus = (msg, show = true) => {
        if (!refs.statusEl) return;
        refs.statusEl.textContent = msg || '';
        refs.statusEl.hidden = !show || !msg;
    };

    const syncPinUi = (hasPin, a, b) => {
        if (refs.pinTipEl) refs.pinTipEl.hidden = hasPin;
        if (refs.pinSummaryEl) refs.pinSummaryEl.hidden = !hasPin;
        if (!refs.pinCoordsEl) return;
        refs.pinCoordsEl.textContent =
            hasPin && Number.isFinite(a) && Number.isFinite(b)
                ? `${a.toFixed(4)}, ${b.toFixed(4)}`
                : '';
    };

    const drawMarker = (a, b) => {
        if (!state.map || !window.L) return;
        const r = Math.min(5000, Math.max(100, Number(refs.precisionEl?.value || 150)));
        const isFound = root.querySelector('[name=type]')?.value === 'FOUND';
        const color = isFound ? '#10b981' : '#ef4444';
        const pinCls = isFound ? 'fb-drop-pin is-found' : 'fb-drop-pin is-lost';
        const pinIcon = window.L.divIcon({
            className: '',
            iconSize: [34, 34],
            iconAnchor: [17, 32],
            html: `<div class="${pinCls}"></div>`,
        });

        if (!state.marker) {
            state.marker = window.L.marker([a, b], { icon: pinIcon }).addTo(state.map);
        } else {
            state.marker.setLatLng([a, b]);
            state.marker.setIcon(pinIcon);
        }
        if (!state.circle) {
            state.circle = window.L.circle([a, b], {
                radius: r,
                color,
                fillColor: color,
                fillOpacity: 0.14,
                weight: 2,
                dashArray: '6 6',
            }).addTo(state.map);
        } else {
            state.circle.setLatLng([a, b]);
            state.circle.setRadius(r);
            state.circle.setStyle({ color, fillColor: color });
        }
    };

    const clearPin = () => {
        if (refs.lat) refs.lat.value = '';
        if (refs.lng) refs.lng.value = '';
        state.marker?.remove();
        state.marker = null;
        state.circle?.remove();
        state.circle = null;
        syncPinUi(false);
        root.__syncPostFormUI?.();
    };

    return { setStatus, syncPinUi, drawMarker, clearPin };
}

export function createAreaPanner(refs, state) {
    return async (provinceName, wardName) => {
        const cleanProv = String(provinceName || '').trim();
        const cleanWard = String(wardName || '').trim();
        state.pendingAreaTarget = cleanProv
            ? { provinceName: cleanProv, wardName: cleanWard }
            : null;
        const seq = ++state.areaSeq;
        if (!state.map) return;
        if (!cleanProv) {
            if (!refs.lat?.value || !refs.lng?.value) {
                state.map.setView(VIETNAM_CENTER, VIETNAM_ZOOM);
            }
            return;
        }
        const query = cleanWard ? `${cleanWard}, ${cleanProv}` : cleanProv;
        try {
            const list = await searchPlaces(query);
            if (state.disposed || seq !== state.areaSeq || !state.map) return;
            if (list.length) {
                state.map.setView([list[0].lat, list[0].lng], cleanWard ? 14 : 11);
                return;
            }
            if (!cleanWard) return;
            const provList = await searchPlaces(cleanProv);
            if (state.disposed || seq !== state.areaSeq || !state.map) return;
            if (provList.length) state.map.setView([provList[0].lat, provList[0].lng], 11);
        } catch {
            // Keep current map center on geo search failure
        }
    };
}
