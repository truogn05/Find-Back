import { icon } from '../../components/icons.js';
import { avatarHtml, formatFullDateTime, formatShortTime, handoverSummary } from './helpers.js';

export function renderInboxItems(filtered, active, esc) {
    if (!filtered.length) {
        return '<div class="fb-msg-inbox-empty">Không có cuộc trò chuyện nào trong mục này.</div>';
    }
    return filtered
        .map((item) => {
            const isSel = active === item.id;
            const lastText = item.last?.body
                ? item.last.body
                : item.status === 'REQUESTED'
                  ? 'Chờ chấp nhận'
                  : 'Chưa có tin nhắn';
            const peerName = item.peer?.display_name || 'Người dùng FindBack';
            const pinIco = item.own.pinned ? icon('pin', 'ico-2xs', '2') : '';
            const muteIco = item.own.muted ? icon('bellOff', 'ico-2xs', '2') : '';
            const unreadBadge = item.unread ? `<span class="fb-msg-unread">${item.unread}</span>` : '';
            return `<a class="fb-msg-item${isSel ? ' is-active' : ''}" href="/messenger/${esc(item.id)}" data-open-conv="${esc(item.id)}">
                <div class="fb-msg-item-avatar">${avatarHtml(item.peer, esc)}<span class="fb-online-dot${item.online ? ' is-online' : ''}"></span></div>
                <div class="fb-msg-item-body">
                    <div class="fb-msg-item-top">
                        <span class="fb-msg-item-name"><span>${esc(peerName)}</span>${pinIco}${muteIco}</span>
                        <span class="fb-msg-item-time">${esc(formatShortTime(item.last?.created_at))}</span>
                    </div>
                    <div class="fb-msg-item-bottom"><p class="fb-msg-item-last">${esc(lastText)}</p>${unreadBadge}</div>
                </div>
            </a>`;
        })
        .join('');
}

export function renderThreadHeadMarkup(c, showRightContext, esc) {
    const peerName = c.peer?.display_name || 'Người dùng FindBack';
    const statusBadge = c.blocked
        ? '<span class="badge hidden">Đã chặn</span>'
        : c.status === 'REQUESTED'
          ? '<span class="badge pending">Chờ chấp nhận</span>'
          : '<span class="badge open">Đang trao đổi</span>';
    const onlineCls = c.online ? ' is-online' : '';
    return `
        <div class="fb-msg-peer">
            <a href="/users/${esc(c.peer?.id || '')}" data-nav class="fb-msg-peer-link">
                <div class="fb-avatar-box fb-msg-head-avatar">${avatarHtml(c.peer, esc)}<span class="fb-online-dot${onlineCls}"></span></div>
                <div class="fb-msg-min0">
                    <div class="fb-msg-peer-title-row"><strong class="fb-msg-peer-name">${esc(peerName)}</strong>${statusBadge}</div>
                    <div class="fb-msg-peer-status">${c.online ? 'Đang hoạt động' : 'Ngoại tuyến'}</div>
                </div>
            </a>
        </div>
        <div class="fb-msg-head-actions">
            <button type="button" id="toggle-thread-search" class="fb-icon-btn" title="Tìm trong tin nhắn">${icon('search', 'ico-sm', '1.8')}</button>
            <a href="/users/${esc(c.peer?.id || '')}" data-nav class="fb-util-btn fb-msg-profile-btn">${icon('user', 'ico-xs', '1.8')}<span>Trang cá nhân</span></a>
            <button type="button" id="toggle-right-panel" class="fb-icon-btn${showRightContext ? ' is-active' : ''}" title="Thông tin hội thoại">${icon('panelRight', 'ico-sm', '1.8')}</button>
        </div>`;
}

