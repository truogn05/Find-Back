import { get } from '../../services/api.js';
import { head, enums, opts, esc, link } from '../../components/ui.js';
import { img } from '../../components/post-card.js';
import { catalogs } from './catalogs.js';
import { locationFields } from '../map/map.js';

function groupedAreaOptions(areas, selectedId) {
    const zones = ['Miền Bắc', 'Miền Trung', 'Miền Nam'];
    const byZone = new Map(zones.map((z) => [z, []]));
    const other = [];
    for (const a of areas) {
        if (byZone.has(a.zone)) byZone.get(a.zone).push(a);
        else other.push(a);
    }
    let html = `<option value="">Chọn Tỉnh/Thành phố</option>`;
    for (const z of zones) {
        const list = byZone.get(z);
        if (!list.length) continue;
        html += `<optgroup label="${esc(z)}">${list
            .map(
                (a) =>
                    `<option value="${esc(a.id)}"${a.id === selectedId ? ' selected' : ''}>${esc(a.name)}</option>`
            )
            .join('')}</optgroup>`;
    }
    if (other.length) {
        html += other
            .map(
                (a) =>
                    `<option value="${esc(a.id)}"${a.id === selectedId ? ' selected' : ''}>${esc(a.name)}</option>`
            )
            .join('');
    }
    return html;
}

export async function postForm(pid) {
    const [cats, areas] = await catalogs(),
        p = pid ? await get('/posts/' + pid) : null;
    const defaultType =
        p?.type ||
        (new URLSearchParams(location.search).get('type') === 'FOUND' ? 'FOUND' : 'LOST');
    const dt = new Date((p ? Date.parse(p.eventAt) : Date.now()) + 7 * 3600000)
        .toISOString()
        .slice(0, 16);
    return (
        head(
            p ? 'Chỉnh sửa tin' : 'Đăng tin mới',
            'Không đưa thông tin giấy tờ hoặc dấu hiệu bí mật vào mô tả công khai.'
        ) +
        `<form class="panel formgrid" data-form="post" data-id="${p?.id || ''}" data-version="${p?.version || ''}">` +
        `<label>Loại tin<select name="type" ${p ? 'disabled' : ''}>${enums(['LOST', 'FOUND'], defaultType)}</select></label>` +
        `<label>Danh mục<select name="categoryId" required>${opts(cats, p?.categoryId, 'Chọn danh mục')}</select></label>` +
        `<label class="full">Tiêu đề<input name="title" minlength="5" maxlength="120" required value="${esc(p?.title)}"></label>` +
        `<label class="full">Mô tả<textarea name="description" minlength="10" maxlength="2000" required>${esc(p?.description)}</textarea></label>` +
        `<label>Tỉnh / Thành phố<select name="areaId" id="post-area-select" required>${groupedAreaOptions(areas, p?.areaId)}</select></label>` +
        `<div class="ward-picker"><label>Xã / Phường (chọn từ danh sách)<input type="text" id="ward-search" autocomplete="off" placeholder="Chọn Tỉnh/Thành trước, sau đó gõ để tìm…" value="${esc(p?.ward || '')}" ${p?.areaId ? '' : 'disabled'}></label><input type="hidden" name="ward" id="ward-value" value="${esc(p?.ward || '')}"><div class="ward-picker-list" id="ward-picker-list" hidden role="listbox" aria-label="Danh sách xã phường"></div></div>` +
        `<label class="full">Địa chỉ chi tiết (tùy chọn)<input name="locationDetail" maxlength="160" placeholder="VD: Gần phố đi bộ Nguyễn Huệ, cổng công viên, số nhà/tên đường…" value="${esc(p?.locationDetail || '')}"></label>` +
        `<label>Thời điểm (giờ Việt Nam)<input name="eventAt" type="datetime-local" required value="${dt}"></label>` +
        `<label style="display:flex;align-items:center;gap:8px;align-self:end;padding-bottom:8px"><input type="checkbox" name="hasReward" ${p?.hasReward ? 'checked' : ''} style="width:auto"> <span>🎁 Có hậu tạ cho người tìm thấy</span></label>` +
        `${locationFields(p)}` +
        `${p?.images.length ? `<div class="full"><h3>Ảnh hiện tại</h3><div class="preview">${p.images.map((i) => `<label>${img(p, i)}<span><input name="keep" type="checkbox" value="${i.id}" checked> Giữ ảnh</span></label>`).join('')}</div></div>` : ''}` +
        `<label class="full">Hình ảnh (tối đa 3, 5 MB mỗi ảnh)<input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple></label>` +
        `<div class="preview full" id="previews"></div>` +
        `<label class="full" style="display:block"><input type="checkbox" name="useAI" checked> Trích xuất đặc trưng bằng AI</label>` +
        `<p class="full" id="ai-progress">Mô hình được tải khi cần. Nếu AI lỗi, vẫn có thể đăng tin.</p>` +
        `<div class="notice full">Tin nhặt được cần ít nhất một ảnh. Tin đăng phải được duyệt.</div>` +
        `<div class="actions full"><button class="primary">Gửi tin để kiểm duyệt</button>${p ? '' : '<button type="button" class="secondary" id="save-draft">Lưu bản nháp trên thiết bị</button><button type="button" class="secondary" id="load-draft">Khôi phục bản nháp</button>'}${link('/me/posts', 'Quay lại', 'secondary')}</div>` +
        `</form>`
    );
}

