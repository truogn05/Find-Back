import { esc } from './ui.js';
import { icon, initials } from './icons.js';
import { t } from '../utils/preferences.js';

export function accountShell(activeTab, u, innerHtml) {
    const avatarHtml = u?.avatarDataUrl
        ? `<img src="${esc(u.avatarDataUrl)}" alt="Avatar">`
        : `<span>${esc(initials(u?.displayName || u?.username || 'FB'))}</span>`;
    const handle = u?.username ? `@${u.username}` : u?.email || '';
    const settingsNavItem = (tab, icoName, labelKey) =>
        `<a href="/settings?tab=${tab}" data-settings-tab="${tab}" class="account-nav-item${activeTab === tab ? ' is-active' : ''}">${icon(icoName, 'ico-sm')}<span>${esc(t(labelKey))}</span></a>`;
    const routeNavItem = (tab, href, icoName, labelKey) =>
        `<a href="${href}" data-nav class="account-nav-item${activeTab === tab ? ' is-active' : ''}">${icon(icoName, 'ico-sm')}<span>${esc(t(labelKey))}</span></a>`;

    return `<div class="account-workspace">
        <aside class="account-sidebar">
            <div class="account-sidebar-user">
                <div class="account-sidebar-avatar">${avatarHtml}</div>
                <div class="account-sidebar-meta">
                    <h2 id="account-sidebar-name">${esc(u?.displayName || 'Thành viên FindBack')}</h2>
                    <p id="account-sidebar-handle">${esc(handle)} · ${esc(t('verified_badge'))}</p>
                </div>
            </div>
            <nav class="account-nav" aria-label="Quản lý tài khoản">
                ${settingsNavItem('info', 'user', 'tab_info')}
                ${settingsNavItem('security', 'lock', 'tab_security')}
                ${settingsNavItem('privacy', 'shieldCheck', 'tab_privacy')}
                ${settingsNavItem('settings', 'sliders', 'tab_settings')}
                ${
                    u?.role === 'ADMIN'
                        ? `<div class="account-nav-divider"></div>` +
                          routeNavItem('admin', '/admin', 'sliders', 'menu_admin') +
                          routeNavItem('insights', '/admin/insights', 'chart', 'menu_insights')
                        : ''
                }
                <div class="account-nav-divider"></div>
                <button type="button" class="account-nav-item is-danger" data-act="logout">
                    ${icon('logOut', 'ico-sm')}
                    <span>${esc(t('menu_logout'))}</span>
                </button>
            </nav>
        </aside>
        <section class="account-workspace-main">${innerHtml}</section>
    </div>`;
}
