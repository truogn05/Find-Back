import { esc } from '../../../components/ui.js';
import { icon, initials } from '../../../components/icons.js';
import { groupedAreaOptions } from '../../../components/ward-picker.js';
import { t } from '../../../utils/preferences.js';

export function renderAvatarMarkup(avatarUrl, userInitials) {
    if (avatarUrl) return `<img src="${esc(avatarUrl)}" alt="${esc(t('common.avatarAlt'))}">`;
    return `<span>${esc(userInitials)}</span>`;
}

export function renderProfileAvatar(u) {
    return renderAvatarMarkup(
        u?.avatarDataUrl || '',
        initials(u?.displayName || u?.username || 'FB')
    );
}

export function syncSidebarIdentity(u) {
    const sideBox = document.querySelector('.account-sidebar-avatar');
    const sideName = document.querySelector('#account-sidebar-name');
    const sideHandle = document.querySelector('#account-sidebar-handle');
    if (sideBox) sideBox.innerHTML = renderProfileAvatar(u);
    if (sideName) sideName.textContent = u?.displayName || t('common.memberFindBack');
    if (sideHandle) {
        const handle = u?.username ? `@${u.username}` : u?.email || '';
        sideHandle.textContent = `${handle} · ${t('settings.verifiedBadge')}`;
    }
}

function renderPersonalPanel(u, today) {
    const sel = (val) => (u.gender === val ? ' selected' : '');
    const showBirth = u.showBirthDate !== false ? 'checked' : '';
    const notUp = esc(t('common.notUpdated'));
    return `<div class="account-panel">
        <h1>${esc(t('settings.infoTitle'))}</h1>
        <p class="account-panel-lead">${esc(t('settings.infoLead'))}</p>
        <div class="profile-avatar-card">
            <div class="profile-avatar-box" id="profile-avatar-box">${renderProfileAvatar(u)}</div>
            <div class="profile-avatar-info">
                <strong>${esc(t('settings.avatarTitle'))}</strong>
                <small>${esc(t('settings.avatarHint'))}</small>
            </div>
            <div class="profile-avatar-actions">
                <button type="button" id="profile-avatar-open" class="profile-upload-btn">
                    ${icon('camera', 'ico-xs', '1.8')}<span>${esc(t('settings.avatarChoose'))}</span>
                </button>
            </div>
        </div>
        <div class="profile-form-grid">
            <label>${esc(t('settings.fieldDisplayName'))}<input data-editable name="displayName" required minlength="2" maxlength="80" value="${esc(u.displayName || '')}" data-view-ph="${notUp}" data-edit-ph="${esc(t('settings.fieldDisplayNamePh'))}" placeholder="${notUp}" disabled></label>
            <label>${esc(t('settings.fieldUsername'))}<div class="username-input-wrap"><span class="username-prefix" aria-hidden="true">@</span><input data-editable name="username" minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" value="${esc(u.username || '')}" data-view-ph="${notUp}" data-edit-ph="${esc(t('settings.fieldUsernamePh'))}" placeholder="${notUp}" disabled></div></label>
            <label>${esc(t('settings.fieldGender'))}<select data-editable name="gender" disabled><option value="" data-view-label="${notUp}" data-edit-label="${esc(t('settings.selectGender'))}">${notUp}</option><option value="MALE"${sel('MALE')}>${esc(t('settings.genderMale'))}</option><option value="FEMALE"${sel('FEMALE')}>${esc(t('settings.genderFemale'))}</option><option value="OTHER"${sel('OTHER')}>${esc(t('settings.genderOther'))}</option></select></label>
            <div>
                <label>${esc(t('settings.fieldBirthDate'))}<input data-editable name="birthDate" type="date" max="${today}" value="${esc(u.birthDate || '2000-01-01')}" disabled></label>
                <label class="info-inline-check"><input data-editable type="checkbox" name="showBirthDate" ${showBirth} disabled><span>${esc(t('settings.fieldShowBirthDate'))}</span></label>
            </div>
            <label>${esc(t('settings.fieldNationality'))}<input data-editable name="nationality" maxlength="80" value="${esc(u.nationality || '')}" data-view-ph="${notUp}" data-edit-ph="${esc(t('settings.fieldNationalityPh'))}" placeholder="${notUp}" disabled></label>
            <label>${esc(t('settings.fieldHometown'))}<input data-editable name="hometown" maxlength="120" value="${esc(u.hometown || '')}" data-view-ph="${notUp}" data-edit-ph="${esc(t('settings.fieldHometownPh'))}" placeholder="${notUp}" disabled></label>
        </div>
    </div>`;
}

