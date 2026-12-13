import { api, get, setUser } from '../../services/api.js';
import { esc } from '../../components/ui.js';
import { icon, initials } from '../../components/icons.js';
import { accountShell } from '../../components/account-shell.js';
import { toast } from '../../components/toast.js';
import { header } from '../../layouts/header.js';
import { t, writeSettingsCache } from '../../utils/preferences.js';

let cachedPresetAvatars = null;
const wardsByAreaCache = new Map();

function renderAvatarMarkup(avatarUrl, userInitials) {
    if (avatarUrl) return `<img src="${esc(avatarUrl)}" alt="Avatar">`;
    return `<span>${esc(userInitials)}</span>`;
}

function renderProfileAvatar(u) {
    return renderAvatarMarkup(
        u?.avatarDataUrl || '',
        initials(u?.displayName || u?.username || 'FB')
    );
}

function syncSidebarIdentity(u) {
    const html = renderProfileAvatar(u);
    const sideBox = document.querySelector('.account-sidebar-avatar');
    const sideName = document.querySelector('#account-sidebar-name');
    const sideHandle = document.querySelector('#account-sidebar-handle');
    if (sideBox) sideBox.innerHTML = html;
    if (sideName) sideName.textContent = u?.displayName || 'Thành viên FindBack';
    if (sideHandle) {
        const handle = u?.username ? `@${u.username}` : u?.email || '';
        sideHandle.textContent = `${handle} · ${t('verified_badge')}`;
    }
}

function groupedAreaOptions(areas, selectedId) {
    const zones = ['Miền Bắc', 'Miền Trung', 'Miền Nam'];
    const byZone = new Map(zones.map((z) => [z, []]));
    const other = [];
    for (const a of areas || []) {
        if (byZone.has(a.zone)) byZone.get(a.zone).push(a);
        else other.push(a);
    }
    const optionHtml = (a) =>
        `<option value="${esc(a.id)}"${a.id === selectedId ? ' selected' : ''}>${esc(a.name)}</option>`;
    let out = `<option value="">Chưa cập nhật</option>`;
    for (const z of zones) {
        const list = byZone.get(z);
        if (list.length) out += `<optgroup label="${esc(z)}">${list.map(optionHtml).join('')}</optgroup>`;
    }
    if (other.length) out += other.map(optionHtml).join('');
    return out;
}

