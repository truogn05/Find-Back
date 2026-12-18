import { categoryIcon } from '../../../components/icons.js';

export function flyToVisibleCenter(map, latlng, zoom, duration, isPanelCoveringLeft) {
    if (!map) return;
    if (isPanelCoveringLeft()) {
        const pt = map.project(latlng, zoom);
        pt.x -= 220;
        map.flyTo(map.unproject(pt, zoom), zoom, { duration });
        return;
    }
    map.flyTo(latlng, zoom, { duration });
}

export function renderMapMarkers({
    map,
    markersLayer,
    markersByPostId,
    items,
    selectedId,
    shouldFitBounds,
    isPanelCoveringLeft,
    esc,
    onSelect,
}) {
    if (!map || !markersLayer || !window.L) return;
    const L = window.L;
    markersLayer.clearLayers();
    markersByPostId.clear();

    const coords = [];
    for (const p of items) {
        const isLost = p.type === 'LOST';
        const divIcon = L.divIcon({
            className: '',
            iconSize: [40, 40],
            iconAnchor: [20, 38],
            html: `<div class="fb-marker-wrap${selectedId === p.id ? ' is-selected' : ''}" data-pin-id="${esc(p.id)}">
                <span class="fb-pin-pulse ${isLost ? 'fb-pin-pulse--lost' : 'fb-pin-pulse--found'}"></span>
                <div class="fb-pin ${isLost ? 'fb-pin--lost' : 'fb-pin--found'}">${categoryIcon(p.category_name, 'ico-sm')}</div>
            </div>`,
        });
        const marker = L.marker([p.lat, p.lng], { icon: divIcon }).addTo(markersLayer);
        marker.on('click', () => onSelect(p.id, true));
        markersByPostId.set(p.id, marker);
        coords.push([p.lat, p.lng]);
    }
    if (shouldFitBounds && coords.length) {
        if (coords.length === 1) {
            flyToVisibleCenter(map, coords[0], 15, 0.7, isPanelCoveringLeft);
        } else {
            map.fitBounds(coords, {
                paddingTopLeft: [isPanelCoveringLeft() ? 480 : 64, 64],
                paddingBottomRight: [64, 64],
                maxZoom: 14,
            });
        }
    }
}

export function createPrecisionCircle(map, p) {
    const radiusM = Number(p.precision_m || p.precision || 150);
    const color = p.type === 'LOST' ? '#ef4444' : '#10b981';
    const circle = window.L.circle([p.lat, p.lng], {
        radius: radiusM,
        color,
        weight: 2,
        dashArray: '6 6',
        fillColor: color,
        fillOpacity: 0.12,
    }).addTo(map);
    return { circle, radiusM };
}
