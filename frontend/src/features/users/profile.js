import { api, get, setUser } from '../../services/api.js';
import { esc } from '../../components/ui.js';
import { icon, initials } from '../../components/icons.js';
import { accountShell } from '../../components/account-shell.js';
import { toast } from '../../components/toast.js';
import { header } from '../../layouts/header.js';

let cachedPresetAvatars = null;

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

export async function profile() {
    const u = await get('/me');
    const userInitials = initials(u?.displayName || u?.username || 'FB');
    const currentAvatar = u?.avatarDataUrl || '';
    const content = `<div class="account-panel">
        <h1>Hồ sơ cá nhân</h1>
        <p class="account-panel-lead">Cập nhật ảnh đại diện và thông tin liên hệ để tăng độ tin cậy khi bàn giao đồ.</p>

        <div class="profile-avatar-card">
            <div class="profile-avatar-box" id="profile-avatar-box">${renderProfileAvatar(u)}</div>
            <div class="profile-avatar-info">
                <strong>Ảnh đại diện</strong>
                <small>Chọn avatar mẫu hoặc tải ảnh JPG, PNG, WebP tối đa 2MB.</small>
            </div>
            <div class="profile-avatar-actions">
                <button type="button" id="profile-avatar-open" class="profile-upload-btn">
                    ${icon('camera', 'ico-xs', '1.8')}
                    <span>Chọn ảnh</span>
                </button>
            </div>
        </div>

        <form class="profile-form-grid" data-form="profile">
            <label>Email<input value="${esc(u.email || '')}" disabled></label>
            <label>Tên hiển thị<input name="displayName" required minlength="2" maxlength="80" value="${esc(u.displayName || '')}"></label>
            <label>Tên đăng nhập<input name="username" minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" value="${esc(u.username || '')}" placeholder="Dùng để đăng nhập thay email"></label>
            <label>Giới tính<select name="gender"><option value="">Chưa chọn</option><option value="MALE"${u.gender === 'MALE' ? ' selected' : ''}>Nam</option><option value="FEMALE"${u.gender === 'FEMALE' ? ' selected' : ''}>Nữ</option><option value="OTHER"${u.gender === 'OTHER' ? ' selected' : ''}>Khác</option></select></label>
            <label>Số điện thoại<input name="phone" type="tel" maxlength="20" value="${esc(u.phone || '')}" placeholder="0912345678"></label>
            <label>Khu vực mặc định<input name="address" maxlength="200" value="${esc(u.address || '')}" placeholder="Quận/Huyện, Tỉnh/Thành phố"></label>
            <div class="profile-form-actions"><button class="primary">Lưu thay đổi</button></div>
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
                        <small>Chọn ảnh mẫu, khôi phục mặc định hoặc tải ảnh từ thiết bị.</small>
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
    </div>`;

    return accountShell('profile', u, content);
}

export function mountProfile(root) {
    const ac = new AbortController();
    const { signal } = ac;
    const openBtn = root.querySelector('#profile-avatar-open');
    const dialog = root.querySelector('#avatar-picker-dialog');
    const closeBtn = root.querySelector('#avatar-picker-close');
    const cancelBtn = root.querySelector('#avatar-picker-cancel');
    const saveBtn = root.querySelector('#avatar-picker-save');
    const fileInput = root.querySelector('#avatar-picker-file');
    const grid = root.querySelector('#avatar-picker-grid');
    const previewBox = root.querySelector('#avatar-picker-preview-box');
    const previewLabel = root.querySelector('#avatar-picker-preview-label');

    if (!dialog || !grid) return () => ac.abort();

    let savedAvatar = dialog.dataset.currentAvatar || '';
    let draftAvatar = savedAvatar;
    let isSaving = false;
    const presetLabelByUrl = new Map();

    const getInitials = () => dialog.dataset.initials || 'FB';

    function indexPresetLabels(items) {
        presetLabelByUrl.clear();
        for (const item of items) {
            if (item?.url && item?.label) {
                presetLabelByUrl.set(item.url, item.label);
            }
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
                savedAvatar = res.data?.avatarDataUrl || '';
                draftAvatar = savedAvatar;
                dialog.dataset.currentAvatar = savedAvatar;
                const box = root.querySelector('#profile-avatar-box');
                const sideBox = root.querySelector('.account-sidebar-avatar');
                const html = renderProfileAvatar(res.data);
                if (box) box.innerHTML = html;
                if (sideBox) sideBox.innerHTML = html;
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
