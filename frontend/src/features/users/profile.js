import { user } from '../../services/api.js';
import { head, esc } from '../../components/ui.js';

export function profile() {
    return (
        head('Hồ sơ cá nhân') +
        `<div class="panel" style="max-width:600px"><form data-form="profile"><label>Email<input value="${esc(user.email)}" disabled></label><label>Tên hiển thị<input name="displayName" required minlength="2" maxlength="80" value="${esc(user.displayName)}"></label><div class="actions"><button class="primary">Lưu</button></div></form></div>`
    );
}
