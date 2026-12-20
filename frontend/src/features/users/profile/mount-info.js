import { api, setUser } from '../../../services/api.js';
import { initials } from '../../../components/icons.js';
import { mountWardPicker } from '../../../components/ward-picker.js';
import { toast } from '../../../components/toast.js';
import { header } from '../../../layouts/header.js';
import { t, writeSettingsCache } from '../../../utils/preferences.js';
import { syncSidebarIdentity } from './info-view.js';
import { mountAvatarPicker } from './avatar-upload.js';

function readFormSnapshot(form) {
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

function applyFormSnapshot(form, wardSearch, snap) {
    if (!form) return;
    for (const key of Object.keys(snap)) {
        if (key === 'showBirthDate') form.elements[key].checked = snap[key];
        else form.elements[key].value = snap[key];
    }
    if (wardSearch) wardSearch.value = snap.ward;
}

function updateEditModeUi({ root, form, areaSelect, wardSearch, editToggleBtn, saveInfoBtn, editing, isDirty, picker }) {
    if (root) root.dataset.editing = editing ? '1' : '0';
    for (const el of form?.querySelectorAll('[data-editable]') || []) {
        el.disabled = el === wardSearch ? !editing || !areaSelect?.value : !editing;
        if (el !== wardSearch && el.dataset.editPh && el.dataset.viewPh) {
            el.placeholder = editing ? el.dataset.editPh : el.dataset.viewPh;
        }
    }
    const genderBlank = form?.elements.gender?.querySelector('option[value=""]');
    if (genderBlank) genderBlank.textContent = editing ? t('settings.selectGender') : t('common.notUpdated');
    const provBlank = areaSelect?.querySelector('option[value=""]');
    if (provBlank) provBlank.textContent = editing ? t('settings.selectProvince') : t('common.notUpdated');
    for (const tag of form?.querySelectorAll('.optional-tag') || []) tag.hidden = !editing;
    picker.close();
    picker.syncPlaceholder();
    if (editToggleBtn) {
        editToggleBtn.textContent = editing ? t('common.cancel') : t('common.edit');
        editToggleBtn.className = `${editing ? 'secondary' : 'primary'} info-edit-toggle`;
    }
    if (saveInfoBtn) {
        saveInfoBtn.hidden = !editing;
        saveInfoBtn.disabled = !editing || !isDirty();
    }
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
    const dialog = root.querySelector('#avatar-picker-dialog');

    let isEditing = false;
    let baseline = readFormSnapshot(form);
    const isDirty = () => {
        const cur = readFormSnapshot(form);
        return Object.keys(baseline).some((k) => cur[k] !== baseline[k]);
    };
    const syncDirty = () => {
        if (saveInfoBtn && isEditing) saveInfoBtn.disabled = !isDirty();
    };

    const picker = mountWardPicker({
        areaSelect,
        wardSearch,
        wardValue,
        wardList,
        signal,
        isEditable: () => isEditing,
        onWardChange: syncDirty,
    });
    const setEditMode = (editing) => {
        isEditing = editing;
        updateEditModeUi({ root, form, areaSelect, wardSearch, editToggleBtn, saveInfoBtn, editing, isDirty, picker });
    };

    if (areaSelect?.value) picker.loadWards(areaSelect.value, true);

    editToggleBtn?.addEventListener(
        'click',
        async () => {
            if (isEditing) {
                applyFormSnapshot(form, wardSearch, baseline);
                if (areaSelect?.value) await picker.loadWards(areaSelect.value, true);
                setEditMode(false);
            } else {
                setEditMode(true);
                form?.elements.displayName?.focus();
            }
        },
        { signal }
    );
    form?.addEventListener('input', syncDirty, { signal });
    form?.addEventListener('change', syncDirty, { signal });
    form?.addEventListener(
        'submit',
        async (ev) => {
            ev.preventDefault();
            if (!isEditing || saveInfoBtn?.disabled) return;
            if ((wardSearch?.value.trim() || '') && !wardValue?.value) {
                toast(t('settings.invalidWardToast'));
                return wardSearch?.focus();
            }
            saveInfoBtn.disabled = true;
            try {
                const res = await api('/me', 'PATCH', readFormSnapshot(form));
                setUser(res.data);
                if (ctx) ctx.user = res.data;
                writeSettingsCache(res.data?.id, { me: res.data });
                if (dialog) dialog.dataset.initials = initials(res.data?.displayName || res.data?.username || 'FB');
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
                applyFormSnapshot(form, wardSearch, baseline);
                setEditMode(false);
                toast(t('settings.infoSavedToast'));
            } catch (err) {
                toast(err.message);
                saveInfoBtn.disabled = !isDirty();
            }
        },
        { signal }
    );

    mountAvatarPicker(root, ctx, signal);
    return () => ac.abort();
}
