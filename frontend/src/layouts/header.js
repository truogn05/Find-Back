import { user, get, post } from '../services/api.js';
import { $ } from '../utils/dom.js';
import { link, esc } from '../components/ui.js';
import { icon, initials } from '../components/icons.js';
import { toast } from '../components/toast.js';

let listenersBound = false;

function bindHeaderEvents() {
    if (listenersBound) return;
    listenersBound = true;

    document.addEventListener('click', async (ev) => {
        const bellToggle = ev.target.closest('#header-bell-btn');
        const userToggle = ev.target.closest('#header-user-btn');
        const readAllBtn = ev.target.closest('#header-read-all');
        const bellDrop = $('#header-bell-dropdown');
        const userDrop = $('#header-user-dropdown');

        if (bellToggle) {
            ev.stopPropagation();
            if (userDrop) userDrop.hidden = true;
            if (bellDrop) bellDrop.hidden = !bellDrop.hidden;
            return;
        }
        if (userToggle) {
            ev.stopPropagation();
            if (bellDrop) bellDrop.hidden = true;
            if (userDrop) userDrop.hidden = !userDrop.hidden;
            return;
        }
        if (readAllBtn) {
            ev.preventDefault();
            try {
                await post('/notifications/read-all');
                toast('Đã đánh dấu đọc tất cả.');
                if (bellDrop) bellDrop.hidden = true;
                header();
            } catch (err) {
                toast(err.message);
            }
            return;
        }
        if (
            ev.target.closest('#header-bell-dropdown a') ||
            ev.target.closest('#header-user-dropdown a')
        ) {
            if (bellDrop) bellDrop.hidden = true;
            if (userDrop) userDrop.hidden = true;
            return;
        }
        if (!ev.target.closest('#header-bell-wrap') && bellDrop) bellDrop.hidden = true;
        if (!ev.target.closest('#header-user-wrap') && userDrop) userDrop.hidden = true;
    });
}

function renderAvatarContent(u) {
    if (u?.avatarDataUrl) return `<img src="${esc(u.avatarDataUrl)}" alt="Avatar">`;
    return `<span>${esc(initials(u?.displayName || u?.username || 'FB'))}</span>`;
}

function navPill(path, icoName, label) {
    const active = location.pathname === path ? ' is-active' : '';
    return `<a href="${path}" data-nav class="nav-pill${active}">${icon(icoName, 'ico-xs')}<span>${esc(label)}</span></a>`;
}

function bellDropdownMarkup() {
    return `<div class="nav-bell-wrap" id="header-bell-wrap">
        <button type="button" id="header-bell-btn" class="nav-bell-btn" aria-label="Thông báo" title="Thông báo">
            ${icon('bell', 'ico-md')}
            <span class="nav-bell-dot" id="header-bell-dot" aria-hidden="true"></span>
        </button>
        <div class="nav-bell-dropdown" id="header-bell-dropdown" hidden>
            <div class="nav-bell-head">
                <span>Thông báo mới</span>
                ${user ? '<button type="button" id="header-read-all" class="linkbtn" style="font-size:12px">Đọc tất cả</button>' : ''}
            </div>
            <div class="nav-bell-list" id="header-bell-list">
                <a href="/posts" data-nav class="nav-bell-item">
                    <span class="nav-bell-item-dot"></span>
                    <div>
                        <p>AI tìm thấy tin nhặt được khớp 94% với "Hộp AirPods"</p>
                        <small>12 phút trước</small>
                    </div>
                </a>
                <a href="/watches" data-nav class="nav-bell-item">
                    <span class="nav-bell-item-dot is-read"></span>
                    <div>
                        <p>Tin mới tại Cầu Giấy khớp từ khóa theo dõi của bạn</p>
                        <small>1 giờ trước</small>
                    </div>
                </a>
            </div>
            <div class="nav-bell-foot">
                <a href="/notifications" data-nav style="font-size:12.5px;font-weight:700">Xem tất cả thông báo</a>
            </div>
        </div>
    </div>`;
}

