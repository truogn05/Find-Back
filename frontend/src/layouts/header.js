import { user } from '../services/api.js';
import { $ } from '../utils/dom.js';
import { link, esc, btn } from '../components/ui.js';

export function header() {
    const n = (p, t) => link(p, t, location.pathname === p ? 'active' : '');
    $('#header').innerHTML =
        `<div class="shell nav"><a href="/" data-nav class="brand"><span class="logo">⌕</span>FindBack</a><nav class="navlinks">${n('/posts', 'Khám phá')}${n('/image-search', 'Tìm bằng ảnh')}${n('/map', 'Bản đồ')}${user ? n('/messenger', 'Tin nhắn') : ''}${user ? n('/me/posts', 'Tin của tôi') + n('/me/claims', 'Yêu cầu') : ''}</nav><div class="navend">${user ? link('/notifications', 'Thông báo', 'secondary') + link('/new', '+ Đăng tin', 'btn primary') : link('/login', 'Đăng nhập', 'secondary') + link('/register', 'Đăng ký', 'btn primary')}</div></div>${user ? `<div class="subnav"><div class="shell"><span>${esc(user.displayName)}</span>${n('/profile', 'Hồ sơ')}${n('/account', 'Bảo mật')}${n('/watches', 'Theo dõi')}${n('/centers', 'Điểm tiếp nhận')}${user.role === 'ADMIN' ? n('/admin', 'Quản trị') + n('/admin/insights', 'Phân tích') : ''}<span style="margin-left:auto"></span>${btn('Đăng xuất', 'logout', 'linkbtn')}</div></div>` : ''}`;
}
