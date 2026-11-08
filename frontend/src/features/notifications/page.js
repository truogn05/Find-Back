import { api } from '../../services/api.js';
import { head, btn, esc, date, link, empty, pager } from '../../components/ui.js';

export async function notifications() {
    const r = await api('/notifications?' + location.search.slice(1));
    const labels = {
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
    return (
        head('Thông báo') +
        `<div class="actions" style="margin-bottom:15px">${btn('Đọc tất cả', 'read-all')}</div><div class="list">${r.data.length ? r.data.map((n) => `<div class="listrow"><div><h3>${esc(labels[n.type] || n.type)} ${!n.read_at ? '<span class="badge found">Mới</span>' : ''}</h3><p>${date(n.created_at)}</p>${n.payload.conversationId ? link('/messenger/' + n.payload.conversationId, 'Xem tin nhắn') : n.payload.claimId ? link('/claims/' + n.payload.claimId, 'Xem yêu cầu') : n.payload.postId ? link('/posts/' + n.payload.postId, 'Xem tin') : ''}</div>${!n.read_at ? btn('Đã đọc', 'read', 'secondary', { id: n.id }) : ''}</div>`).join('') : empty('Chưa có thông báo.')}</div>${pager(r.meta)}`
    );
}
