import { get } from '../../services/api.js';
import { head, esc } from '../../components/ui.js';

export async function profile() {
    const user = await get('/me');
    return (
        head('Hồ sơ cá nhân') +
        `<div class="panel" style="max-width:600px"><form data-form="profile"><label>Email<input value="${esc(user.email)}" disabled></label>${user.username ? `<label>Tên người dùng<input value="${esc(user.username)}" disabled></label>` : ''}<label>Tên hiển thị<input name="displayName" required minlength="2" maxlength="80" value="${esc(user.displayName)}"></label><div class="actions"><button class="primary">Lưu</button></div></form></div>`
    );
}