function renderInfoHtml(u, areas = []) {
    const userInitials = initials(u?.displayName || u?.username || 'FB');
    const currentAvatar = u?.avatarDataUrl || '';
    const today = new Date().toISOString().slice(0, 10);
    return `
        <form id="info-profile-form" class="info-panels-stack">
            <div class="account-panel">
                <h1>${esc(t('info_title'))}</h1>
                <p class="account-panel-lead">${esc(t('info_lead'))}</p>

                <div class="profile-avatar-card">
                    <div class="profile-avatar-box" id="profile-avatar-box">${renderProfileAvatar(u)}</div>
                    <div class="profile-avatar-info">
                        <strong>${esc(t('avatar_title'))}</strong>
                        <small>${esc(t('avatar_hint'))}</small>
                    </div>
                    <div class="profile-avatar-actions">
                        <button type="button" id="profile-avatar-open" class="profile-upload-btn">
                            ${icon('camera', 'ico-xs', '1.8')}
                            <span>${esc(t('avatar_choose'))}</span>
                        </button>
                    </div>
                </div>

                <div class="profile-form-grid">
                    <label>${esc(t('field_display_name'))}<input data-editable name="displayName" required minlength="2" maxlength="80" value="${esc(u.displayName || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập tên hiển thị của bạn" placeholder="Chưa cập nhật" disabled></label>
                    <label>${esc(t('field_username'))}<div class="username-input-wrap"><span class="username-prefix" aria-hidden="true">@</span><input data-editable name="username" minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" value="${esc(u.username || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập tên đăng nhập" placeholder="Chưa cập nhật" disabled></div></label>
                    <label>${esc(t('field_gender'))}<select data-editable name="gender" disabled><option value="" data-view-label="Chưa cập nhật" data-edit-label="Chọn giới tính">Chưa cập nhật</option><option value="MALE"${u.gender === 'MALE' ? ' selected' : ''}>${esc(t('gender_male'))}</option><option value="FEMALE"${u.gender === 'FEMALE' ? ' selected' : ''}>${esc(t('gender_female'))}</option><option value="OTHER"${u.gender === 'OTHER' ? ' selected' : ''}>${esc(t('gender_other'))}</option></select></label>
                    <div>
                        <label>${esc(t('field_birth_date'))}<input data-editable name="birthDate" type="date" max="${today}" value="${esc(u.birthDate || '2000-01-01')}" disabled></label>
                        <label class="info-inline-check"><input data-editable type="checkbox" name="showBirthDate" ${u.showBirthDate !== false ? 'checked' : ''} disabled><span>${esc(t('field_show_birth_date'))}</span></label>
                    </div>
                    <label>${esc(t('field_nationality'))}<input data-editable name="nationality" maxlength="80" value="${esc(u.nationality || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập quốc tịch của bạn" placeholder="Chưa cập nhật" disabled></label>
                    <label>${esc(t('field_hometown'))}<input data-editable name="hometown" maxlength="120" value="${esc(u.hometown || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập quê quán của bạn" placeholder="Chưa cập nhật" disabled></label>
                </div>
            </div>

            <div class="account-panel">
                <h2 style="margin-top:0">${esc(t('info_contact_title'))}</h2>
                <p class="account-panel-lead">${esc(t('info_contact_lead'))}</p>

                <div class="profile-form-grid">
                    <label>${esc(t('field_email'))}<input value="${esc(u.email || '')}" placeholder="Chưa cập nhật" disabled></label>
                    <label>${esc(t('field_phone'))}<input data-editable name="phone" type="tel" maxlength="20" value="${esc(u.phone || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập số điện thoại của bạn" placeholder="Chưa cập nhật" disabled></label>
                    <label>${esc(t('field_province'))}<select data-editable name="provinceId" id="info-province-select" disabled>${groupedAreaOptions(areas, u.provinceId || '')}</select></label>
                    <div class="ward-picker">
                        <label>${esc(t('field_ward'))}<input data-editable type="text" id="info-ward-search" autocomplete="off" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập để tìm Phường / Xã" placeholder="Chưa cập nhật" value="${esc(u.ward || '')}" disabled></label>
                        <input type="hidden" name="ward" id="info-ward-value" value="${esc(u.ward || '')}">
                        <div class="ward-picker-list" id="info-ward-list" hidden role="listbox" aria-label="Danh sách xã phường"></div>
                    </div>
                    <label class="info-full-span"><span>${esc(t('field_address_detail'))} <span class="optional-tag" hidden>${esc(t('optional_tag'))}</span></span><input data-editable name="addressDetail" maxlength="200" value="${esc(u.addressDetail || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập địa chỉ chi tiết của bạn" placeholder="Chưa cập nhật" disabled></label>
                </div>

                <div class="info-actions-bar">
                    <button type="submit" id="info-save-btn" class="primary" hidden disabled>${esc(t('save_changes'))}</button>
                    <button type="button" id="info-edit-toggle" class="primary info-edit-toggle">${esc(t('btn_edit'))}</button>
                </div>
            </div>
        </form>

        <dialog id="avatar-picker-dialog" class="avatar-picker-dialog" data-current-avatar="${esc(currentAvatar)}" data-initials="${esc(userInitials)}">
            <div class="avatar-picker-head">
                <h2>Chọn ảnh đại diện</h2>
                <button type="button" id="avatar-picker-close" class="avatar-picker-close" aria-label="Đóng">
                    ${icon('x', 'ico-sm')}
                </button>
            </div>
            <div class="avatar-picker-body">
                <div class="avatar-picker-preview">
                    <div class="avatar-picker-preview-box" id="avatar-picker-preview-box">${renderAvatarMarkup(currentAvatar, userInitials)}</div>
                    <div class="avatar-picker-preview-meta">
                        <strong id="avatar-picker-preview-label">Ảnh mặc định</strong>
                        <small>Chọn avatar mẫu hoặc tải ảnh từ thiết bị, tối đa 2MB.</small>
                    </div>
                </div>
                <input type="file" id="avatar-picker-file" accept="image/jpeg,image/png,image/webp" hidden>
                <div class="avatar-picker-grid" id="avatar-picker-grid"></div>
            </div>
            <div class="avatar-picker-footer">
                <button type="button" id="avatar-picker-cancel" class="secondary">Hủy</button>
                <button type="button" id="avatar-picker-save" class="primary avatar-picker-save" disabled>Thay đổi</button>
            </div>
        </dialog>
    `;
}

