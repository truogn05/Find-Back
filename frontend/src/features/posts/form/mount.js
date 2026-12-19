import { mountWardPicker } from '../../../components/ward-picker.js';
import { createImageController, MAX_IMAGES } from './image-controller.js';

function queryPostFormRefs(root, form) {
    return {
        areaSelect: root.querySelector('#post-area-select'),
        searchInput: root.querySelector('#ward-search'),
        hiddenWardInput: root.querySelector('#ward-value'),
        listEl: root.querySelector('#ward-picker-list'),
        typeInput: form.querySelector('#pf-type-input'),
        typeCardsWrap: form.querySelector('.pf-type-grid'),
        typeButtons: [...form.querySelectorAll('[data-type-choice]')],
        rewardWrap: form.querySelector('#publish-reward-wrap'),
        rewardInput: form.querySelector('#pf-reward-check'),
        rewardStatus: form.querySelector('#pf-reward-status'),
        categoryInput: form.querySelector('#pf-category-input'),
        catButtons: [...form.querySelectorAll('[data-cat-id]')],
        titleInput: form.querySelector('#pf-title-input'),
        titleCount: form.querySelector('#pf-title-count'),
        descInput: form.querySelector('#pf-desc-input'),
        hideContactCheck: form.querySelector('#post-hide-contact'),
        contactFields: form.querySelector('#publish-contact-fields'),
        mapAreaLabel: form.querySelector('#pf-map-area-label'),
        latInput: form.querySelector('[name=lat]'),
        lngInput: form.querySelector('[name=lng]'),
        dropzone: form.querySelector('#pf-dropzone'),
        fileInput: form.querySelector('#pf-images-input'),
        previewGrid: form.querySelector('#pf-image-previews'),
        photoCountEl: form.querySelector('#pf-photo-count'),
        photoHintEl: form.querySelector('#pf-photo-hint'),
        keepChecks: [...form.querySelectorAll('input[name="keep"]')],
        progressPct: form.querySelector('#pf-progress-pct'),
        progressBar: form.querySelector('#pf-progress-bar'),
        progressHint: form.querySelector('#pf-progress-hint'),
    };
}

function updateProgress(refs, addedCount) {
    const kept = refs.keepChecks.filter((c) => c.checked).length;
    const totalPhotos = Math.min(MAX_IMAGES, kept + addedCount);
    if (refs.photoCountEl) refs.photoCountEl.textContent = `${totalPhotos} / ${MAX_IMAGES} ảnh`;
    if (refs.titleCount && refs.titleInput) refs.titleCount.textContent = `${refs.titleInput.value.length} / 120`;
    let score = 15;
    if (refs.categoryInput?.value) score += 15;
    if ((refs.titleInput?.value.trim().length || 0) >= 5) score += 20;
    if ((refs.descInput?.value.trim().length || 0) >= 15) score += 15;
    if (refs.areaSelect.value) score += refs.hiddenWardInput.value.trim() ? 15 : 10;
    if (refs.latInput?.value && refs.lngInput?.value) score += 10;
    if (totalPhotos > 0) score += 10;
    if (refs.progressPct) refs.progressPct.textContent = `${score}%`;
    if (refs.progressBar) refs.progressBar.style.width = `${score}%`;
    if (refs.progressHint) {
        refs.progressHint.textContent =
            score >= 85
                ? 'Tuyệt vời! Tin đăng đã đầy đủ thông tin để AI đối chiếu chính xác.'
                : 'Bổ sung đầy đủ danh mục, khu vực, ảnh hoặc ghim bản đồ để tìm lại nhanh hơn.';
    }
}

function createSyncHelpers(root, refs, getCount) {
    const getProvinceName = () => {
        const opt = refs.areaSelect.selectedOptions?.[0];
        return opt && refs.areaSelect.value ? opt.textContent.trim() : '';
    };
    const syncRewardVisual = () => {
        const active = Boolean(refs.rewardInput?.checked);
        refs.rewardWrap?.classList.toggle('is-checked', active);
        if (refs.rewardStatus) refs.rewardStatus.textContent = active ? 'Có hậu tạ' : 'Không hậu tạ';
    };
    const syncTypeAndReward = () => {
        const typeVal = refs.typeInput?.value === 'FOUND' ? 'FOUND' : 'LOST';
        for (const btn of refs.typeButtons) {
            const c = btn.dataset.typeChoice;
            btn.classList.toggle('is-active-lost', c === 'LOST' && typeVal === 'LOST');
            btn.classList.toggle('is-active-found', c === 'FOUND' && typeVal === 'FOUND');
        }
        if (typeVal === 'FOUND' && refs.searchInput.value.trim() === 'Không rõ' && !refs.hiddenWardInput.value) {
            refs.searchInput.value = '';
        }
        if (refs.rewardWrap) {
            refs.rewardWrap.hidden = typeVal === 'FOUND';
            if (typeVal === 'FOUND' && refs.rewardInput) refs.rewardInput.checked = false;
            syncRewardVisual();
        }
        if (refs.photoHintEl) {
            refs.photoHintEl.classList.toggle('is-required', typeVal === 'FOUND');
            refs.photoHintEl.textContent =
                typeVal === 'FOUND'
                    ? 'Bắt buộc có ít nhất 1 ảnh chụp món đồ nhặt được.'
                    : 'Khuyên dùng ít nhất 1 ảnh rõ đồ vật để AI tự động tìm đối ứng.';
        }
        root.__refreshPinAppearance?.();
    };
    return {
        getProvinceName,
        syncAreaLabel: () => {
            if (!refs.mapAreaLabel) return;
            const text = [refs.hiddenWardInput.value.trim(), getProvinceName()].filter(Boolean).join(', ');
            refs.mapAreaLabel.textContent = text || 'Chọn Tỉnh / Thành phố trước để mở bản đồ';
        },
        syncRewardVisual,
        syncTypeAndReward,
        syncCategoryPills: () => {
            const val = refs.categoryInput?.value || '';
            for (const btn of refs.catButtons) btn.classList.toggle('is-active', btn.dataset.catId === val);
        },
        syncContactFields: () => {
            if (refs.contactFields && refs.hideContactCheck) {
                refs.contactFields.classList.toggle('is-hidden-contact', refs.hideContactCheck.checked);
            }
        },
        syncProgress: () => updateProgress(refs, getCount()),
    };
}