function userDropdownMarkup(u) {
    const handle = u.username ? `@${u.username}` : u.email || '';
    const avatarHtml = renderAvatarContent(u);
    return `<div class="nav-user-wrap" id="header-user-wrap">
        <button type="button" id="header-user-btn" class="nav-user-btn" aria-haspopup="menu">
            <span class="nav-user-avatar">${avatarHtml}</span>
            <span class="nav-user-meta">
                <strong>${esc(u.displayName || 'Thành viên')}</strong>
                <small>${esc(handle)}</small>
            </span>
            ${icon('chevronDown', 'ico-xs')}
        </button>
        <div class="nav-user-dropdown" id="header-user-dropdown" hidden role="menu">
            <div class="nav-user-summary">
                <div class="nav-user-summary-avatar">${avatarHtml}</div>
                <div class="nav-user-summary-info">
                    <strong>${esc(u.displayName || 'Thành viên')}</strong>
                    <small>${esc(u.email || handle)}</small>
                </div>
            </div>
            <a href="/profile" data-nav class="nav-dropdown-item">${icon('user', 'ico-sm')}<span>Hồ sơ &amp; Ảnh đại diện</span></a>
            <a href="/account" data-nav class="nav-dropdown-item">${icon('lock', 'ico-sm')}<span>Bảo mật &amp; Mật khẩu</span></a>
            <a href="/watches" data-nav class="nav-dropdown-item">${icon('bookmark', 'ico-sm')}<span>Đang theo dõi</span></a>
            <a href="/centers" data-nav class="nav-dropdown-item">${icon('building', 'ico-sm')}<span>Điểm tiếp nhận đồ</span></a>
            ${
                u.role === 'ADMIN'
                    ? `<div class="nav-dropdown-divider"></div>` +
                      `<a href="/admin" data-nav class="nav-dropdown-item">${icon('sliders', 'ico-sm')}<span>Quản trị hệ thống</span></a>` +
                      `<a href="/admin/insights" data-nav class="nav-dropdown-item">${icon('chart', 'ico-sm')}<span>Phân tích hệ thống</span></a>`
                    : ''
            }
            <div class="nav-dropdown-divider"></div>
            <button type="button" class="nav-dropdown-item is-danger" data-act="logout">
                ${icon('logOut', 'ico-sm')}<span>Đăng xuất</span>
            </button>
        </div>
    </div>`;
}

async function hydrateBellNotifications() {
    if (!user) return;
    try {
        const res = await get('/notifications?limit=4');
        const listEl = $('#header-bell-list');
        const dotEl = $('#header-bell-dot');
        if (!listEl || !Array.isArray(res) || !res.length) return;
        const unread = res.some((n) => !n.read_at);
        if (dotEl) dotEl.hidden = !unread;
        const labels = {
            CLAIM_ACCEPTED: 'Yêu cầu nhận đồ đã được chấp nhận',
            CHAT_MESSAGE: 'Bạn có tin nhắn mới trong hộp thư',
            MATCH: 'Có tin đối ứng mới phù hợp',
            MODERATED: 'Tin đăng của bạn đã được kiểm duyệt',
        };
        listEl.innerHTML = res
            .slice(0, 3)
            .map((n) => {
                const href = n.payload?.conversationId
                    ? `/messenger/${n.payload.conversationId}`
                    : n.payload?.claimId
                      ? `/claims/${n.payload.claimId}`
                      : n.payload?.postId
                        ? `/posts/${n.payload.postId}`
                        : '/notifications';
                return `<a href="${href}" data-nav class="nav-bell-item">
                    <span class="nav-bell-item-dot${n.read_at ? ' is-read' : ''}"></span>
                    <div>
                        <p>${esc(labels[n.type] || n.type)}</p>
                        <small>${esc(new Date(n.created_at).toLocaleString('vi-VN'))}</small>
                    </div>
                </a>`;
            })
            .join('');
    } catch {}
}

export function header() {
    bindHeaderEvents();
    $('#header').innerHTML =
        `<div class="shell nav">` +
        `<div class="header-left">` +
        `<a href="/" data-nav class="brand"><span class="logo" aria-hidden="true">${icon('logo', 'ico-md', '2')}</span>FindBack</a>` +
        `<nav class="navlinks">` +
        `${navPill('/posts', 'compass', 'Khám phá')}` +
        `${navPill('/map', 'mapPin', 'Bản đồ')}` +
        `${user ? navPill('/messenger', 'messageSquare', 'Tin nhắn') : ''}` +
        `${user ? navPill('/me/posts', 'fileText', 'Tin của tôi') + navPill('/me/claims', 'checkSquare', 'Yêu cầu') : ''}` +
        `</nav>` +
        `</div>` +
        `<div class="navend">` +
        `${user ? bellDropdownMarkup() : ''}` +
        `${
            user
                ? `<a href="/new" data-nav class="cta-orange">${icon('plus', 'ico-sm', '2.2')}<span>Đăng tin</span></a>` +
                  userDropdownMarkup(user)
                : `${link('/login', 'Đăng nhập', 'nav-login-link')}<a href="/new?type=LOST" data-nav class="cta-orange">${icon('plus', 'ico-sm', '2.2')}<span>Đăng tin thất lạc</span></a>`
        }` +
        `</div></div>`;
    hydrateBellNotifications();
}
