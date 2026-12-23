import { icon } from '../../components/icons.js';
import { t } from '../../utils/preferences.js';
import { avatarHtml, formatFullDateTime, formatShortTime, handoverSummary } from './helpers.js';

const WAVE_STICKER_TOKEN = '[sticker:wave]';

export function renderEmptyThreadMarkup(c, esc) {
    const canGreet = c && ['ACTIVE', 'REQUESTED'].includes(c.status) && !c.blocked;
    const suggestions = canGreet
        ? `<button type="button" class="fb-msg-wave-btn" data-quick="${WAVE_STICKER_TOKEN}">${icon('handWave', 'ico-lg', '1.75')}<span>${esc(t('messenger.waveLabel'))}</span></button>
           <button type="button" class="fb-msg-greet-chip" data-quick="${esc(t('messenger.greetSuggestText'))}">${esc(t('messenger.greetSuggestLabel'))}</button>`
        : '';
    return `<div class="fb-msg-empty-state"><p class="fb-msg-empty-center">${esc(t('messenger.emptyThread'))}</p>${suggestions}</div>`;
}

export function renderInboxItems(filtered, active, esc) {
    if (!filtered.length) {
        return `<div class="fb-msg-inbox-empty">${esc(t('messenger.inboxEmpty'))}</div>`;
    }
    return filtered
        .map((item) => {
            const isSel = active === item.id;
            const lastText = item.last?.body
                ? item.last.body === WAVE_STICKER_TOKEN
                    ? t('messenger.waveStickerPreview')
                    : item.last.body
                : t(item.status === 'REQUESTED' ? 'messenger.waitingAccept' : 'messenger.noMessages');
            const peerName = item.peer?.display_name || t('messenger.findbackUser');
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
    const peerName = c.peer?.display_name || t('messenger.findbackUser');
    const statusBadge = c.blocked
        ? `<span class="badge hidden">${esc(t('messenger.statusBlocked'))}</span>`
        : c.status === 'REQUESTED'
          ? `<span class="badge pending">${esc(t('messenger.waitingAccept'))}</span>`
          : `<span class="badge open">${esc(t('messenger.statusActive'))}</span>`;
    const onlineCls = c.online ? ' is-online' : '';
    return `
        <div class="fb-msg-peer">
            <button type="button" id="msg-mobile-back" class="fb-icon-btn fb-msg-back-btn" aria-label="${esc(t('common.back'))}">${icon('arrowLeft', 'ico-sm', '2')}</button>
            <a href="/users/${esc(c.peer?.id || '')}" data-nav class="fb-msg-peer-link">
                <div class="fb-avatar-box fb-msg-head-avatar">${avatarHtml(c.peer, esc)}<span class="fb-online-dot${onlineCls}"></span></div>
                <div class="fb-msg-min0">
                    <div class="fb-msg-peer-title-row"><strong class="fb-msg-peer-name">${esc(peerName)}</strong>${statusBadge}</div>
                    <div class="fb-msg-peer-status">${esc(t(c.online ? 'post.online' : 'post.offline'))}</div>
                </div>
            </a>
        </div>
        <div class="fb-msg-head-actions">
            <button type="button" id="toggle-thread-search" class="fb-icon-btn" title="${esc(t('messenger.searchInChatTitle'))}">${icon('search', 'ico-sm', '1.8')}</button>
            <a href="/users/${esc(c.peer?.id || '')}" data-nav class="fb-util-btn fb-msg-profile-btn">${icon('user', 'ico-xs', '1.8')}<span>${esc(t('messenger.profileBtn'))}</span></a>
            <button type="button" id="toggle-right-panel" class="fb-icon-btn${showRightContext ? ' is-active' : ''}" title="${esc(t('messenger.convInfoTitle'))}">${icon('panelRight', 'ico-sm', '1.8')}</button>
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
               <p class="fb-tag-heading fb-msg-tag-sm">${esc(t('messenger.handoverCardTitle'))}</p>
               <a href="/posts/${esc(c.handover.postId)}" data-nav class="fb-msg-handover-title">${esc(c.handover.postTitle || t('messenger.viewPost'))}</a>
               <div class="fb-msg-handover-status ${hInfo.statusCls}">${icon(c.handover.completed ? 'checkCircle' : 'shieldCheck', 'ico-xs', '2')}<span>${esc(hInfo.statusText)}</span></div>
               ${handoverAction}
           </div>`
        : '';
    const pinBadge = c.own.pinned ? `<span class="fb-manage-state is-active">${esc(t('messenger.pinnedState'))}</span>` : '';
    const muteBadge = c.own.muted ? `<span class="fb-manage-state is-warn">${esc(t('messenger.mutedState'))}</span>` : '';

    return `
        <div class="fb-msg-right-profile">
            <div class="fb-avatar-box fb-msg-right-avatar">${avatarHtml(c.peer, esc)}<span class="fb-online-dot${c.online ? ' is-online' : ''}"></span></div>
            <div><h3 class="fb-msg-right-name">${esc(c.peer.display_name)}</h3>${handleHtml}</div>
            <a href="/users/${esc(c.peer.id)}" data-nav class="fb-util-btn fb-msg-right-profile-btn">${icon('user', 'ico-xs', '2')}<span>${esc(t('messenger.openProfileBtn'))}</span></a>
        </div>
        ${handoverCard}
        <div><p class="fb-tag-heading fb-msg-tag-md">${esc(t('messenger.mediaTitle'))}</p><div id="right-media-grid" class="fb-media-grid"></div></div>
        <div class="fb-msg-manage-section">
            <p class="fb-tag-heading fb-msg-tag-sm">${esc(t('messenger.manageTitle'))}</p>
            <button type="button" class="fb-manage-btn" data-chat-action="pin"><span class="fb-manage-label">${icon('pin', 'ico-sm', '1.8')}<span>${esc(t(c.own.pinned ? 'messenger.unpin' : 'messenger.pin'))}</span></span>${pinBadge}</button>
            <button type="button" class="fb-manage-btn" data-chat-action="mute"><span class="fb-manage-label">${icon('bellOff', 'ico-sm', '1.8')}<span>${esc(t(c.own.muted ? 'messenger.unmute' : 'messenger.mute'))}</span></span>${muteBadge}</button>
            <button type="button" class="fb-manage-btn" data-chat-action="archive"><span class="fb-manage-label">${icon('archive', 'ico-sm', '1.8')}<span>${esc(t(c.own.archived ? 'messenger.unarchive' : 'messenger.archive'))}</span></span></button>
            <button type="button" class="fb-manage-btn is-danger" data-chat-action="${c.blocked ? 'unblock' : 'block'}"><span class="fb-manage-label">${icon('ban', 'ico-sm', '1.8')}<span>${esc(t(c.blocked ? 'messenger.unblock' : 'messenger.block'))}</span></span></button>
        </div>`;
}

export function renderBanners(c, userId, $, esc) {
    const banner = $('#pending-banner');
    if (c.status === 'REQUESTED' && !c.blocked) {
        banner.hidden = false;
        banner.innerHTML =
            c.requestedBy !== userId
                ? `<span><strong>${esc(t('messenger.pendingIncomingTitle'))}</strong> ${esc(t('messenger.pendingIncomingDesc'))}</span><div class="fb-msg-banner-btns"><button type="button" class="primary fb-msg-banner-btn" data-chat-action="accept">${esc(t('messenger.accept'))}</button><button type="button" class="secondary fb-msg-banner-btn" data-chat-action="decline">${esc(t('messenger.decline'))}</button></div>`
                : `<span><strong>${esc(t('messenger.pendingOutgoingTitle'))}</strong> ${esc(t('messenger.pendingOutgoingDesc'))}</span>`;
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
        hb.innerHTML = `<div class="fb-handover-banner-info">${icon(c.handover.completed ? 'checkCircle' : 'shieldCheck', 'ico-sm', '2')}<div><a href="/posts/${esc(c.handover.postId)}" data-nav class="fb-handover-post-link">${esc(c.handover.postTitle || t('messenger.viewPost'))}</a><div class="fb-handover-sub">${esc(hInfo.statusText)}</div></div></div>${hbActions}`;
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
    if (m._optimistic === 'sending') receiptText = t('messenger.receiptSending');
    else if (m._optimistic === 'failed') {
        receiptText = t('messenger.receiptFailed');
        receiptCls = ' class="fb-msg-receipt-failed"';
    } else if (isLatestMine) {
        receiptText =
            c?.remote?.read_at >= m.created_at
                ? t('messenger.receiptSeen')
                : c?.remote?.delivered_at >= m.created_at
                  ? t('messenger.receiptDelivered')
                  : t('messenger.receiptSent');
    }
    const fullTime = formatFullDateTime(m.created_at);
    const replyText = m.reply_id
        ? merged.find((r) => r.id === m.reply_id)?.body?.slice(0, 80) || t('messenger.prevMessage')
        : '';
    const msgPreview = m.body
        ? m.body.slice(0, 70)
        : m.image
          ? t('messenger.attachedImage')
          : t('messenger.msgFallback');
    const moreMenu =
        m.removed_at || m._optimistic
            ? ''
            : `<div class="fb-msg-more-wrap">
                   <button type="button" class="fb-msg-more-btn" data-msg-more="${esc(m.id)}" aria-label="${esc(t('messenger.msgOptionsAria'))}" aria-expanded="false">${icon('moreVertical', 'ico-xs', '2')}</button>
                   <div class="fb-msg-more-menu" hidden role="menu">
                       <button type="button" role="menuitem" data-message="${esc(m.id)}" data-msg-body="${esc(msgPreview)}" data-chat-action="reply">${esc(t('messenger.reply'))}</button>
                       <button type="button" role="menuitem" class="${mine ? 'is-danger' : ''}" data-message="${esc(m.id)}" data-chat-action="${mine ? 'recall' : 'report'}">${esc(t(mine ? 'messenger.recall' : 'messenger.report'))}</button>
                   </div>
               </div>`;
    const attachedAlt = esc(t('messenger.attachedAlt'));
    const imgTag = m.image
        ? m._optimistic
            ? `<img class="fb-bubble-img" src="${esc(m.image)}" alt="${attachedAlt}">`
            : `<img class="fb-bubble-img" data-chat-image="${esc(m.image)}" alt="${attachedAlt}">`
        : '';
    const sendingCls = m._optimistic === 'sending' ? ' is-sending' : '';
    const tooltipHtml = fullTime
        ? `<span class="fb-bubble-tooltip" role="tooltip">${esc(fullTime)}</span>`
        : '';
    const replyHtml = replyText
        ? `<div class="fb-bubble-reply">${esc(t('messenger.replyPrefix', { text: replyText }))}</div>`
        : '';
    const bodyHtml = m.body
        ? m.body === WAVE_STICKER_TOKEN && !m.removed_at
            ? `<div class="fb-sticker-wave">${icon('handWave', 'ico-lg', '1.75')}<span>${esc(t('messenger.waveBubbleText'))}</span></div>`
            : `<div>${esc(m.body)}</div>`
        : '';
    const metaHtml = receiptText ? `<div class="fb-bubble-meta"><span${receiptCls}>${esc(receiptText)}</span></div>` : '';
    return `<div class="fb-bubble-row${mine ? ' is-mine' : ''}">
        <div class="fb-bubble-col">
            <div class="fb-bubble-line">${moreMenu}<div class="fb-bubble${sendingCls}" tabindex="0">${tooltipHtml}${replyHtml}${imgTag}${bodyHtml}</div></div>
            ${metaHtml}
        </div>
    </div>`;
}
