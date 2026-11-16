import { esc } from './ui.js';
import { icon, initials } from './icons.js';

export function accountShell(activeTab, u, innerHtml) {
    const avatarHtml = u?.avatarDataUrl
        ? `<img src="${esc(u.avatarDataUrl)}" alt="Avatar">`
        : `<span>${esc(initials(u?.displayName || u?.username || 'FB'))}</span>`;
    const handle = u?.username ? `@${u.username}` : u?.email || '';
    const navItem = (tab, href, icoName, label) =>
        `<a href="${href}" data-nav class="account-nav-item${activeTab === tab ? ' is-active' : ''}">${icon(icoName, 'ico-sm')}<span>${esc(label)}</span></a>`;

    return `<div class="account-workspace">
        <aside class="account-sidebar">
            <div class="account-sidebar-user">
                <div class="account-sidebar-avatar">${avatarHtml}</div>
                <div class="account-sidebar-meta">
                    <h2>${esc(u?.displayName || 'Thành viên FindBack')}</h2>
                    <p>${esc(handle)} · Đã xác minh email</p>
                </div>
            </div>
            <nav class="account-nav" aria-label="Quản lý tài khoản">
                ${navItem('profile', '/profile', 'user', 'Hồ sơ cá nhân')}
                ${navItem('security', '/account', 'lock', 'Bảo mật & Mật khẩu')}
                ${navItem('watches', '/watches', 'bookmark', 'Đang theo dõi')}
                ${navItem('centers', '/centers', 'building', 'Điểm tiếp nhận đồ')}
                ${
                    u?.role === 'ADMIN'
                        ? `<div class="account-nav-divider"></div>` +
                          navItem('admin', '/admin', 'sliders', 'Quản trị hệ thống') +
                          navItem('insights', '/admin/insights', 'chart', 'Phân tích hệ thống')
                        : ''
                }
                <div class="account-nav-divider"></div>
                <button type="button" class="account-nav-item is-danger" data-action="logout">
                    ${icon('logOut', 'ico-sm')}
                    <span>Đăng xuất</span>
                </button>
            </nav>
        </aside>
        <section class="account-workspace-main">${innerHtml}</section>
    </div>`;
}
