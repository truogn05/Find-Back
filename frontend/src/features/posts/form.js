import { get, user } from '../../services/api.js';
import { enums, opts, esc, link } from '../../components/ui.js';
import { icon } from '../../components/icons.js';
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
    const initContactName = p ? p.contactName || '' : user?.displayName || '';
    const initContactPhone = p ? p.contactPhone || '' : user?.phone || '';
    const initContactNote = p ? p.contactNote || '' : user?.email || '';
    const initHideContact = Boolean(p?.hideContact);

    return `<div class="publish-head">
        <h1>${p ? 'Chỉnh sửa tin' : 'Đăng tin mới'}</h1>
        <p>Điền thông tin rõ ràng để hệ thống AI tự động tìm đối ứng phù hợp nhất.</p>
    </div>
    <form class="publish-layout" data-form="post" data-id="${p?.id || ''}" data-version="${p?.version || ''}">
        <div class="publish-card">
            <div class="publish-alert">
                ${icon('alertTriangle', 'ico-sm')}
                <span>Không đưa số CCCD, mã bảo mật thẻ hoặc dấu hiệu bí mật vào mô tả công khai.</span>
            </div>

            <div class="publish-grid-2">
                <label>Loại tin<select name="type" ${p ? 'disabled' : ''}>${enums(['LOST', 'FOUND'], defaultType)}</select></label>
                <label>Danh mục<select name="categoryId" required>${opts(cats, p?.categoryId, 'Chọn danh mục')}</select></label>
            </div>

            <label>Tiêu đề<input name="title" minlength="5" maxlength="120" required value="${esc(p?.title)}" placeholder="VD: Rơi ví da nâu gần phố đi bộ Nguyễn Huệ"></label>

            <label>Mô tả chi tiết<textarea name="description" minlength="10" maxlength="2000" required placeholder="Màu sắc, nhãn hiệu, thời điểm rơi, đặc điểm nhận dạng...">${esc(p?.description)}</textarea></label>

            <div class="publish-grid-2">
                <label>Tỉnh / Thành phố<select name="areaId" id="post-area-select" required>${groupedAreaOptions(areas, p?.areaId)}</select></label>
                <div class="ward-picker"><label>Xã / Phường (chọn từ danh sách)<input type="text" id="ward-search" autocomplete="off" placeholder="Chọn Tỉnh/Thành trước, sau đó gõ để tìm…" value="${esc(p?.ward || '')}" ${p?.areaId ? '' : 'disabled'}></label><input type="hidden" name="ward" id="ward-value" value="${esc(p?.ward || '')}"><div class="ward-picker-list" id="ward-picker-list" hidden role="listbox" aria-label="Danh sách xã phường"></div></div>
            </div>

            <label>Địa chỉ chi tiết (tùy chọn)<input name="locationDetail" maxlength="160" placeholder="VD: Gần phố đi bộ Nguyễn Huệ, cổng công viên, số nhà/tên đường…" value="${esc(p?.locationDetail || '')}"></label>

            <div class="publish-grid-2">
                <label>Thời điểm (giờ Việt Nam)<input name="eventAt" type="datetime-local" required value="${dt}"></label>
                <label class="publish-reward-check" id="publish-reward-wrap"${defaultType === 'FOUND' ? ' hidden' : ''}><input type="checkbox" name="hasReward" ${defaultType === 'LOST' && p?.hasReward ? 'checked' : ''} style="width:auto"> ${icon('gift', 'ico-sm')}<span>Có hậu tạ cho người tìm thấy</span></label>
            </div>

            <details style="font-size:13px;color:#475569">
                <summary style="cursor:pointer;font-weight:700;color:#0d5c4d">Ghim vị trí gần đúng trên bản đồ (tùy chọn)</summary>
                <div class="formgrid" style="margin-top:12px">${locationFields(p)}</div>
            </details>

            <div class="publish-footer">
                <button type="button" class="secondary" id="post-cancel-btn">Hủy</button>
                <button class="cta-orange" style="padding:0 22px">${p ? 'Cập nhật tin' : 'Đăng tin ngay'}</button>
            </div>
        </div>

        <aside class="publish-aside">
            <div class="publish-aside-card">
                <h3>Hình ảnh đồ vật (AI hỗ trợ)</h3>
                ${p?.images.length ? `<div class="preview" style="margin-bottom:12px">${p.images.map((i) => `<label>${img(p, i)}<span><input name="keep" type="checkbox" value="${i.id}" checked> Giữ ảnh</span></label>`).join('')}</div>` : ''}
                <label class="publish-upload-zone">
                    <div class="publish-upload-icon">${icon('camera', 'ico-md')}</div>
                    <strong>Chọn ảnh đồ vật (tối đa 3 ảnh, 5MB/ảnh)</strong>
                    <small>AI sẽ tự động đối chiếu hình ảnh tương tự.</small>
                    <input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple>
                </label>
                <div class="preview" id="previews" style="margin-top:12px"></div>
                <label style="flex-direction:row;align-items:center;gap:8px;margin-top:12px;font-size:13px"><input type="checkbox" name="useAI" checked> <span>Trích xuất đặc trưng bằng AI</span></label>
                <p id="ai-progress" style="font-size:12px;margin:6px 0 0">Tin nhặt được cần ít nhất 1 ảnh.</p>
            </div>

            <div class="publish-aside-card">
                <h3 class="publish-contact-head">${icon('phone', 'ico-sm')}<span>Thông tin liên hệ</span></h3>
                <p class="publish-contact-sub">Tự điền sẵn từ hồ sơ cá nhân. Bạn có thể chỉnh sửa riêng cho tin này hoặc ẩn đi.</p>
                <div class="publish-contact-fields${initHideContact ? ' is-hidden-contact' : ''}" id="publish-contact-fields">
                    <label>Tên liên hệ<input name="contactName" maxlength="80" value="${esc(initContactName)}" placeholder="Họ tên hoặc biệt danh"></label>
                    <label>Số điện thoại<input name="contactPhone" type="tel" maxlength="30" value="${esc(initContactPhone)}" placeholder="VD: 0912 345 678"></label>
                    <label>Email / Zalo / Liên hệ khác<input name="contactNote" maxlength="160" value="${esc(initContactNote)}" placeholder="VD: email@domain.com hoặc Zalo"></label>
                </div>
                <label class="publish-contact-hide"><input type="checkbox" name="hideContact" id="post-hide-contact" ${initHideContact ? 'checked' : ''}><span>Ẩn thông tin liên hệ trên bài đăng (chỉ nhắn qua FindBack)</span></label>
            </div>
        </aside>
    </form>`;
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

    const typeSelect = root.querySelector('select[name="type"]');
    const rewardWrap = root.querySelector('#publish-reward-wrap');
    const rewardInput = root.querySelector('input[name="hasReward"]');
    if (typeSelect && rewardWrap) {
        const syncRewardVisibility = () => {
            const isFound = typeSelect.value === 'FOUND';
            rewardWrap.hidden = isFound;
            if (isFound && rewardInput) rewardInput.checked = false;
        };
        syncRewardVisibility();
        typeSelect.addEventListener('change', syncRewardVisibility, { signal });
    }

    const hideContactCheck = root.querySelector('#post-hide-contact');
    const contactFields = root.querySelector('#publish-contact-fields');
    if (hideContactCheck && contactFields) {
        const syncContactFields = () => {
            contactFields.classList.toggle('is-hidden-contact', hideContactCheck.checked);
        };
        syncContactFields();
        hideContactCheck.addEventListener('change', syncContactFields, { signal });
    }

    root.__reloadWards = (areaId, wardVal) => {
        hiddenInput.value = wardVal || '';
        searchInput.value = wardVal || '';
        return loadWards(areaId, true);
    };

    if (areaSelect.value) {
        loadWards(areaSelect.value, true);
    }

    return () => {
        delete root.__reloadWards;
        ac.abort();
    };
}
