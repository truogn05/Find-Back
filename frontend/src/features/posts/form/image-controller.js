import { esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { t } from '../../../utils/preferences.js';

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGES = 3;

export function createImageController(refs, signal, onChange) {
    let selectedFiles = [];
    let previewUrls = [];

    const revoke = () => {
        for (const u of previewUrls) URL.revokeObjectURL(u);
        previewUrls = [];
    };
    const renderPreview = () => {
        if (refs.fileInput) {
            const dt = new DataTransfer();
            for (const f of selectedFiles) dt.items.add(f);
            refs.fileInput.files = dt.files;
        }
        revoke();
        if (!refs.previewGrid) return;
        if (!selectedFiles.length) {
            refs.previewGrid.innerHTML = '';
            refs.previewGrid.hidden = true;
            return onChange();
        }
        refs.previewGrid.hidden = false;
        refs.previewGrid.innerHTML = selectedFiles
            .map((file, idx) => {
                const url = URL.createObjectURL(file);
                previewUrls.push(url);
                return `<div class="pf-preview-item"><img src="${url}" alt="${esc(file.name)}"><button type="button" class="pf-preview-rm" data-remove-img="${idx}" aria-label="${esc(t('postForm.removeImgAria'))}">${icon('x', 'ico-xs')}</button></div>`;
            })
            .join('');
        onChange();
    };
    const addFiles = (fileList) => {
        for (const f of [...(fileList || [])]) {
            if (selectedFiles.length >= MAX_IMAGES) break;
            if (!ACCEPTED_TYPES.has(f.type) || f.size > MAX_IMAGE_BYTES) continue;
            selectedFiles.push(f);
        }
        renderPreview();
    };

    refs.fileInput?.addEventListener('change', () => addFiles(refs.fileInput.files), { signal });
    refs.dropzone?.addEventListener('dragover', (ev) => { ev.preventDefault(); refs.dropzone.classList.add('is-dragover'); }, { signal });
    refs.dropzone?.addEventListener('dragleave', () => refs.dropzone.classList.remove('is-dragover'), { signal });
    refs.dropzone?.addEventListener('drop', (ev) => {
        ev.preventDefault();
        refs.dropzone.classList.remove('is-dragover');
        addFiles(ev.dataTransfer?.files);
    }, { signal });
    refs.previewGrid?.addEventListener('click', (ev) => {
        const rm = ev.target.closest('[data-remove-img]');
        if (!rm) return;
        const idx = Number(rm.dataset.removeImg);
        if (Number.isInteger(idx) && idx >= 0 && idx < selectedFiles.length) {
            selectedFiles.splice(idx, 1);
            renderPreview();
        }
    }, { signal });

    return { count: () => selectedFiles.length, revoke };
}
