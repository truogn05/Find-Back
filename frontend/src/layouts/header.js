import { user, get, post } from '../services/api.js';
import { $ } from '../utils/dom.js';
import { esc } from '../components/ui.js';
import { toast } from '../components/toast.js';
import { getLocale } from '../utils/preferences.js';
import { isAdminPathActive, renderAdminHeaderMarkup, renderPublicHeaderMarkup } from './header/markup.js';

let listenersBound = false;
let lastHeaderKey = null;
let lastBellFetchAt = 0;
let lastAdminBadgeAt = 0;

const NOTIF_LABELS = {
    CLAIM_SUBMITTED: 'Có yêu cầu nhận đồ mới cho tin của bạn',
    CLAIM_ACCEPTED: 'Yêu cầu nhận đồ đã được chấp nhận',
    CLAIM_REJECTED: 'Yêu cầu nhận đồ đã bị từ chối',
    CLAIM_COMPLETED: 'Bàn giao đồ đã hoàn tất',
    CLAIM_CANCELLED: 'Yêu cầu nhận đồ đã bị hủy',
    CLAIM_DISPUTED: 'Có tranh chấp mới cần xử lý',
    DISPUTE_RESOLVED: 'Tranh chấp đã được phân xử',
    CHAT_MESSAGE: 'Bạn có tin nhắn mới trong hộp thư',
    CHAT_REQUEST: 'Bạn có lời mời trò chuyện mới',
    MATCH: 'Có tin đối ứng mới phù hợp',
    WATCH_MATCH: 'Có tin mới khớp từ khóa theo dõi',
    MODERATED: 'Tin đăng của bạn đã được kiểm duyệt',
    NEW_LOGIN: 'Phát hiện đăng nhập mới vào tài khoản',
};

async function hydrateAdminOpenBadge(force = false) {
    if (!user || user.role !== 'ADMIN') return;
    if (!force && Date.now() - lastAdminBadgeAt < 45000) return;
    lastAdminBadgeAt = Date.now();
    try {
        const res = await get('/admin/all-reports?limit=1');
        const openCount = Number(res?.meta?.openCount || 0);
        const badge = $('#admin-open-reports-badge');
        const dot = $('#admin-bell-dot');
        if (badge) { badge.textContent = String(openCount); badge.hidden = openCount <= 0; }
        if (dot) dot.hidden = openCount <= 0;
    } catch {}
}

async function hydrateBellNotifications(force = false) {
    if (!user || (!force && Date.now() - lastBellFetchAt < 60000)) return;
    lastBellFetchAt = Date.now();
    try {
        const res = await get('/notifications?limit=4');
        const listEl = $('#header-bell-list');
        const dotEl = $('#header-bell-dot');
        if (!listEl || !Array.isArray(res)) return;
        if (!res.length) {
            if (dotEl) dotEl.hidden = true;
            return (listEl.innerHTML = '<div class="nav-bell-empty">Chưa có thông báo mới.</div>');
        }
        if (dotEl) dotEl.hidden = !res.some((n) => !n.read_at);
        listEl.innerHTML = res.slice(0, 3).map((n) => {
            const href = n.payload?.conversationId
                ? `/messenger/${n.payload.conversationId}`
                : n.payload?.claimId
                  ? `/claims/${n.payload.claimId}`
                  : n.payload?.postId
                    ? `/posts/${n.payload.postId}`
                    : '/notifications';
            return `<a href="${href}" data-nav class="nav-bell-item"><span class="nav-bell-item-dot${n.read_at ? ' is-read' : ''}"></span><div><p>${esc(NOTIF_LABELS[n.type] || n.type)}</p><small>${esc(new Date(n.created_at).toLocaleString('vi-VN'))}</small></div></a>`;
        }).join('');
    } catch {}
}

function bindHeaderEvents() {
    if (listenersBound) return;
    listenersBound = true;
    document.addEventListener('click', async (ev) => {
        const bellDrop = $('#header-bell-dropdown');
        const userDrop = $('#header-user-dropdown');
        if (ev.target.closest('#admin-header-export-csv')) {
            ev.preventDefault();
            if (userDrop) userDrop.hidden = true;
            try {
                const [data, { exportAnalyticsCsv }] = await Promise.all([get('/admin/insights?range=7d'), import('../features/admin/charts.js')]);
                exportAnalyticsCsv(data);
                toast('Đã xuất báo cáo hệ thống (CSV)');
            } catch (err) { toast(err.message || 'Không thể xuất báo cáo CSV.'); }
            return;
        }
        if (ev.target.closest('#header-bell-btn')) {
            ev.stopPropagation();
            if (userDrop) userDrop.hidden = true;
            if (bellDrop) bellDrop.hidden = !bellDrop.hidden;
            return;
        }
        if (ev.target.closest('#header-user-btn')) {
            ev.stopPropagation();
            if (bellDrop) bellDrop.hidden = true;
            if (userDrop) userDrop.hidden = !userDrop.hidden;
            return;
        }
        if (ev.target.closest('#header-read-all')) {
            ev.preventDefault();
            try {
                await post('/notifications/read-all');
                toast('Đã đánh dấu đọc tất cả.');
                if (bellDrop) bellDrop.hidden = true;
                header(null, { forceBell: true });
            } catch (err) { toast(err.message); }
            return;
        }
        if (ev.target.closest('#header-bell-dropdown a, #header-user-dropdown a')) {
            if (bellDrop) bellDrop.hidden = true;
            if (userDrop) userDrop.hidden = true;
            return;
        }
        if (!ev.target.closest('#header-bell-wrap') && bellDrop) bellDrop.hidden = true;
        if (!ev.target.closest('#header-user-wrap') && userDrop) userDrop.hidden = true;
    });
}

export function header(overrideUser = null, { forceBell = false } = {}) {
    bindHeaderEvents();
    const u = overrideUser || user;
    const isAdmin = u?.role === 'ADMIN';
    const key = [u?.id || '', u?.displayName || '', u?.username || '', u?.avatarDataUrl || '', u?.role || '', getLocale()].join('|');
    const host = $('#header');
    if (lastHeaderKey === key && host?.firstElementChild) {
        if (isAdmin) {
            host.querySelectorAll('#admin-nav a[data-nav], #admin-mobile-nav a[data-nav]').forEach((a) =>
                a.classList.toggle('is-active', isAdminPathActive(a.getAttribute('href'), location.pathname))
            );
            const ud = $('#header-user-dropdown');
            if (ud) ud.hidden = true;
            return hydrateAdminOpenBadge(forceBell);
        }
        host.querySelectorAll('.navlinks a[data-nav]').forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === location.pathname));
        const bd = $('#header-bell-dropdown');
        const ud = $('#header-user-dropdown');
        if (bd) bd.hidden = true;
        if (ud) ud.hidden = true;
        if (user) hydrateBellNotifications(forceBell);
        return;
    }
    lastHeaderKey = key;
    if (isAdmin) {
        host.innerHTML = renderAdminHeaderMarkup(u);
        return hydrateAdminOpenBadge(forceBell);
    }
    host.innerHTML = renderPublicHeaderMarkup(u);
    if (user) hydrateBellNotifications(forceBell);
}
