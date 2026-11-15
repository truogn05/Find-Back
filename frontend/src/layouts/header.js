import { user } from '../services/api.js';
import { $ } from '../utils/dom.js';
import { link, esc, btn } from '../components/ui.js';

const LOGO_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" stroke="#FFFFFF" stroke-width="2.2"/><path d="M15.5 15.5L20 20" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/><path d="M10.5 13.1C10.5 13.1 7.6 11.2 7.6 9.35C7.6 8.35 8.38 7.6 9.3 7.6C9.88 7.6 10.32 7.92 10.5 8.35C10.68 7.92 11.12 7.6 11.7 7.6C12.62 7.6 13.4 8.35 13.4 9.35C13.4 11.2 10.5 13.1 10.5 13.1Z" fill="#F97316"/></svg>`;

export function header() {
    const n = (p, t) => link(p, t, location.pathname === p ? 'active' : '');
    $('#header').innerHTML =
        `<div class="shell nav">` +
        `<a href="/" data-nav class="brand"><span class="logo" aria-hidden="true">${LOGO_SVG}</span>FindBack</a>` +
        `<nav class="navlinks">` +
        `${n('/posts', 'Khám phá')}` +
        `${n('/map', 'Bản đồ')}` +
        `${user ? n('/messenger', 'Tin nhắn') : ''}` +
        `${user ? n('/me/posts', 'Tin của tôi') + n('/me/claims', 'Yêu cầu') : ''}` +
        `</nav>` +
        `<div class="navend">` +
        `${
            user
                ? link('/notifications', 'Thông báo', 'secondary nav-notif-btn') +
                  link('/new', '+ Đăng tin', 'btn cta-orange')
                : link('/login', 'Đăng nhập', 'nav-login-link') +
                  link('/new?type=LOST', '+ Đăng tin thất lạc', 'btn cta-orange')
        }` +
        `</div></div>` +
        `${
            user
                ? `<div class="subnav"><div class="shell"><span>${esc(user.displayName)}</span>${n('/profile', 'Hồ sơ')}${n('/account', 'Bảo mật')}${n('/watches', 'Theo dõi')}${n('/centers', 'Điểm tiếp nhận')}${user.role === 'ADMIN' ? n('/admin', 'Quản trị') + n('/admin/insights', 'Phân tích') : ''}<span style="margin-left:auto"></span>${btn('Đăng xuất', 'logout', 'linkbtn')}</div></div>`
                : ''
        }`;
}
