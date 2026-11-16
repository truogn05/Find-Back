import { user } from '../services/api.js';
import { $ } from '../utils/dom.js';
import { link, esc, btn } from '../components/ui.js';

const LOGO_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" stroke="#FFFFFF" stroke-width="2.2"/><path d="M15.5 15.5L20 20" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/><path d="M10.5 13.1C10.5 13.1 7.6 11.2 7.6 9.35C7.6 8.35 8.38 7.6 9.3 7.6C9.88 7.6 10.32 7.92 10.5 8.35C10.68 7.92 11.12 7.6 11.7 7.6C12.62 7.6 13.4 8.35 13.4 9.35C13.4 11.2 10.5 13.1 10.5 13.1Z" fill="#F97316"/></svg>`;

const BELL_SVG = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`;

const PLUS_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="M12 5v14"/></svg>`;

export function header() {
    const n = (p, t) => link(p, t, location.pathname === p ? 'active' : '');
    const notifBell = `<a href="/notifications" data-nav class="nav-bell-btn" aria-label="Thông báo" title="Thông báo">${BELL_SVG}<span class="nav-bell-dot" aria-hidden="true"></span></a>`;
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
                ? `${notifBell}<a href="/new" data-nav class="cta-orange">${PLUS_SVG}<span>Đăng tin</span></a>`
                : `${notifBell}${link('/login', 'Đăng nhập', 'nav-login-link')}<a href="/new?type=LOST" data-nav class="cta-orange">${PLUS_SVG}<span>Đăng tin thất lạc</span></a>`
        }` +
        `</div></div>` +
        `${
            user
                ? `<div class="subnav"><div class="shell"><span>${esc(user.displayName)}</span>${n('/profile', 'Hồ sơ')}${n('/account', 'Bảo mật')}${n('/watches', 'Theo dõi')}${n('/centers', 'Điểm tiếp nhận')}${user.role === 'ADMIN' ? n('/admin', 'Quản trị') + n('/admin/insights', 'Phân tích') : ''}<span style="margin-left:auto"></span>${btn('Đăng xuất', 'logout', 'linkbtn')}</div></div>`
                : ''
        }`;
}
