import { user } from '../services/api.js';
import { $ } from '../utils/dom.js';
import { link, esc, btn } from '../components/ui.js';

export function header() {
    const n = (p, t) => link(p, t, location.pathname === p ? 'active' : '');
    $('#header').innerHTML =
        `<div class="shell nav"><a href="/" data-nav class="brand"><span class="logo" aria-hidden="true"><svg viewBox="0 0 32 32" width="25" height="25" fill="none"><circle cx="14" cy="13" r="8" stroke="currentColor" stroke-width="2.5"/><path d="m20 19 7 7" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M14 17s-5-3-5-6c0-3 4-3 5-1 1-2 5-2 5 1 0 3-5 6-5 6Z" fill="#f1a36f"/></svg></span>FindBack</a><nav class="navlinks">${n('/posts', 'Khám phá')}${user ? n('/image-search', 'Tìm bằng ảnh') : ''}${n('/map', 'Bản đồ')}${user ? n('/messenger', 'Tin nhắn') : ''}${user ? n('/me/posts', 'Tin của tôi') + n('/me/claims', 'Yêu cầu') : ''}</nav><div class="navend">${user ? link('/notifications', 'Thông báo', 'secondary') + link('/new', '+ Đăng tin', 'btn primary') : link('/login', 'Đăng nhập', 'btn primary')}</div></div>${user ? `<div class="subnav"><div class="shell"><span>${esc(user.displayName)}</span>${n('/profile', 'Hồ sơ')}${n('/account', 'Bảo mật')}${n('/watches', 'Theo dõi')}${n('/centers', 'Điểm tiếp nhận')}${user.role === 'ADMIN' ? n('/admin', 'Quản trị') + n('/admin/insights', 'Phân tích') : ''}<span style="margin-left:auto"></span>${btn('Đăng xuất', 'logout', 'linkbtn')}</div></div>` : ''}`;
}
