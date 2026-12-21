import { icon, initials } from '../../components/icons.js';
import { formatDate, formatDateTime, formatTime, t } from '../../utils/preferences.js';
import { esc } from '../../components/ui.js';

export function formatShortTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (d.toDateString() === new Date().toDateString()) {
        return formatTime(iso);
    }
    return formatDate(iso, { day: '2-digit', month: '2-digit' });
}

export function formatFullDateTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return '';
    return formatDateTime(iso);
}

export function avatarHtml(peer, escFn) {
    if (peer?.avatar_key) {
        return `<img src="${escFn(peer.avatar_key)}" alt="${escFn(peer.display_name || '')}">`;
    }
    return `<span>${escFn(initials(peer?.display_name || 'FB'))}</span>`;
}

export function handoverSummary(h) {
    if (!h || !h.postId) return null;
    let statusText = t('messenger.handoverNotConfirmed');
    let statusCls = 'is-open';
    if (h.completed) {
        statusText = t('messenger.handoverCompleted2');
        statusCls = 'is-done';
    } else if (h.myConfirmed) {
        statusText = t('messenger.handoverWaitingPeer');
        statusCls = 'is-waiting';
    } else if (h.peerConfirmed) {
        statusText = t('messenger.handoverWaitingYou');
        statusCls = 'is-waiting';
    }
    let actionHtml = '';
    if (h.canConfirm) {
        const label = t(h.peerConfirmed ? 'messenger.handoverConfirm12' : 'messenger.handoverFinishBtn');
        actionHtml = `<button type="button" class="primary fb-msg-handover-btn" data-chat-action="confirm-handover">${icon('checkCircle', 'ico-xs', '2')}<span>${esc(label)}</span></button>`;
    } else if (h.completed && h.canReview) {
        actionHtml = `<button type="button" class="secondary fb-msg-handover-btn" data-chat-action="review-handover">${icon('star', 'ico-xs', '2')}<span>${esc(t('messenger.handoverReviewBtn'))}</span></button>`;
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
