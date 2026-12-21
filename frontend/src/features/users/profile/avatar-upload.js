import { api, get, setUser } from '../../../services/api.js';
import { esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { toast } from '../../../components/toast.js';
import { header } from '../../../layouts/header.js';
import { t, writeSettingsCache } from '../../../utils/preferences.js';
import {
    renderAvatarMarkup,
    renderProfileAvatar,
    syncSidebarIdentity,
} from './info-view.js';

let cachedPresetAvatars = null;

async function compressAvatar(file) {
    const objectUrl = URL.createObjectURL(file);
    try {
        const img = await new Promise((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error(t('profile.avatarReadError')));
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

function buildAvatarGridHtml(items, userInitials) {
    const uploadTile = `<button type="button" class="avatar-picker-tile avatar-picker-upload" data-avatar-action="upload" aria-label="${esc(t('profile.uploadAvatarAria'))}">${icon('upload', 'ico-md', '1.8')}<span>${esc(t('profile.uploadLabel'))}</span></button>`;
    const defaultTile = `<button type="button" class="avatar-picker-tile avatar-picker-default" data-avatar-value="" aria-label="${esc(t('profile.defaultAvatar'))}"><span class="avatar-picker-default-initials">${esc(userInitials)}</span></button>`;
    const presetTiles = items
        .map((item) => {
            const label = item.label || item.id;
            return `<button type="button" class="avatar-picker-tile" data-avatar-value="${esc(item.url)}" title="${esc(label)}" aria-label="${esc(label)}"><img src="${esc(item.url)}" alt="${esc(label)}" loading="lazy"></button>`;
        })
        .join('');
    return uploadTile + defaultTile + presetTiles;
}

export function mountAvatarPicker(root, ctx, signal) {
    const openBtn = root.querySelector('#profile-avatar-open');
    const dialog = root.querySelector('#avatar-picker-dialog');
    const closeBtn = root.querySelector('#avatar-picker-close');
    const cancelBtn = root.querySelector('#avatar-picker-cancel');
    const saveBtn = root.querySelector('#avatar-picker-save');
    const fileInput = root.querySelector('#avatar-picker-file');
    const grid = root.querySelector('#avatar-picker-grid');
    const previewBox = root.querySelector('#avatar-picker-preview-box');
    const previewLabel = root.querySelector('#avatar-picker-preview-label');
    if (!dialog || !grid) return;

    let savedAvatar = dialog.dataset.currentAvatar || '';
    let draftAvatar = savedAvatar;
    let isSaving = false;
    const presetLabels = new Map();
    const getInitials = () => dialog.dataset.initials || 'FB';

    const syncState = () => {
        if (previewBox) previewBox.innerHTML = renderAvatarMarkup(draftAvatar, getInitials());
        if (previewLabel) {
            previewLabel.textContent = !draftAvatar
                ? t('profile.defaultAvatar')
                : presetLabels.get(draftAvatar) || t('profile.uploadedFromDevice');
        }
        const isUpload = draftAvatar.startsWith('data:image/');
        for (const tile of grid.querySelectorAll('.avatar-picker-tile')) {
            const match =
                tile.dataset.avatarAction === 'upload'
                    ? isUpload
                    : (tile.dataset.avatarValue ?? '') === draftAvatar;
            tile.classList.toggle('is-selected', match);
        }
        if (saveBtn) {
            saveBtn.disabled = isSaving || draftAvatar === savedAvatar;
            saveBtn.textContent = isSaving ? t('profile.saving') : t('profile.applyChange');
        }
    };

    const openPicker = async () => {
        draftAvatar = savedAvatar;
        try {
            if (!cachedPresetAvatars) {
                const res = await get('/avatars');
                cachedPresetAvatars = Array.isArray(res?.items) ? res.items : [];
            }
            presetLabels.clear();
            for (const item of cachedPresetAvatars) {
                if (item?.url && item?.label) presetLabels.set(item.url, item.label);
            }
            if (!grid.children.length) grid.innerHTML = buildAvatarGridHtml(cachedPresetAvatars, getInitials());
        } catch (err) {
            if (!grid.children.length) grid.innerHTML = buildAvatarGridHtml([], getInitials());
            toast(err.message);
        }
        syncState();
        if (!dialog.open) dialog.showModal();
    };

    const closePicker = () => {
        if (isSaving) return;
        draftAvatar = savedAvatar;
        if (dialog.open) dialog.close();
    };

    openBtn?.addEventListener('click', openPicker, { signal });
    closeBtn?.addEventListener('click', closePicker, { signal });
    cancelBtn?.addEventListener('click', closePicker, { signal });
    dialog.addEventListener('click', (ev) => ev.target === dialog && closePicker(), { signal });
    dialog.addEventListener(
        'cancel',
        (ev) => {
            if (ev.target !== dialog) return;
            ev.preventDefault();
            closePicker();
        },
        { signal }
    );
    fileInput?.addEventListener('cancel', (ev) => ev.stopPropagation(), { signal });
    grid.addEventListener(
        'click',
        (ev) => {
            const tile = ev.target.closest('.avatar-picker-tile');
            if (!tile) return;
            if (tile.dataset.avatarAction === 'upload') return fileInput?.click();
            draftAvatar = tile.dataset.avatarValue ?? '';
            syncState();
        },
        { signal }
    );
    fileInput?.addEventListener(
        'change',
        async () => {
            const file = fileInput.files?.[0];
            if (!file) return;
            if (file.size > 2 * 1024 * 1024) {
                toast(t('profile.avatarTooLarge'));
                fileInput.value = '';
                return;
            }
            try {
                draftAvatar = await compressAvatar(file);
                syncState();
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
            syncState();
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
                toast(savedAvatar ? t('profile.avatarUpdated') : t('profile.avatarReset'));
                if (dialog.open) dialog.close();
            } catch (err) {
                toast(err.message);
            } finally {
                isSaving = false;
                syncState();
            }
        },
        { signal }
    );
}