export function renderRightPanelMarkup(c, esc) {
    const handle = c.peer?.username ? `@${c.peer.username}` : '';
    const handleHtml = handle ? `<p class="fb-msg-right-handle">${esc(handle)}</p>` : '';
    const hInfo = handoverSummary(c.handover);
    const handoverAction = hInfo?.actionHtml
        ? `<div class="fb-msg-handover-actions">${hInfo.actionHtml}</div>`
        : '';
    const handoverCard = c.handover?.postId
        ? `<div class="fb-msg-handover-card">
               <p class="fb-tag-heading fb-msg-tag-sm">Tin đăng &amp; bàn giao</p>
               <a href="/posts/${esc(c.handover.postId)}" data-nav class="fb-msg-handover-title">${esc(c.handover.postTitle || 'Xem tin đăng')}</a>
               <div class="fb-msg-handover-status ${hInfo.statusCls}">${icon(c.handover.completed ? 'checkCircle' : 'shieldCheck', 'ico-xs', '2')}<span>${esc(hInfo.statusText)}</span></div>
               ${handoverAction}
           </div>`
        : '';
    const pinBadge = c.own.pinned ? '<span class="fb-manage-state is-active">Đang ghim</span>' : '';
    const muteBadge = c.own.muted ? '<span class="fb-manage-state is-warn">Đang tắt</span>' : '';

    return `
        <div class="fb-msg-right-profile">
            <div class="fb-avatar-box fb-msg-right-avatar">${avatarHtml(c.peer, esc)}<span class="fb-online-dot${c.online ? ' is-online' : ''}"></span></div>
            <div><h3 class="fb-msg-right-name">${esc(c.peer.display_name)}</h3>${handleHtml}</div>
            <a href="/users/${esc(c.peer.id)}" data-nav class="fb-util-btn fb-msg-right-profile-btn">${icon('user', 'ico-xs', '2')}<span>Mở trang cá nhân</span></a>
        </div>
        ${handoverCard}
        <div><p class="fb-tag-heading fb-msg-tag-md">File phương tiện</p><div id="right-media-grid" class="fb-media-grid"></div></div>
        <div class="fb-msg-manage-section">
            <p class="fb-tag-heading fb-msg-tag-sm">Quản lý cuộc trò chuyện</p>
            <button type="button" class="fb-manage-btn" data-chat-action="pin"><span class="fb-manage-label">${icon('pin', 'ico-sm', '1.8')}<span>${c.own.pinned ? 'Bỏ ghim hội thoại' : 'Ghim lên đầu'}</span></span>${pinBadge}</button>
            <button type="button" class="fb-manage-btn" data-chat-action="mute"><span class="fb-manage-label">${icon('bellOff', 'ico-sm', '1.8')}<span>${c.own.muted ? 'Bật thông báo' : 'Tắt thông báo'}</span></span>${muteBadge}</button>
            <button type="button" class="fb-manage-btn" data-chat-action="archive"><span class="fb-manage-label">${icon('archive', 'ico-sm', '1.8')}<span>${c.own.archived ? 'Bỏ lưu trữ' : 'Lưu trữ cuộc trò chuyện'}</span></span></button>
            <button type="button" class="fb-manage-btn is-danger" data-chat-action="${c.blocked ? 'unblock' : 'block'}"><span class="fb-manage-label">${icon('ban', 'ico-sm', '1.8')}<span>${c.blocked ? 'Bỏ chặn người dùng' : 'Chặn người dùng'}</span></span></button>
        </div>`;
}

export function renderBanners(c, userId, $, esc) {
    const banner = $('#pending-banner');
    if (c.status === 'REQUESTED' && !c.blocked) {
        banner.hidden = false;
        banner.innerHTML =
            c.requestedBy !== userId
                ? `<span><strong>Yêu cầu trò chuyện mới:</strong> Chấp nhận để bắt đầu trao đổi.</span><div class="fb-msg-banner-btns"><button type="button" class="primary fb-msg-banner-btn" data-chat-action="accept">Chấp nhận</button><button type="button" class="secondary fb-msg-banner-btn" data-chat-action="decline">Từ chối</button></div>`
                : '<span><strong>Đang chờ xác nhận:</strong> Đang chờ đối phương chấp nhận yêu cầu trò chuyện của bạn.</span>';
    } else {
        banner.hidden = true;
    }

    const hb = $('#handover-banner');
    const hInfo = handoverSummary(c.handover);
    const showHb =
        hb &&
        hInfo &&
        c.status === 'ACTIVE' &&
        !c.blocked &&
        (c.handover.canConfirm || c.handover.myConfirmed || c.handover.peerConfirmed || c.handover.completed);
    if (showHb) {
        const hbActions = hInfo.actionHtml
            ? `<div class="fb-handover-banner-actions">${hInfo.actionHtml}</div>`
            : '';
        hb.hidden = false;
        hb.className = `fb-handover-banner ${hInfo.statusCls}`;
        hb.innerHTML = `<div class="fb-handover-banner-info">${icon(c.handover.completed ? 'checkCircle' : 'shieldCheck', 'ico-sm', '2')}<div><a href="/posts/${esc(c.handover.postId)}" data-nav class="fb-handover-post-link">${esc(c.handover.postTitle || 'Tin đăng')}</a><div class="fb-handover-sub">${esc(hInfo.statusText)}</div></div></div>${hbActions}`;
    } else if (hb) {
        hb.hidden = true;
        hb.innerHTML = '';
    }
}

