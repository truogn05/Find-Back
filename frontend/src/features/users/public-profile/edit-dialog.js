import { esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { avatarHtml } from './header-view.js';
import { t } from '../../../utils/preferences.js';

export function renderProfileEditDialogs(p, isOwn) {
    if (!isOwn) return '';
    return `<dialog id="profile-edit-dialog" class="fb-profile-edit-dialog">
        <div class="fb-profile-edit-head">
            <h3 class="fb-profile-edit-title">${esc(t('profile.editDialogTitle'))}</h3>
            <button type="button" id="edit-profile-close" class="fb-icon-btn" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm', '2')}</button>
        </div>
        <form id="profile-edit-form" class="fb-profile-edit-form">
            <div class="profile-avatar-card">
                <div class="profile-avatar-box" id="edit-avatar-preview">${avatarHtml(p.avatarDataUrl, p.displayName)}</div>
                <div class="profile-avatar-info">
                    <strong>${esc(t('profile.avatarTitle'))}</strong>
                    <small>${esc(t('profile.avatarNote'))}</small>
                </div>
                <div class="profile-avatar-actions">
                    <button type="button" id="edit-avatar-open" class="profile-upload-btn">
                        ${icon('camera', 'ico-xs', '1.8')}<span>${esc(t('profile.changeAvatar'))}</span>
                    </button>
                </div>
            </div>
            <label>${esc(t('profile.displayNameLabel'))}<input name="displayName" required minlength="2" maxlength="80" value="${esc(p.displayName)}"></label>
            <label>${esc(t('profile.bioLabel'))}<textarea name="bio" rows="3" maxlength="500" placeholder="${esc(t('profile.bioPh'))}">${esc(p.bio || '')}</textarea></label>
            <div class="formgrid">
                <label>${esc(t('profile.provinceLabel'))}<select name="provinceId" id="edit-province-select" data-initial="${esc(p.provinceId || '')}"><option value="">${esc(t('profile.loadingOption'))}</option></select></label>
                <label>${esc(t('profile.wardLabel'))}<select name="ward" id="edit-ward-select" data-initial="${esc(p.ward || '')}"><option value="">${esc(t('profile.selectWardPh'))}</option></select></label>
            </div>
            <label>${esc(t('profile.addressDetailLabel'))}<input name="addressDetail" maxlength="200" value="${esc(p.addressDetail || '')}" placeholder="${esc(t('profile.addressDetailPh'))}"></label>
            <div class="actions fb-dialog-actions">
                <button type="button" id="edit-profile-cancel" class="secondary">${esc(t('common.cancel'))}</button>
                <button type="submit" class="primary">${esc(t('common.saveChanges'))}</button>
            </div>
        </form>
    </dialog>
    <dialog id="profile-avatar-picker-dialog" class="avatar-picker-dialog">
        <div class="avatar-picker-head">
            <h2>${esc(t('profile.avatarDialogTitle'))}</h2>
            <button type="button" id="pap-close" class="avatar-picker-close" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm')}</button>
        </div>
        <div class="avatar-picker-body">
            <div class="avatar-picker-preview">
                <div class="avatar-picker-preview-box" id="pap-preview-box">${avatarHtml(p.avatarDataUrl, p.displayName)}</div>
                <div class="avatar-picker-preview-meta">
                    <strong id="pap-preview-label">${esc(t('profile.currentAvatar'))}</strong>
                    <small>${esc(t('profile.avatarPickerNote'))}</small>
                </div>
            </div>
            <input type="file" id="pap-file" accept="image/jpeg,image/png,image/webp" hidden>
            <div class="avatar-picker-grid" id="pap-grid"></div>
        </div>
        <div class="avatar-picker-footer">
            <button type="button" id="pap-cancel" class="secondary">${esc(t('common.cancel'))}</button>
            <button type="button" id="pap-apply" class="primary avatar-picker-save" disabled>${esc(t('profile.applyChange'))}</button>
        </div>
    </dialog>`;
}
