import { get } from '../../services/api.js';
import { head, esc } from '../../components/ui.js';

export async function profile() {
    const user = await get('/me');
    return (
        head('Hồ sơ cá nhân') +
        `<div class="panel" style="max-width:600px"><form data-form="profile"><label>Email<input value="${esc(user.email || '')}" disabled></label><label>Tên hiển thị<input name="displayName" required minlength="2" maxlength="80" value="${esc(user.displayName || '')}"></label><label>Tên đăng nhập<input name="username" minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" value="${esc(user.username || '')}" placeholder="Dùng để đăng nhập thay email"></label><label>Giới tính<select name="gender"><option value="">Chưa chọn</option><option value="MALE"${user.gender === 'MALE' ? ' selected' : ''}>Nam</option><option value="FEMALE"${user.gender === 'FEMALE' ? ' selected' : ''}>Nữ</option><option value="OTHER"${user.gender === 'OTHER' ? ' selected' : ''}>Khác</option></select></label><label>Số điện thoại<input name="phone" type="tel" maxlength="20" value="${esc(user.phone || '')}" placeholder="0912345678"></label><label>Địa chỉ<input name="address" maxlength="200" value="${esc(user.address || '')}" placeholder="Quận/Huyện, Tỉnh/Thành phố"></label><div class="actions"><button class="primary">Lưu</button></div></form></div>`
    );
}
