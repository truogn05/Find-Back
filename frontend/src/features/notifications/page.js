import { api } from '../../services/api.js';
import { head, btn, esc, date, link, empty, pager } from '../../components/ui.js';

const LABELS = {
    NEW_LOGIN: 'Có phiên đăng nhập mới',
    MATCH: 'Có gợi ý mới',
    MODERATED: 'Tin đã được kiểm duyệt',
    MESSAGE: 'Tin nhắn mới',
    CLAIM_SUBMITTED: 'Có yêu cầu nhận đồ',
    CLAIM_ACCEPTED: 'Yêu cầu được chấp nhận',
    CLAIM_CANCELLED: 'Yêu cầu bị hủy',
    CLAIM_REJECTED: 'Yêu cầu bị từ chối',
    CLAIM_DISPUTED: 'Có tranh chấp',
    CLAIM_COMPLETED: 'Bàn giao hoàn tất',
    CONFIRMED: 'Đối tác đã xác nhận bàn giao',
    CANCEL_INTENT: 'Ý định hủy thay đổi',
    CHAT_REQUEST: 'Yêu cầu trò chuyện mới',
    CHAT_MESSAGE: 'Tin nhắn mới',
    WATCH_MATCH: 'Có tin phù hợp theo dõi',
    APPOINTMENT: 'Lịch bàn giao thay đổi',
    APPOINTMENT_REMINDER: 'Sắp đến lịch bàn giao',
    QR_VERIFIED: 'Mã bàn giao đã được kiểm tra',
    POST_EXPIRING: 'Tin đã quá 25 ngày',
};

function notificationLink(payload) {
    if (payload.conversationId) return link('/messenger/' + payload.conversationId, 'Xem tin nhắn');
    if (payload.claimId) return link('/claims/' + payload.claimId, 'Xem yêu cầu');
    if (payload.postId) return link('/posts/' + payload.postId, 'Xem tin');
    return '';
}

function renderNotificationRow(n) {
    const newBadge = !n.read_at ? '<span class="badge found">Mới</span>' : '';
    const readBtn = !n.read_at ? btn('Đã đọc', 'read', 'secondary', { id: n.id }) : '';
    return `<div class="listrow"><div><h3>${esc(LABELS[n.type] || n.type)} ${newBadge}</h3><p>${date(n.created_at)}</p>${notificationLink(n.payload)}</div>${readBtn}</div>`;
}

export async function notifications() {
    const r = await api('/notifications?' + location.search.slice(1));
    const listHtml = r.data.length
        ? r.data.map(renderNotificationRow).join('')
        : empty('Chưa có thông báo.');
    return (
        head('Thông báo') +
        `<div class="actions fb-list-actions">${btn('Đọc tất cả', 'read-all')}</div><div class="list">${listHtml}</div>${pager(r.meta)}`
    );
}