function bindFieldListeners(form, refs, sync, signal) {
    for (const btn of refs.typeButtons) {
        btn.addEventListener('click', () => {
            if (refs.typeCardsWrap?.dataset.typeLocked === '1' || btn.disabled) return;
            if (refs.typeInput) refs.typeInput.value = btn.dataset.typeChoice;
            sync.syncTypeAndReward();
            sync.syncProgress();
        }, { signal });
    }
    refs.rewardInput?.addEventListener('change', sync.syncRewardVisual, { signal });
    for (const btn of refs.catButtons) {
        btn.addEventListener('click', () => {
            if (refs.categoryInput) refs.categoryInput.value = btn.dataset.catId;
            sync.syncCategoryPills();
            sync.syncProgress();
        }, { signal });
    }
    for (const chip of form.querySelectorAll('[data-append-hint]')) {
        chip.addEventListener('click', () => {
            if (!refs.descInput) return;
            const snippet = chip.dataset.appendHint || '';
            refs.descInput.value = refs.descInput.value ? `${refs.descInput.value}\n${snippet}` : snippet;
            refs.descInput.focus();
            sync.syncProgress();
        }, { signal });
    }
    refs.titleInput?.addEventListener('input', sync.syncProgress, { signal });
    refs.descInput?.addEventListener('input', sync.syncProgress, { signal });
    for (const chk of refs.keepChecks) chk.addEventListener('change', sync.syncProgress, { signal });
    refs.hideContactCheck?.addEventListener('change', sync.syncContactFields, { signal });
}

export function mountPostForm(root) {
    const form = root.querySelector('[data-form="post"]');
    if (!form) return () => {};
    const refs = queryPostFormRefs(root, form);
    if (!refs.areaSelect || !refs.searchInput || !refs.hiddenWardInput || !refs.listEl) return () => {};

    const ac = new AbortController();
    const { signal } = ac;
    let images;
    const sync = createSyncHelpers(root, refs, () => images?.count() || 0);
    images = createImageController(refs, signal, sync.syncProgress);
    bindFieldListeners(form, refs, sync, signal);

    let lastWard = refs.hiddenWardInput.value;
    const picker = mountWardPicker({
        areaSelect: refs.areaSelect,
        wardSearch: refs.searchInput,
        wardValue: refs.hiddenWardInput,
        wardList: refs.listEl,
        signal,
        allowUnknown: () => refs.typeInput?.value === 'LOST',
        emptyPlaceholder: 'Chọn Tỉnh/Thành trước, sau đó gõ để tìm…',
        onLoaded: () => { sync.syncAreaLabel(); sync.syncProgress(); },
        onWardChange: (ward) => {
            sync.syncAreaLabel();
            sync.syncProgress();
            if (ward && ward !== lastWard) root.__panMapToArea?.(sync.getProvinceName(), ward);
            lastWard = ward;
        },
    });
    refs.areaSelect.addEventListener('change', () => {
        lastWard = '';
        if (!refs.areaSelect.value) root.__setMapOpen?.(false);
        root.__panMapToArea?.(sync.getProvinceName(), '');
    }, { signal });

    root.__syncPostFormUI = () => {
        sync.syncTypeAndReward();
        sync.syncCategoryPills();
        sync.syncContactFields();
        sync.syncAreaLabel();
        sync.syncProgress();
    };
    root.__reloadWards = (areaId, wardVal) => {
        refs.hiddenWardInput.value = wardVal || '';
        refs.searchInput.value = wardVal || '';
        lastWard = wardVal || '';
        return picker.loadWards(areaId, true);
    };
    root.__syncPostFormUI();
    if (refs.areaSelect.value) picker.loadWards(refs.areaSelect.value, true);

    return () => {
        images.revoke();
        delete root.__reloadWards;
        delete root.__syncPostFormUI;
        ac.abort();
    };
}