export function mountPostForm(root) {
    const areaSelect = root.querySelector('#post-area-select');
    const searchInput = root.querySelector('#ward-search');
    const hiddenInput = root.querySelector('#ward-value');
    const listEl = root.querySelector('#ward-picker-list');
    if (!areaSelect || !searchInput || !hiddenInput || !listEl) return () => {};

    const ac = new AbortController();
    const { signal } = ac;
    let wards = [];

    function renderWardList(query = '') {
        const q = query.trim().toLocaleLowerCase('vi');
        const matches = q ? wards.filter((w) => w.name.toLocaleLowerCase('vi').includes(q)) : wards;
        const limited = matches.slice(0, 60);
        if (!limited.length) {
            listEl.innerHTML =
                '<div class="ward-picker-empty">Không tìm thấy Xã/Phường phù hợp.</div>';
        } else {
            listEl.innerHTML = limited
                .map(
                    (w) =>
                        `<button type="button" class="ward-picker-option${w.name === hiddenInput.value ? ' is-selected' : ''}" data-ward-name="${esc(w.name)}">${esc(w.name)}</button>`
                )
                .join('');
        }
        listEl.hidden = false;
    }

    async function loadWards(areaId, preserveCurrent = false) {
        if (!preserveCurrent) {
            hiddenInput.value = '';
            searchInput.value = '';
        }
        wards = [];
        listEl.hidden = true;
        if (!areaId) {
            searchInput.disabled = true;
            searchInput.placeholder = 'Chọn Tỉnh/Thành trước, sau đó gõ để tìm…';
            return;
        }
        searchInput.disabled = true;
        searchInput.placeholder = 'Đang tải danh sách Xã/Phường…';
        try {
            const rows = await get(`/areas/${areaId}/wards`);
            if (signal.aborted) return;
            wards = Array.isArray(rows) ? rows : [];
            searchInput.disabled = false;
            searchInput.placeholder = `Gõ để tìm trong ${wards.length} Xã/Phường…`;
            if (preserveCurrent && hiddenInput.value) {
                const valid = wards.some((w) => w.name === hiddenInput.value);
                if (!valid) {
                    hiddenInput.value = '';
                    searchInput.value = '';
                }
            }
        } catch {
            if (signal.aborted) return;
            searchInput.disabled = false;
            searchInput.placeholder = 'Không tải được danh sách Xã/Phường.';
        }
    }

    areaSelect.addEventListener(
        'change',
        () => {
            loadWards(areaSelect.value, false);
        },
        { signal }
    );

    searchInput.addEventListener(
        'focus',
        () => {
            if (wards.length) renderWardList(searchInput.value);
        },
        { signal }
    );

    searchInput.addEventListener(
        'input',
        () => {
            const exact = wards.find((w) => w.name === searchInput.value.trim());
            hiddenInput.value = exact ? exact.name : '';
            if (wards.length) renderWardList(searchInput.value);
        },
        { signal }
    );

    listEl.addEventListener(
        'mousedown',
        (ev) => {
            const btn = ev.target.closest('[data-ward-name]');
            if (!btn) return;
            ev.preventDefault();
            const chosen = btn.dataset.wardName;
            hiddenInput.value = chosen;
            searchInput.value = chosen;
            listEl.hidden = true;
        },
        { signal }
    );

    document.addEventListener(
        'click',
        (ev) => {
            if (!ev.target.closest('.ward-picker')) listEl.hidden = true;
        },
        { signal }
    );

    if (areaSelect.value) {
        loadWards(areaSelect.value, true);
    }

    return () => ac.abort();
}
