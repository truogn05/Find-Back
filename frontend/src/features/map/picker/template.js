import { icon } from '../../../components/icons.js';
import { escHtml } from '../leaflet-runtime.js';

function radiusOptionHtml(n, prec) {
    const sel = n === prec ? ' selected' : '';
    return `<option value="${n}"${sel}>±${n}m</option>`;
}

function renderMapHead(initialArea, startOpen) {
    const openCls = startOpen ? ' is-open' : '';
    const locateHidden = startOpen ? '' : ' hidden';
    const areaText = initialArea
        ? escHtml(initialArea)
        : 'Chọn Tỉnh / Thành phố trước để mở bản đồ';
    const toggleLabel = startOpen ? 'Thu gọn' : 'Mở bản đồ';
    return `<div class="pf-map-head${openCls}" id="pf-map-head">
        <div class="pf-map-area">
            <div class="pf-map-area-ico">${icon('mapPin', 'ico-sm')}</div>
            <div class="pf-map-area-text">
                <span class="pf-map-area-kicker">Ghim vị trí trên bản đồ (tùy chọn)</span>
                <strong class="pf-map-area-label" id="pf-map-area-label">${areaText}</strong>
            </div>
        </div>
        <div class="pf-map-head-actions">
            <button type="button" class="pf-gps-btn" data-locate${locateHidden}>
                ${icon('crosshair', 'ico-xs')}
                <span>Lấy vị trí hiện tại</span>
            </button>
            <button type="button" class="pf-map-toggle-btn" id="pf-map-toggle" aria-expanded="${String(startOpen)}">
                <span id="pf-map-toggle-label">${toggleLabel}</span>
                ${icon('chevronDown', 'ico-xs')}
            </button>
        </div>
    </div>`;
}

function renderPinSummary(hasCoords, coordsPreview, radiusOptions, prec) {
    const hiddenAttr = hasCoords ? '' : ' hidden';
    const opts = radiusOptions.map((n) => radiusOptionHtml(n, prec)).join('');
    return `<div class="pf-pin-summary" id="pf-pin-summary"${hiddenAttr}>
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
                <select name="precision" aria-label="Bán kính làm tròn">${opts}</select>
            </label>
            <button type="button" class="pf-clear-pin-btn" data-clear-location>Xóa ghim</button>
        </div>
    </div>`;
}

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
    const bodyHidden = startOpen ? '' : ' hidden';
    const tipHidden = hasCoords ? ' hidden' : '';

    return `<div class="pf-map-box">
        ${renderMapHead(initialArea, startOpen)}
        <input type="hidden" name="lat" value="${latVal}">
        <input type="hidden" name="lng" value="${lngVal}">
        <div class="pf-map-body" id="pf-map-body"${bodyHidden}>
            <div class="pf-map-stage">
                <div class="pf-map-canvas" data-picker></div>
                <div class="pf-map-tip" id="pf-map-tip"${tipHidden}>
                    Bấm trực tiếp 1 điểm trên bản đồ để ghim vị trí gần đúng
                </div>
            </div>
            ${renderPinSummary(hasCoords, coordsPreview, radiusOptions, prec)}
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
