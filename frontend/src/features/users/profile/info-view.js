import { esc } from '../../../components/ui.js';
import { icon, initials } from '../../../components/icons.js';
import { groupedAreaOptions } from '../../../components/ward-picker.js';
import { t } from '../../../utils/preferences.js';

export function renderAvatarMarkup(avatarUrl, userInitials) {
    if (avatarUrl) return `<img src="${esc(avatarUrl)}" alt="Avatar">`;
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
    if (sideName) sideName.textContent = u?.displayName || 'Thành viên FindBack';
    if (sideHandle) {
        const handle = u?.username ? `@${u.username}` : u?.email || '';
        sideHandle.textContent = `${handle} · ${t('verified_badge')}`;
    }
}

function renderPersonalPanel(u, today) {
    const sel = (val) => (u.gender === val ? ' selected' : '');
    const showBirth = u.showBirthDate !== false ? 'checked' : '';
    return `<div class="account-panel">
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
                    ${icon('camera', 'ico-xs', '1.8')}<span>${esc(t('avatar_choose'))}</span>
                </button>
            </div>
        </div>
        <div class="profile-form-grid">
            <label>${esc(t('field_display_name'))}<input data-editable name="displayName" required minlength="2" maxlength="80" value="${esc(u.displayName || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập tên hiển thị của bạn" placeholder="Chưa cập nhật" disabled></label>
            <label>${esc(t('field_username'))}<div class="username-input-wrap"><span class="username-prefix" aria-hidden="true">@</span><input data-editable name="username" minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" value="${esc(u.username || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập tên đăng nhập" placeholder="Chưa cập nhật" disabled></div></label>
            <label>${esc(t('field_gender'))}<select data-editable name="gender" disabled><option value="" data-view-label="Chưa cập nhật" data-edit-label="Chọn giới tính">Chưa cập nhật</option><option value="MALE"${sel('MALE')}>${esc(t('gender_male'))}</option><option value="FEMALE"${sel('FEMALE')}>${esc(t('gender_female'))}</option><option value="OTHER"${sel('OTHER')}>${esc(t('gender_other'))}</option></select></label>
            <div>
                <label>${esc(t('field_birth_date'))}<input data-editable name="birthDate" type="date" max="${today}" value="${esc(u.birthDate || '2000-01-01')}" disabled></label>
                <label class="info-inline-check"><input data-editable type="checkbox" name="showBirthDate" ${showBirth} disabled><span>${esc(t('field_show_birth_date'))}</span></label>
            </div>
            <label>${esc(t('field_nationality'))}<input data-editable name="nationality" maxlength="80" value="${esc(u.nationality || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập quốc tịch của bạn" placeholder="Chưa cập nhật" disabled></label>
            <label>${esc(t('field_hometown'))}<input data-editable name="hometown" maxlength="120" value="${esc(u.hometown || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập quê quán của bạn" placeholder="Chưa cập nhật" disabled></label>
        </div>
    </div>`;
}

function renderContactPanel(u, areas) {
    return `<div class="account-panel">
        <h2 class="info-panel-title">${esc(t('info_contact_title'))}</h2>
        <p class="account-panel-lead">${esc(t('info_contact_lead'))}</p>
        <div class="profile-form-grid">
            <label>${esc(t('field_email'))}<input value="${esc(u.email || '')}" placeholder="Chưa cập nhật" disabled></label>
            <label>${esc(t('field_phone'))}<input data-editable name="phone" type="tel" maxlength="20" value="${esc(u.phone || '')}" data-view-ph="Chưa cập nhật" data-edit-ph="Nhập số điện thoại của bạn" placeholder="Chưa cập nhật" disabled></label>
            <label>${esc(t('field_province'))}<select data-editable name="provinceId" id="info-province-select" disabled>${groupedAreaOptions(areas, u.provinceId || '', 'Chưa cập nhật')}</select></label>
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
    </div>`;
}

function renderAvatarPickerDialog(currentAvatar, userInitials) {
    return `<dialog id="avatar-picker-dialog" class="avatar-picker-dialog" data-current-avatar="${esc(currentAvatar)}" data-initials="${esc(userInitials)}">
        <div class="avatar-picker-head">
            <h2>Chọn ảnh đại diện</h2>
            <button type="button" id="avatar-picker-close" class="avatar-picker-close" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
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