export async function profile() {
    const [u, areas] = await Promise.all([get('/me'), get('/areas').catch(() => [])]);
    return accountShell('info', u, renderInfoHtml(u, areas));
}

export function mountProfile(root, ctx = null) {
    const ac = new AbortController();
    const { signal } = ac;
    const form = root.querySelector('#info-profile-form');
    const editToggleBtn = root.querySelector('#info-edit-toggle');
    const saveInfoBtn = root.querySelector('#info-save-btn');
    const areaSelect = root.querySelector('#info-province-select');
    const wardSearch = root.querySelector('#info-ward-search');
    const wardValue = root.querySelector('#info-ward-value');
    const wardList = root.querySelector('#info-ward-list');

    const openBtn = root.querySelector('#profile-avatar-open');
    const dialog = root.querySelector('#avatar-picker-dialog');
    const closeBtn = root.querySelector('#avatar-picker-close');
    const cancelBtn = root.querySelector('#avatar-picker-cancel');
    const saveBtn = root.querySelector('#avatar-picker-save');
    const fileInput = root.querySelector('#avatar-picker-file');
    const grid = root.querySelector('#avatar-picker-grid');
    const previewBox = root.querySelector('#avatar-picker-preview-box');
    const previewLabel = root.querySelector('#avatar-picker-preview-label');

    let isEditing = false;
    let wards = [];

    function readSnapshot() {
        if (!form) return {};
        return {
            displayName: form.elements.displayName?.value ?? '',
            username: form.elements.username?.value ?? '',
            gender: form.elements.gender?.value ?? '',
            birthDate: form.elements.birthDate?.value ?? '',
            showBirthDate: Boolean(form.elements.showBirthDate?.checked),
            nationality: form.elements.nationality?.value ?? '',
            hometown: form.elements.hometown?.value ?? '',
            phone: form.elements.phone?.value ?? '',
            provinceId: form.elements.provinceId?.value ?? '',
            ward: form.elements.ward?.value ?? '',
            addressDetail: form.elements.addressDetail?.value ?? '',
        };
    }

    let baseline = readSnapshot();

    function isDirty() {
        const cur = readSnapshot();
        return Object.keys(baseline).some((k) => cur[k] !== baseline[k]);
    }

    function applySnapshot(snap) {
        if (!form) return;
        form.elements.displayName.value = snap.displayName;
        form.elements.username.value = snap.username;
        form.elements.gender.value = snap.gender;
        form.elements.birthDate.value = snap.birthDate;
        form.elements.showBirthDate.checked = snap.showBirthDate;
        form.elements.nationality.value = snap.nationality;
        form.elements.hometown.value = snap.hometown;
        form.elements.phone.value = snap.phone;
        form.elements.provinceId.value = snap.provinceId;
        form.elements.ward.value = snap.ward;
        if (wardSearch) wardSearch.value = snap.ward;
        form.elements.addressDetail.value = snap.addressDetail;
    }

    function setEditMode(editing) {
        isEditing = editing;
        if (root) root.dataset.editing = editing ? '1' : '0';
        for (const el of form?.querySelectorAll('[data-editable]') || []) {
            if (el === wardSearch) {
                el.disabled = !editing || !areaSelect?.value;
            } else {
                el.disabled = !editing;
            }
            if (el.dataset.editPh && el.dataset.viewPh) {
                if (el === wardSearch && editing && !areaSelect?.value) {
                    el.placeholder = 'Chọn Tỉnh / Thành phố trước';
                } else if (el === wardSearch && editing && wards.length) {
                    el.placeholder = `Gõ để tìm trong ${wards.length} Xã/Phường…`;
                } else {
                    el.placeholder = editing ? el.dataset.editPh : el.dataset.viewPh;
                }
            }
        }
        const genderBlank = form?.elements.gender?.querySelector('option[value=""]');
        if (genderBlank) {
            genderBlank.textContent = editing ? 'Chọn giới tính' : 'Chưa cập nhật';
        }
        const provBlank = areaSelect?.querySelector('option[value=""]');
        if (provBlank) {
            provBlank.textContent = editing ? '-- Chọn Tỉnh / Thành phố --' : 'Chưa cập nhật';
        }
        for (const tag of form?.querySelectorAll('.optional-tag') || []) {
            tag.hidden = !editing;
        }
        if (wardList) wardList.hidden = true;
        if (editToggleBtn) {
            editToggleBtn.textContent = editing ? t('btn_cancel') : t('btn_edit');
            editToggleBtn.className = `${editing ? 'secondary' : 'primary'} info-edit-toggle`;
        }
        if (saveInfoBtn) {
            saveInfoBtn.hidden = !editing;
            saveInfoBtn.disabled = !editing || !isDirty();
        }
    }

    function renderWardList(query = '') {
        if (!wardList || !wardValue) return;
        const q = query.trim().toLocaleLowerCase('vi');
        const matches = q
            ? wards.filter((w) => w.name.toLocaleLowerCase('vi').includes(q))
            : wards;
        const limited = matches.slice(0, 60);
        if (!limited.length) {
            wardList.innerHTML =
                '<div class="ward-picker-empty">Không tìm thấy Xã/Phường phù hợp.</div>';
        } else {
            wardList.innerHTML = limited
                .map(
                    (w) =>
                        `<button type="button" class="ward-picker-option${w.name === wardValue.value ? ' is-selected' : ''}" data-ward-name="${esc(w.name)}">${esc(w.name)}</button>`
                )
                .join('');
        }
        wardList.hidden = false;
    }

    async function loadWards(areaId, preserveCurrent = false) {
        if (!wardSearch || !wardValue || !wardList) return;
        if (!preserveCurrent) {
            wardValue.value = '';
            wardSearch.value = '';
        }
        wards = [];
        wardList.hidden = true;
        if (!areaId) {
            wardSearch.disabled = true;
            wardSearch.placeholder = isEditing ? 'Chọn Tỉnh / Thành phố trước' : 'Chưa cập nhật';
            return;
        }
        wardSearch.disabled = !isEditing;
        if (isEditing) wardSearch.placeholder = 'Đang tải danh sách Xã/Phường…';
        try {
            let rows = wardsByAreaCache.get(areaId);
            if (!rows) {
                rows = await get(`/areas/${areaId}/wards`);
                wardsByAreaCache.set(areaId, Array.isArray(rows) ? rows : []);
            }
            if (signal.aborted) return;
            wards = wardsByAreaCache.get(areaId) || [];
            wardSearch.disabled = !isEditing;
            wardSearch.placeholder = isEditing
                ? `Gõ để tìm trong ${wards.length} Xã/Phường…`
                : 'Chưa cập nhật';
            if (preserveCurrent && wardValue.value) {
                const valid = wards.some((w) => w.name === wardValue.value);
                if (!valid) {
                    wardValue.value = '';
                    wardSearch.value = '';
                }
            }
        } catch {
            if (!signal.aborted) {
                wardSearch.placeholder = 'Không tải được danh sách Xã/Phường';
            }
        }
    }

    areaSelect?.addEventListener(
        'change',
        async () => {
            await loadWards(areaSelect.value, false);
            if (saveInfoBtn && isEditing) saveInfoBtn.disabled = !isDirty();
        },
        { signal }
    );

    wardSearch?.addEventListener(
        'focus',
        () => {
            if (isEditing && wards.length) renderWardList(wardSearch.value);
        },
        { signal }
    );

    wardSearch?.addEventListener(
        'input',
        () => {
            if (!wardValue) return;
            const exact = wards.find((w) => w.name === wardSearch.value.trim());
            wardValue.value = exact ? exact.name : '';
            if (isEditing && wards.length) renderWardList(wardSearch.value);
            if (saveInfoBtn && isEditing) saveInfoBtn.disabled = !isDirty();
        },
        { signal }
    );

    wardList?.addEventListener(
        'mousedown',
        (ev) => {
            const btn = ev.target.closest('[data-ward-name]');
            if (!btn || !wardValue || !wardSearch) return;
            ev.preventDefault();
            const chosen = btn.dataset.wardName;
            wardValue.value = chosen;
            wardSearch.value = chosen;
            wardList.hidden = true;
            if (saveInfoBtn && isEditing) saveInfoBtn.disabled = !isDirty();
        },
        { signal }
    );

    document.addEventListener(
        'click',
        (ev) => {
            if (wardList && !ev.target.closest('.ward-picker')) wardList.hidden = true;
        },
        { signal }
    );

    if (areaSelect?.value) {
        loadWards(areaSelect.value, true);
    }

    editToggleBtn?.addEventListener(
        'click',
        async () => {
            if (isEditing) {
                applySnapshot(baseline);
                if (areaSelect?.value) await loadWards(areaSelect.value, true);
                setEditMode(false);
            } else {
                setEditMode(true);
                form?.elements.displayName?.focus();
            }
        },
        { signal }
    );

    form?.addEventListener(
        'input',
        () => {
            if (saveInfoBtn && isEditing) saveInfoBtn.disabled = !isDirty();
        },
        { signal }
    );
    form?.addEventListener(
        'change',
        () => {
            if (saveInfoBtn && isEditing) saveInfoBtn.disabled = !isDirty();
        },
        { signal }
    );

    form?.addEventListener(
        'submit',
        async (ev) => {
            ev.preventDefault();
            if (!isEditing || saveInfoBtn?.disabled) return;
            const wardText = wardSearch?.value.trim() || '';
            if (wardText && !wardValue?.value) {
                toast('Vui lòng chọn Phường/Xã hợp lệ từ danh sách gợi ý.');
                wardSearch?.focus();
                return;
            }
            saveInfoBtn.disabled = true;
            try {
                const payload = readSnapshot();
                const res = await api('/me', 'PATCH', payload);
                setUser(res.data);
                if (ctx) ctx.user = res.data;
                writeSettingsCache(res.data?.id, { me: res.data });
                if (dialog) {
                    dialog.dataset.initials = initials(
                        res.data?.displayName || res.data?.username || 'FB'
                    );
                }
                syncSidebarIdentity(res.data);
                header();
                baseline = {
                    displayName: res.data.displayName || '',
                    username: res.data.username || '',
                    gender: res.data.gender || '',
                    birthDate: res.data.birthDate || '',
                    showBirthDate: res.data.showBirthDate !== false,
                    nationality: res.data.nationality || '',
                    hometown: res.data.hometown || '',
                    phone: res.data.phone || '',
                    provinceId: res.data.provinceId || '',
                    ward: res.data.ward || '',
                    addressDetail: res.data.addressDetail || '',
                };
                applySnapshot(baseline);
                setEditMode(false);
                toast('Đã lưu thông tin cá nhân.');
            } catch (err) {
                toast(err.message);
                saveInfoBtn.disabled = !isDirty();
            }
        },
        { signal }
    );

    if (!dialog || !grid) return () => ac.abort();

    let savedAvatar = dialog.dataset.currentAvatar || '';
    let draftAvatar = savedAvatar;
    let isSaving = false;
    const presetLabelByUrl = new Map();

    const getInitials = () => dialog.dataset.initials || 'FB';

    function indexPresetLabels(items) {
        presetLabelByUrl.clear();
        for (const item of items) {
            if (item?.url && item?.label) presetLabelByUrl.set(item.url, item.label);
        }
    }

    function renderGrid(items) {
        const uploadTile = `<button type="button" class="avatar-picker-tile avatar-picker-upload" data-avatar-action="upload" aria-label="Tải ảnh lên">
            ${icon('upload', 'ico-md', '1.8')}
            <span>Tải ảnh</span>
        </button>`;
        const defaultTile = `<button type="button" class="avatar-picker-tile avatar-picker-default" data-avatar-value="" aria-label="Ảnh mặc định">
            <span class="avatar-picker-default-initials">${esc(getInitials())}</span>
        </button>`;
        const presetTiles = items
            .map((item) => {
                const label = item.label || item.id;
                return `<button type="button" class="avatar-picker-tile" data-avatar-value="${esc(item.url)}" title="${esc(label)}" aria-label="${esc(label)}">
                    <img src="${esc(item.url)}" alt="${esc(label)}" loading="lazy">
                </button>`;
            })
            .join('');
        grid.innerHTML = uploadTile + defaultTile + presetTiles;
    }

    function syncPickerState() {
        if (previewBox) previewBox.innerHTML = renderAvatarMarkup(draftAvatar, getInitials());
        if (previewLabel) {
            if (!draftAvatar) {
                previewLabel.textContent = 'Ảnh mặc định';
            } else if (presetLabelByUrl.has(draftAvatar)) {
                previewLabel.textContent = presetLabelByUrl.get(draftAvatar);
            } else {
                previewLabel.textContent = 'Ảnh tải lên từ thiết bị';
            }
        }
        const isUploadedDraft = draftAvatar.startsWith('data:image/');
        for (const tile of grid.querySelectorAll('.avatar-picker-tile')) {
            if (tile.dataset.avatarAction === 'upload') {
                tile.classList.toggle('is-selected', isUploadedDraft);
            } else {
                tile.classList.toggle('is-selected', (tile.dataset.avatarValue ?? '') === draftAvatar);
            }
        }
        if (saveBtn) {
            saveBtn.disabled = isSaving || draftAvatar === savedAvatar;
            saveBtn.textContent = isSaving ? 'Đang lưu…' : 'Thay đổi';
        }
    }

    async function loadPresets() {
        if (!cachedPresetAvatars) {
            const res = await get('/avatars');
            cachedPresetAvatars = Array.isArray(res?.items) ? res.items : [];
        }
        indexPresetLabels(cachedPresetAvatars);
        return cachedPresetAvatars;
    }

    async function openPicker() {
        draftAvatar = savedAvatar;
        try {
            const items = await loadPresets();
            if (!grid.children.length) renderGrid(items);
        } catch (err) {
            if (!grid.children.length) renderGrid([]);
            toast(err.message);
        }
        syncPickerState();
        if (!dialog.open) dialog.showModal();
    }

    function closePicker() {
        if (isSaving) return;
        draftAvatar = savedAvatar;
        if (dialog.open) dialog.close();
    }

    async function compressAvatar(file) {
        const objectUrl = URL.createObjectURL(file);
        try {
            const img = await new Promise((resolve, reject) => {
                const el = new Image();
                el.onload = () => resolve(el);
                el.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
                el.src = objectUrl;
            });
            const size = 256;
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx2d = canvas.getContext('2d');
            const scale = Math.max(size / img.width, size / img.height);
            const w = img.width * scale;
            const h = img.height * scale;
            ctx2d.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
            return canvas.toDataURL('image/jpeg', 0.85);
        } finally {
            URL.revokeObjectURL(objectUrl);
        }
    }

    openBtn?.addEventListener('click', openPicker, { signal });
    closeBtn?.addEventListener('click', closePicker, { signal });
    cancelBtn?.addEventListener('click', closePicker, { signal });

    dialog.addEventListener(
        'click',
        (ev) => {
            if (ev.target === dialog) closePicker();
        },
        { signal }
    );
    dialog.addEventListener(
        'cancel',
        (ev) => {
            if (ev.target !== dialog) return;
            ev.preventDefault();
            closePicker();
        },
        { signal }
    );

    fileInput?.addEventListener(
        'cancel',
        (ev) => {
            ev.stopPropagation();
        },
        { signal }
    );

    grid.addEventListener(
        'click',
        (ev) => {
            const tile = ev.target.closest('.avatar-picker-tile');
            if (!tile) return;
            if (tile.dataset.avatarAction === 'upload') {
                fileInput?.click();
                return;
            }
            draftAvatar = tile.dataset.avatarValue ?? '';
            syncPickerState();
        },
        { signal }
    );

    fileInput?.addEventListener(
        'change',
        async () => {
            const file = fileInput.files?.[0];
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) {
                toast('Ảnh đại diện tối đa 2MB.');
                fileInput.value = '';
                return;
            }
            try {
                draftAvatar = await compressAvatar(file);
                syncPickerState();
            } catch (err) {
                toast(err.message);
            } finally {
                fileInput.value = '';
            }
        },
        { signal }
    );

    saveBtn?.addEventListener(
        'click',
        async () => {
            if (isSaving || draftAvatar === savedAvatar) return;
            isSaving = true;
            syncPickerState();
            try {
                const res = await api('/me', 'PATCH', { avatarDataUrl: draftAvatar });
                setUser(res.data);
                if (ctx) ctx.user = res.data;
                writeSettingsCache(res.data?.id, { me: res.data });
                savedAvatar = res.data?.avatarDataUrl || '';
                draftAvatar = savedAvatar;
                dialog.dataset.currentAvatar = savedAvatar;
                const box = root.querySelector('#profile-avatar-box');
                if (box) box.innerHTML = renderProfileAvatar(res.data);
                syncSidebarIdentity(res.data);
                header();
                toast(
                    savedAvatar
                        ? 'Đã cập nhật ảnh đại diện.'
                        : 'Đã khôi phục ảnh đại diện mặc định.'
                );
                if (dialog.open) dialog.close();
            } catch (err) {
                toast(err.message);
            } finally {
                isSaving = false;
                syncPickerState();
            }
        },
        { signal }
    );

    return () => ac.abort();
}

export async function mountInfoPanel(panelRoot, ctx, initialData = null) {
    const u = initialData?.me || (await get('/me'));
    const areas = initialData?.areas || (await get('/areas').catch(() => []));
    panelRoot.innerHTML = renderInfoHtml(u, areas);
    return mountProfile(panelRoot, ctx);
}
