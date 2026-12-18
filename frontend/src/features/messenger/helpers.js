import { icon, initials } from '../../components/icons.js';

export function formatShortTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (d.toDateString() === new Date().toDateString()) {
        return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

export function formatFullDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return '';
    return d.toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

export function avatarHtml(peer, esc) {
    if (peer?.avatar_key) {
        return `<img src="${esc(peer.avatar_key)}" alt="${esc(peer.display_name || '')}">`;
    }
    return `<span>${esc(initials(peer?.display_name || 'FB'))}</span>`;
}

export function handoverSummary(h) {
    if (!h || !h.postId) return null;
    let statusText = 'Chưa xác nhận bàn giao';
    let statusCls = 'is-open';
    if (h.completed) {
        statusText = 'Đã hoàn tất bàn giao (2/2)';
        statusCls = 'is-done';
    } else if (h.myConfirmed) {
        statusText = 'Đã xác nhận phía bạn (1/2) · Chờ đối phương';
        statusCls = 'is-waiting';
    } else if (h.peerConfirmed) {
        statusText = 'Đối phương đã xác nhận (1/2) · Chờ bạn xác nhận';
        statusCls = 'is-waiting';
    }
    let actionHtml = '';
    if (h.canConfirm) {
        const label = h.peerConfirmed ? 'Xác nhận hoàn tất (1/2)' : 'Hoàn tất bàn giao';
        actionHtml = `<button type="button" class="primary fb-msg-handover-btn" data-chat-action="confirm-handover">${icon('checkCircle', 'ico-xs', '2')}<span>${label}</span></button>`;
    } else if (h.completed && h.canReview) {
        actionHtml = `<button type="button" class="secondary fb-msg-handover-btn" data-chat-action="review-handover">${icon('star', 'ico-xs', '2')}<span>Đánh giá bàn giao</span></button>`;
    }
    return { statusText, statusCls, actionHtml };
}

export function getMergedRows(pendingByConv, cid, serverRows) {
    const rows = Array.isArray(serverRows) ? serverRows : [];
    const pending = pendingByConv.get(cid) || [];
    if (!pending.length) return rows;
    const serverClientIds = new Set(rows.map((r) => r.client_id).filter(Boolean));
    const remaining = pending.filter((p) => !serverClientIds.has(p.client_id));
    if (remaining.length !== pending.length) {
        if (remaining.length) pendingByConv.set(cid, remaining);
        else pendingByConv.delete(cid);
    }
    return remaining.length ? [...rows, ...remaining] : rows;
}
