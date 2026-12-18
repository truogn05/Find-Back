import { icon } from '../../../components/icons.js';

export function formatShortDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

export function formatDateTime(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

export function auditTagLabel(targetType, action) {
    if (action === 'CREATE_USER' || action === 'DELETE_USER' || targetType === 'USER') {
        return action === 'UPDATE_USER' ? 'Phân quyền' : 'Tài khoản';
    }
    if (targetType === 'DISPUTE' || targetType === 'disputes') return 'Tranh chấp';
    if (targetType === 'USER_REPORT' || targetType === 'reports') return 'Báo cáo';
    if (targetType === 'POST') return 'Bài đăng';
    return targetType || 'Hệ thống';
}

export function reportKindLabel(kind) {
    return (
        {
            USER_REPORT: 'Báo cáo người dùng',
            POST_REPORT: 'Báo cáo bài đăng',
            CHAT_REPORT: 'Báo cáo tin nhắn',
            DISPUTE: 'Tranh chấp bàn giao',
        }[kind] || kind
    );
}

export function userModalMarkup() {
    return `<dialog id="adm-user-dialog" class="adm-dialog">
        <div class="adm-dialog-head">
            <div>
                <h3 id="adm-ufm-title">Thêm tài khoản mới</h3>
                <p>Cấp tài khoản và thiết lập vai trò quản trị trên hệ thống.</p>
            </div>
            <button type="button" id="adm-ufm-close" class="fb-icon-btn" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
        </div>
        <form id="adm-user-form" class="adm-dialog-form">
            <input type="hidden" id="adm-ufm-id" name="id">
            <label>Họ và tên
                <input id="adm-ufm-name" name="displayName" type="text" required minlength="2" maxlength="80" placeholder="Nhập tên hiển thị">
            </label>
            <div class="adm-dialog-grid-2">
                <label>Tên đăng nhập
                    <input id="adm-ufm-handle" name="username" type="text" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" placeholder="minhquan">
                </label>
                <label>Vai trò
                    <select id="adm-ufm-role" name="role">
                        <option value="USER">Thành viên</option>
                        <option value="ADMIN">Quản trị viên</option>
                    </select>
                </label>
            </div>
            <label>Email
                <input id="adm-ufm-email" name="email" type="email" required maxlength="254" placeholder="quan@findback.demo">
            </label>
            <label id="adm-ufm-pw-wrap">Mật khẩu khởi tạo
                <input id="adm-ufm-pw" name="password" type="password" minlength="8" maxlength="128" placeholder="Tối thiểu 8 ký tự">
            </label>
            <div class="actions adm-dialog-actions">
                <button type="button" id="adm-ufm-cancel" class="adm-btn">Hủy</button>
                <button type="submit" class="adm-btn adm-btn--primary">Lưu tài khoản</button>
            </div>
        </form>
    </dialog>`;
}

export function deleteModalMarkup() {
    return `<dialog id="adm-delete-dialog" class="adm-dialog">
        <div class="adm-dialog-head">
            <div>
                <h3>Xóa tài khoản?</h3>
                <p id="adm-del-desc">Tài khoản sẽ bị vô hiệu hóa vĩnh viễn và ẩn thông tin cá nhân.</p>
            </div>
            <button type="button" id="adm-del-close" class="fb-icon-btn" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
        </div>
        <div class="actions adm-dialog-actions adm-dialog-actions--lg">
            <button type="button" id="adm-del-cancel" class="adm-btn">Hủy</button>
            <button type="button" id="adm-del-confirm" class="adm-btn adm-btn--danger">Xác nhận xóa</button>
        </div>
    </dialog>`;
}