function renderContactPanel(u, areas) {
    const notUp = esc(t('common.notUpdated'));
    return `<div class="account-panel">
        <h2 class="info-panel-title">${esc(t('settings.infoContactTitle'))}</h2>
        <p class="account-panel-lead">${esc(t('settings.infoContactLead'))}</p>
        <div class="profile-form-grid">
            <label>${esc(t('settings.fieldEmail'))}<input value="${esc(u.email || '')}" placeholder="${notUp}" disabled></label>
            <label>${esc(t('settings.fieldPhone'))}<input data-editable name="phone" type="tel" maxlength="20" value="${esc(u.phone || '')}" data-view-ph="${notUp}" data-edit-ph="${esc(t('settings.fieldPhonePh'))}" placeholder="${notUp}" disabled></label>
            <label>${esc(t('settings.fieldProvince'))}<select data-editable name="provinceId" id="info-province-select" disabled>${groupedAreaOptions(areas, u.provinceId || '', t('common.notUpdated'))}</select></label>
            <div class="ward-picker">
                <label>${esc(t('settings.fieldWard'))}<input data-editable type="text" id="info-ward-search" autocomplete="off" data-view-ph="${notUp}" data-edit-ph="${esc(t('settings.fieldWardPh'))}" placeholder="${notUp}" value="${esc(u.ward || '')}" disabled></label>
                <input type="hidden" name="ward" id="info-ward-value" value="${esc(u.ward || '')}">
                <div class="ward-picker-list" id="info-ward-list" hidden role="listbox" aria-label="${esc(t('settings.wardListAria'))}"></div>
            </div>
            <label class="info-full-span"><span>${esc(t('settings.fieldAddressDetail'))} <span class="optional-tag" hidden>${esc(t('common.optional'))}</span></span><input data-editable name="addressDetail" maxlength="200" value="${esc(u.addressDetail || '')}" data-view-ph="${notUp}" data-edit-ph="${esc(t('settings.fieldAddressDetailPh'))}" placeholder="${notUp}" disabled></label>
        </div>
        <div class="info-actions-bar">
            <button type="submit" id="info-save-btn" class="primary" hidden disabled>${esc(t('common.saveChanges'))}</button>
            <button type="button" id="info-edit-toggle" class="primary info-edit-toggle">${esc(t('common.edit'))}</button>
        </div>
    </div>`;
}

function renderAvatarPickerDialog(currentAvatar, userInitials) {
    return `<dialog id="avatar-picker-dialog" class="avatar-picker-dialog" data-current-avatar="${esc(currentAvatar)}" data-initials="${esc(userInitials)}">
        <div class="avatar-picker-head">
            <h2>${esc(t('settings.avatarPickerTitle'))}</h2>
            <button type="button" id="avatar-picker-close" class="avatar-picker-close" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm')}</button>
        </div>
        <div class="avatar-picker-body">
            <div class="avatar-picker-preview">
                <div class="avatar-picker-preview-box" id="avatar-picker-preview-box">${renderAvatarMarkup(currentAvatar, userInitials)}</div>
                <div class="avatar-picker-preview-meta">
                    <strong id="avatar-picker-preview-label">${esc(t('settings.avatarDefault'))}</strong>
                    <small>${esc(t('settings.avatarPickerHint'))}</small>
                </div>
            </div>
            <input type="file" id="avatar-picker-file" accept="image/jpeg,image/png,image/webp" hidden>
            <div class="avatar-picker-grid" id="avatar-picker-grid"></div>
        </div>
        <div class="avatar-picker-footer">
            <button type="button" id="avatar-picker-cancel" class="secondary">${esc(t('common.cancel'))}</button>
            <button type="button" id="avatar-picker-save" class="primary avatar-picker-save" disabled>${esc(t('settings.avatarApply'))}</button>
        </div>
    </dialog>`;
}

export function renderInfoHtml(u, areas = []) {
    const userInitials = initials(u?.displayName || u?.username || 'FB');
    const today = new Date().toISOString().slice(0, 10);
    return `
        <form id="info-profile-form" class="info-panels-stack">
            ${renderPersonalPanel(u, today)}
            ${renderContactPanel(u, areas)}
        </form>
        ${renderAvatarPickerDialog(u?.avatarDataUrl || '', userInitials)}`;
}
