import { esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { avatarHtml } from './header-view.js';

export function renderProfileEditDialogs(p, isOwn) {
    if (!isOwn) return '';
    return `<dialog id="profile-edit-dialog" class="fb-profile-edit-dialog">
        <div class="fb-profile-edit-head">
            <h3 class="fb-profile-edit-title">Chỉnh sửa trang cá nhân</h3>
            <button type="button" id="edit-profile-close" class="fb-icon-btn" aria-label="Đóng">${icon('x', 'ico-sm', '2')}</button>
        </div>
        <form id="profile-edit-form" class="fb-profile-edit-form">
            <div class="profile-avatar-card">
                <div class="profile-avatar-box" id="edit-avatar-preview">${avatarHtml(p.avatarDataUrl, p.displayName)}</div>
                <div class="profile-avatar-info">
                    <strong>Ảnh đại diện</strong>
                    <small>Ảnh đại diện sẽ được hiển thị công khai với mọi người</small>
                </div>
                <div class="profile-avatar-actions">
                    <button type="button" id="edit-avatar-open" class="profile-upload-btn">
                        ${icon('camera', 'ico-xs', '1.8')}<span>Đổi ảnh</span>
                    </button>
                </div>
            </div>
            <label>Tên hiển thị<input name="displayName" required minlength="2" maxlength="80" value="${esc(p.displayName)}"></label>
            <label>Mô tả giới thiệu<textarea name="bio" rows="3" maxlength="500" placeholder="Giới thiệu ngắn về bạn hoặc khu vực thường xuyên hỗ trợ...">${esc(p.bio || '')}</textarea></label>
            <div class="formgrid">
                <label>Tỉnh / Thành phố<select name="provinceId" id="edit-province-select" data-initial="${esc(p.provinceId || '')}"><option value="">Đang tải...</option></select></label>
                <label>Phường / Xã<select name="ward" id="edit-ward-select" data-initial="${esc(p.ward || '')}"><option value="">-- Chọn Phường / Xã --</option></select></label>
            </div>
            <label>Địa chỉ chi tiết (tùy chọn)<input name="addressDetail" maxlength="200" value="${esc(p.addressDetail || '')}" placeholder="Số nhà, đường, khu vực..."></label>
            <div class="actions fb-dialog-actions">
                <button type="button" id="edit-profile-cancel" class="secondary">Hủy</button>
                <button type="submit" class="primary">Lưu thay đổi</button>
            </div>
        </form>
    </dialog>
    <dialog id="profile-avatar-picker-dialog" class="avatar-picker-dialog">
        <div class="avatar-picker-head">
            <h2>Chọn ảnh đại diện</h2>
            <button type="button" id="pap-close" class="avatar-picker-close" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
        </div>
        <div class="avatar-picker-body">
            <div class="avatar-picker-preview">
                <div class="avatar-picker-preview-box" id="pap-preview-box">${avatarHtml(p.avatarDataUrl, p.displayName)}</div>
                <div class="avatar-picker-preview-meta">
                    <strong id="pap-preview-label">Ảnh hiện tại</strong>
                    <small>Chọn avatar mẫu hoặc tải ảnh từ thiết bị, tối đa 2MB.</small>
                </div>
            </div>
            <input type="file" id="pap-file" accept="image/jpeg,image/png,image/webp" hidden>
            <div class="avatar-picker-grid" id="pap-grid"></div>
        </div>
        <div class="avatar-picker-footer">
            <button type="button" id="pap-cancel" class="secondary">Hủy</button>
            <button type="button" id="pap-apply" class="primary avatar-picker-save" disabled>Thay đổi</button>
        </div>
    </dialog>`;
}