export function renderBubbleRow(m, idx, merged, c, userId, esc) {
    const mine = m.sender_id === userId;
    const isLatestMine = mine && idx === merged.length - 1 && !m.removed_at;
    let receiptText = '';
    let receiptCls = '';
    if (m._optimistic === 'sending') receiptText = 'Đang gửi…';
    else if (m._optimistic === 'failed') {
        receiptText = 'Gửi thất bại';
        receiptCls = ' class="fb-msg-receipt-failed"';
    } else if (isLatestMine) {
        receiptText =
            c?.remote?.read_at >= m.created_at
                ? 'Đã xem'
                : c?.remote?.delivered_at >= m.created_at
                  ? 'Đã nhận'
                  : 'Đã gửi';
    }
    const fullTime = formatFullDateTime(m.created_at);
    const replyText = m.reply_id
        ? merged.find((r) => r.id === m.reply_id)?.body?.slice(0, 80) || 'Tin trước đó'
        : '';
    const msgPreview = m.body ? m.body.slice(0, 70) : m.image ? 'Hình ảnh đính kèm' : 'Tin nhắn';
    const moreMenu =
        m.removed_at || m._optimistic
            ? ''
            : `<div class="fb-msg-more-wrap">
                   <button type="button" class="fb-msg-more-btn" data-msg-more="${esc(m.id)}" aria-label="Tùy chọn tin nhắn" aria-expanded="false">${icon('moreVertical', 'ico-xs', '2')}</button>
                   <div class="fb-msg-more-menu" hidden role="menu">
                       <button type="button" role="menuitem" data-message="${esc(m.id)}" data-msg-body="${esc(msgPreview)}" data-chat-action="reply">Trả lời</button>
                       <button type="button" role="menuitem" class="${mine ? 'is-danger' : ''}" data-message="${esc(m.id)}" data-chat-action="${mine ? 'recall' : 'report'}">${mine ? 'Thu hồi' : 'Báo cáo'}</button>
                   </div>
               </div>`;
    const imgTag = m.image
        ? m._optimistic
            ? `<img class="fb-bubble-img" src="${esc(m.image)}" alt="Ảnh đính kèm">`
            : `<img class="fb-bubble-img" data-chat-image="${esc(m.image)}" alt="Ảnh đính kèm">`
        : '';
    const sendingCls = m._optimistic === 'sending' ? ' is-sending' : '';
    const tooltipHtml = fullTime
        ? `<span class="fb-bubble-tooltip" role="tooltip">${esc(fullTime)}</span>`
        : '';
    const replyHtml = replyText
        ? `<div class="fb-bubble-reply">Trả lời: ${esc(replyText)}</div>`
        : '';
    const bodyHtml = m.body ? `<div>${esc(m.body)}</div>` : '';
    const metaHtml = receiptText ? `<div class="fb-bubble-meta"><span${receiptCls}>${esc(receiptText)}</span></div>` : '';
    return `<div class="fb-bubble-row${mine ? ' is-mine' : ''}">
        <div class="fb-bubble-col">
            <div class="fb-bubble-line">${moreMenu}<div class="fb-bubble${sendingCls}" tabindex="0">${tooltipHtml}${replyHtml}${imgTag}${bodyHtml}</div></div>
            ${metaHtml}
        </div>
    </div>`;
}
