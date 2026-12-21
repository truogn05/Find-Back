import { get } from '../../../services/api.js';
import { esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { toast } from '../../../components/toast.js';
import { t } from '../../../utils/preferences.js';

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
        ctx2d.drawImage(img, (size - img.width * scale) / 2, (size - img.height * scale) / 2, img.width * scale, img.height * scale);
        return canvas.toDataURL('image/jpeg', 0.85);
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

function buildPresetGrid(presetCache, userInitials) {
    const uploadTile = `<button type="button" class="avatar-picker-tile avatar-picker-upload" data-avatar-action="upload" aria-label="${esc(t('profile.uploadAvatarAria'))}">${icon('upload', 'ico-md', '1.8')}<span>${esc(t('profile.uploadLabel'))}</span></button>`;
    const defaultTile = `<button type="button" class="avatar-picker-tile avatar-picker-default" data-avatar-value="" aria-label="${esc(t('profile.defaultAvatar'))}"><span class="avatar-picker-default-initials">${esc(userInitials)}</span></button>`;
    const presetTiles = presetCache
        .map(
            (it) =>
                `<button type="button" class="avatar-picker-tile" data-avatar-value="${esc(it.url)}" title="${esc(it.label || it.id)}"><img src="${esc(it.url)}" alt="${esc(it.label || '')}" loading="lazy"></button>`
        )
        .join('');
    return uploadTile + defaultTile + presetTiles;
}

export function createPublicAvatarPicker(pageEl, { savedAvatar, userInitials, onApply }) {
    const avatarDlg = pageEl.querySelector('#profile-avatar-picker-dialog');
    const papGrid = pageEl.querySelector('#pap-grid');
    const papPreviewBox = pageEl.querySelector('#pap-preview-box');
    const papPreviewLabel = pageEl.querySelector('#pap-preview-label');
    const papApplyBtn = pageEl.querySelector('#pap-apply');
    const papFile = pageEl.querySelector('#pap-file');

    let appliedAvatar = savedAvatar;
    let pickerDraft = savedAvatar;
    let presetCache = null;
    const presetLabels = new Map();

    const sync = () => {
        if (papPreviewBox) {
            papPreviewBox.innerHTML = pickerDraft
                ? `<img src="${esc(pickerDraft)}" alt="Avatar">`
                : `<span>${esc(userInitials)}</span>`;
        }
        if (papPreviewLabel) {
            papPreviewLabel.textContent = !pickerDraft
                ? t('profile.defaultAvatar')
                : presetLabels.get(pickerDraft) || t('profile.uploadedFromDevice');
        }
        const isUpload = pickerDraft.startsWith('data:image/');
        for (const tile of papGrid?.querySelectorAll('.avatar-picker-tile') || []) {
            const match =
                tile.dataset.avatarAction === 'upload'
                    ? isUpload
                    : (tile.dataset.avatarValue ?? '') === pickerDraft;
            tile.classList.toggle('is-selected', match);
        }
        if (papApplyBtn) papApplyBtn.disabled = pickerDraft === appliedAvatar;
    };

    const open = async () => {
        if (!avatarDlg || !papGrid) return;
        pickerDraft = appliedAvatar;
        if (!presetCache) {
            try {
                const res = await get('/avatars');
                presetCache = Array.isArray(res?.items) ? res.items : [];
                presetLabels.clear();
                for (const it of presetCache) {
                    if (it?.url && it?.label) presetLabels.set(it.url, it.label);
                }
            } catch {
                presetCache = [];
            }
        }
        if (!papGrid.children.length) papGrid.innerHTML = buildPresetGrid(presetCache, userInitials);
        sync();
        avatarDlg.showModal();
    };

    avatarDlg?.addEventListener('click', (e) => {
        if (e.target === avatarDlg) avatarDlg.close();
    });
    papFile?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            toast(t('profile.avatarTooLarge'));
            e.target.value = '';
            return;
        }
        try {
            pickerDraft = await compressAvatar(file);
            sync();
        } catch (err) {
            toast(err.message);
        } finally {
            e.target.value = '';
        }
    });

    return {
        open,
        close: () => avatarDlg?.close(),
        selectTile: (tile) => {
            if (tile.dataset.avatarAction === 'upload') return papFile?.click();
            pickerDraft = tile.dataset.avatarValue ?? '';
            sync();
        },
        apply: () => {
            appliedAvatar = pickerDraft;
            onApply(appliedAvatar);
            avatarDlg?.close();
        },
    };
}
