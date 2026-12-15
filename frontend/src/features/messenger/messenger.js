import { icon, initials } from '../../components/icons.js';
import { openHandoverReviewModal } from '../../components/review-modal.js';
import { choose } from '../../components/dialog.js';

function formatShortTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    const now = new Date();
    if (d.toDateString() === now.toDateString()) {
        return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

function formatFullDateTime(iso) {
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

// Messenger owns its own lifecycle, separate from the claim page.
export async function messenger(root, ctx, cid) {
    const { get, post, api, esc, user, toast } = ctx;
    let disposed = false,
        active = cid || '',
        inboxTab = 'all',
        showRightContext = true,
        signature = '',
        lastTyping = 0,
        replyId = null,
        reportTargetMid = null,
        cachedList = [],
        activeConv = null,
        lastRows = [],
        pendingByConv = new Map(),
        controller = new AbortController(),
        blobCache = new Map(),
        running = false,
        pendingReload = false;

    root.innerHTML = `
    <div class="fb-msg-shell">
        <aside class="fb-msg-inbox">
            <div class="fb-msg-inbox-head">
                <h1>Tin nhắn</h1>
                <div class="fb-msg-search-wrap">
                    ${icon('search', 'ico-sm', '1.8')}
                    <input id="inbox-search" type="text" placeholder="Tìm người dùng..." autocomplete="off">
                </div>
                <div class="fb-msg-tabs">
                    <button type="button" class="fb-msg-tab is-active" data-itab="all">Tất cả</button>
                    <button type="button" class="fb-msg-tab" data-itab="pending">Chờ xác nhận</button>
                    <button type="button" class="fb-msg-tab" data-itab="archived">Lưu trữ</button>
                </div>
            </div>
            <div id="inbox-list" class="fb-msg-list"></div>
        </aside>

        <section class="fb-msg-thread">
            <div id="thread-head" class="fb-msg-thread-head"></div>
            <div id="thread-search-bar" class="fb-thread-search-bar" hidden>
                ${icon('search', 'ico-sm', '1.8')}
                <input id="thread-search-input" type="text" placeholder="Tìm trong tin nhắn gần nhất...">
                <button type="button" id="thread-search-close" class="linkbtn" style="font-size:12px">Đóng</button>
            </div>
            <div id="pending-banner" class="fb-pending-banner" hidden></div>
            <div id="handover-banner" class="fb-handover-banner" hidden></div>
            <div id="thread-messages" class="fb-msg-messages">
                <div style="margin:auto;text-align:center;color:#64748b;font-size:13px">Chọn một cuộc trò chuyện để bắt đầu trao đổi.</div>
            </div>
            <div id="thread-typing" class="v2-muted" style="padding:0 18px 4px;font-size:12px"></div>
            <div id="thread-quick-chips" class="fb-quick-chips" hidden>
                <button type="button" class="fb-quick-chip" data-quick="Chào bạn, mình liên hệ để trao đổi xác minh món đồ nhé!">Mình có thông tin về món đồ</button>
                <button type="button" class="fb-quick-chip" data-quick="Bạn mô tả chi tiết hơn để mình đối chiếu nhé?">Xác minh đặc điểm</button>
                <button type="button" class="fb-quick-chip is-accent" id="chat-location">${icon('calendar', 'ico-xs', '2')}<span>Đề xuất lịch bàn giao</span></button>
            </div>
            <form id="thread-compose" class="fb-msg-compose" hidden>
                <label title="Đính kèm ảnh" class="fb-icon-btn" style="cursor:pointer;margin:0">
                    ${icon('image', 'ico-sm', '1.8')}
                    <input name="image" type="file" accept="image/jpeg,image/png,image/webp" hidden>
                </label>
                <div style="flex:1;min-width:0;display:grid;gap:4px">
                    <div id="reply-preview" class="fb-reply-preview" hidden></div>
                    <input name="body" id="msg-body-input" type="text" placeholder="Nhập tin nhắn trao đổi..." maxlength="2000" autocomplete="off">
                </div>
                <button type="submit" class="primary" style="height:40px;border-radius:12px;padding:0 16px;font-size:13px">
                    <span>Gửi</span>
                    ${icon('send', 'ico-xs', '2.2')}
                </button>
            </form>
        </section>

        <aside id="right-context" class="fb-msg-right"></aside>
    </div>

    <dialog id="msg-location-dialog">
        <h3 style="margin-bottom:6px">Đề xuất lịch hẹn bàn giao</h3>
        <p style="font-size:12.5px;margin-bottom:12px">Ưu tiên chọn địa điểm công cộng đông người hoặc Điểm tiếp nhận FindBack.</p>
        <form id="msg-location-form" style="display:grid;gap:12px">
            <label>Địa điểm công cộng<input name="place" required minlength="3" maxlength="160" placeholder="VD: Cổng ĐH Sư Phạm, đường Xuân Thủy"></label>
            <label>Thời gian dự kiến<input name="time" required maxlength="80" placeholder="VD: 17:30 hôm nay"></label>
            <div class="actions" style="justify-content:flex-end">
                <button type="button" class="secondary" id="msg-location-cancel">Hủy</button>
                <button type="submit" class="primary">Chèn vào tin nhắn</button>
            </div>
        </form>
    </dialog>

    <dialog id="msg-report-dialog">
        <h3 style="margin-bottom:10px">Báo cáo tin nhắn vi phạm</h3>
        <form id="msg-report-form" style="display:grid;gap:12px">
            <label>Lý do báo cáo<textarea name="reason" rows="3" required minlength="10" maxlength="1000" placeholder="Mô tả lý do báo cáo (tối thiểu 10 ký tự)..."></textarea></label>
            <div class="actions" style="justify-content:flex-end">
                <button type="button" class="secondary" id="msg-report-cancel">Hủy</button>
                <button type="submit" class="danger">Gửi báo cáo</button>
            </div>
        </form>
    </dialog>

    <dialog id="msg-lightbox-dialog" class="fb-lightbox-dialog">
        <button type="button" id="msg-lightbox-close" class="fb-lightbox-close" aria-label="Đóng">${icon('x', 'ico-md', '2')}</button>
        <img id="msg-lightbox-img" src="" alt="Ảnh đính kèm">
    </dialog>`;

    const $ = (s) => root.querySelector(s);
    const safe =
        (fn) =>
        async (...a) => {
            try {
                await fn(...a);
            } catch (e) {
                toast(e.message);
            }
        };

    async function fetchAuthImageUrl(imgPath) {
        if (blobCache.has(imgPath)) return blobCache.get(imgPath);
        const blob = await api(imgPath.slice(7), 'GET', undefined, true);
        if (disposed) return '';
        const url = URL.createObjectURL(blob);
        blobCache.set(imgPath, url);
        return url;
    }

    function avatarHtml(peer) {
        if (peer?.avatar_key) {
            return `<img src="${esc(peer.avatar_key)}" alt="${esc(peer.display_name || '')}">`;
        }
        return `<span>${esc(initials(peer?.display_name || 'FB'))}</span>`;
    }

    function applyThreadSearchFilter() {
        const q = ($('#thread-search-input')?.value || '').trim().toLowerCase();
        for (const el of $('#thread-messages').children) {
            if (!el.classList.contains('fb-bubble-row')) continue;
            el.hidden = q ? !el.textContent.toLowerCase().includes(q) : false;
        }
    }

    async function renderMediaGallery(rows) {
        const mediaGrid = $('#right-media-grid');
        if (!mediaGrid) return;
        const imgs = rows.filter((m) => m.image && !m.removed_at);
        if (!imgs.length) {
            mediaGrid.innerHTML =
                '<p style="font-size:12px;color:#94a3b8;margin:0;grid-column:1/-1">Chưa có ảnh nào được gửi.</p>';
            return;
        }
        mediaGrid.innerHTML = imgs
            .slice()
            .reverse()
            .map(
                (m) =>
                    `<button type="button" class="fb-media-thumb" data-media-open="${esc(m.image)}" title="Xem ảnh">
                        <img data-auth-img="${esc(m.image)}" alt="Ảnh đã gửi">
                    </button>`
            )
            .join('');
        for (const imgEl of mediaGrid.querySelectorAll('[data-auth-img]')) {
            try {
                const url = await fetchAuthImageUrl(imgEl.dataset.authImg);
                if (!disposed && imgEl.isConnected && url) imgEl.src = url;
            } catch {}
        }
    }

    function handoverSummary(h) {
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
        const actionHtml = h.canConfirm
            ? `<button type="button" class="primary" style="padding:7px 12px;font-size:12px" data-chat-action="confirm-handover">
                   ${icon('checkCircle', 'ico-xs', '2')}
                   <span>${h.peerConfirmed ? 'Xác nhận hoàn tất (1/2)' : 'Hoàn tất bàn giao'}</span>
               </button>`
            : h.completed && h.canReview
              ? `<button type="button" class="secondary" style="padding:7px 12px;font-size:12px" data-chat-action="review-handover">
                     ${icon('star', 'ico-xs', '2')}
                     <span>Đánh giá bàn giao</span>
                 </button>`
              : '';
        return { statusText, statusCls, actionHtml };
    }

    function renderRightPanel(c, rows) {
        const el = $('#right-context');
        if (!el) return;
        el.hidden = !showRightContext || !c;
        if (!c) {
            el.innerHTML = '';
            return;
        }
        const handle = c.peer?.username ? `@${c.peer.username}` : '';
        const hInfo = handoverSummary(c.handover);
        const handoverCard = c.handover?.postId
            ? `<div class="fb-msg-handover-card">
                   <p class="fb-tag-heading" style="margin-bottom:6px">Tin đăng &amp; bàn giao</p>
                   <a href="/posts/${esc(c.handover.postId)}" data-nav class="fb-msg-handover-title">${esc(c.handover.postTitle || 'Xem tin đăng')}</a>
                   <div class="fb-msg-handover-status ${hInfo.statusCls}">
                       ${icon(c.handover.completed ? 'checkCircle' : 'shieldCheck', 'ico-xs', '2')}
                       <span>${esc(hInfo.statusText)}</span>
                   </div>
                   ${hInfo.actionHtml ? `<div class="fb-msg-handover-actions">${hInfo.actionHtml}</div>` : ''}
               </div>`
            : '';
        el.innerHTML = `
            <div class="fb-msg-right-profile">
                <div class="fb-avatar-box" style="width:64px;height:64px;margin:0 auto;font-size:20px">
                    ${avatarHtml(c.peer)}
                    <span class="fb-online-dot${c.online ? ' is-online' : ''}"></span>
                </div>
                <div>
                    <h3 style="margin:0;font-size:15px;font-weight:800">${esc(c.peer.display_name)}</h3>
                    ${handle ? `<p style="margin:2px 0 0;font-size:12px;color:#64748b">${esc(handle)}</p>` : ''}
                </div>
                <a href="/users/${esc(c.peer.id)}" data-nav class="fb-util-btn" style="justify-content:center;background:#edf8f2;border-color:#cfe7dc;color:#0d5c4d">
                    ${icon('user', 'ico-xs', '2')}
                    <span>Mở trang cá nhân</span>
                </a>
            </div>

            ${handoverCard}

            <div>
                <p class="fb-tag-heading" style="margin-bottom:8px">File phương tiện</p>
                <div id="right-media-grid" class="fb-media-grid"></div>
            </div>

            <div style="border-top:1px solid #f1f5f9;padding-top:14px;display:grid;gap:4px">
                <p class="fb-tag-heading" style="margin-bottom:6px">Quản lý cuộc trò chuyện</p>
                <button type="button" class="fb-manage-btn" data-chat-action="pin">
                    <span style="display:inline-flex;align-items:center;gap:8px">${icon('pin', 'ico-sm', '1.8')}<span>${c.own.pinned ? 'Bỏ ghim hội thoại' : 'Ghim lên đầu'}</span></span>
                    <span style="font-size:11px;color:${c.own.pinned ? '#0d5c4d' : '#94a3b8'}">${c.own.pinned ? 'Đang ghim' : ''}</span>
                </button>
                <button type="button" class="fb-manage-btn" data-chat-action="mute">
                    <span style="display:inline-flex;align-items:center;gap:8px">${icon('bellOff', 'ico-sm', '1.8')}<span>${c.own.muted ? 'Bật thông báo' : 'Tắt thông báo'}</span></span>
                    <span style="font-size:11px;color:${c.own.muted ? '#d97706' : '#94a3b8'}">${c.own.muted ? 'Đang tắt' : ''}</span>
                </button>
                <button type="button" class="fb-manage-btn" data-chat-action="archive">
                    <span style="display:inline-flex;align-items:center;gap:8px">${icon('archive', 'ico-sm', '1.8')}<span>${c.own.archived ? 'Bỏ lưu trữ' : 'Lưu trữ cuộc trò chuyện'}</span></span>
                </button>
                <button type="button" class="fb-manage-btn is-danger" data-chat-action="${c.blocked ? 'unblock' : 'block'}">
                    <span style="display:inline-flex;align-items:center;gap:8px">${icon('ban', 'ico-sm', '1.8')}<span>${c.blocked ? 'Bỏ chặn người dùng' : 'Chặn người dùng'}</span></span>
                </button>
            </div>`;
        renderMediaGallery(rows);
    }

    function closeMoreMenus() {
        root.querySelectorAll('.fb-msg-more-wrap.is-open').forEach((wrap) => {
            wrap.classList.remove('is-open');
            const m = wrap.querySelector('.fb-msg-more-menu');
            if (m) m.hidden = true;
            const b = wrap.querySelector('[data-msg-more]');
            b?.setAttribute('aria-expanded', 'false');
        });
    }

    function renderThreadHead(c) {
        const peerName = c.peer?.display_name || 'Người dùng FindBack';
        const statusBadge = c.blocked
            ? '<span class="badge hidden">Đã chặn</span>'
            : c.status === 'REQUESTED'
              ? '<span class="badge pending">Chờ chấp nhận</span>'
              : '<span class="badge open">Đang trao đổi</span>';

        const headHtml = `
            <div class="fb-msg-peer">
                <a href="/users/${esc(c.peer?.id || '')}" data-nav class="fb-msg-peer-link">
                    <div class="fb-avatar-box" style="width:40px;height:40px;border-radius:11px;font-size:14px">
                        ${avatarHtml(c.peer)}
                        <span class="fb-online-dot${c.online ? ' is-online' : ''}"></span>
                    </div>
                    <div style="min-width:0">
                        <div style="display:flex;align-items:center;gap:8px">
                            <strong style="font-size:14.5px;color:#0f2924">${esc(peerName)}</strong>
                            ${statusBadge}
                        </div>
                        <div style="font-size:11.5px;color:#64748b">${c.online ? 'Đang hoạt động' : 'Ngoại tuyến'}</div>
                    </div>
                </a>
            </div>
            <div class="fb-msg-head-actions">
                <button type="button" id="toggle-thread-search" class="fb-icon-btn" title="Tìm trong tin nhắn">
                    ${icon('search', 'ico-sm', '1.8')}
                </button>
                <a href="/users/${esc(c.peer?.id || '')}" data-nav class="fb-util-btn" style="height:36px">
                    ${icon('user', 'ico-xs', '1.8')}
                    <span>Trang cá nhân</span>
                </a>
                <button type="button" id="toggle-right-panel" class="fb-icon-btn${showRightContext ? ' is-active' : ''}" title="Thông tin hội thoại">
                    ${icon('panelRight', 'ico-sm', '1.8')}
                </button>
            </div>`;

        if ($('#thread-head').dataset.sig !== headHtml) {
            $('#thread-head').innerHTML = headHtml;
            $('#thread-head').dataset.sig = headHtml;
        }
    }

    function getMergedRows(cid, serverRows) {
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

    async function renderThreadMessages(c, serverRows, { force = false, updateRight = true } = {}) {
        const cid = c?.id || active;
        if (!cid) return;
        const merged = getMergedRows(cid, serverRows);
        const pendingSig = (pendingByConv.get(cid) || []).map((p) => `${p.client_id}:${p._optimistic}`);
        const sig = JSON.stringify([
            cid,
            merged,
            pendingSig,
            c?.remote?.read_at,
            c?.remote?.delivered_at,
            c?.own,
            c?.blocked,
            c?.handover,
        ]);
        if (!force && sig === signature) return;
        signature = sig;

        const box = $('#thread-messages');
        if (!box) return;
        box.innerHTML =
            merged
                .map((m, idx) => {
                    const mine = m.sender_id === user.id;
                    const isLatestMine = mine && idx === merged.length - 1 && !m.removed_at;
                    let receiptText = '';
                    let receiptStyle = '';
                    if (m._optimistic === 'sending') {
                        receiptText = 'Đang gửi…';
                    } else if (m._optimistic === 'failed') {
                        receiptText = 'Gửi thất bại';
                        receiptStyle = ' style="color:#dc2626"';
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
                        ? merged.find((r) => r.id === m.reply_id)?.body?.slice(0, 80) ||
                          'Tin trước đó'
                        : '';
                    const msgPreview = m.body
                        ? m.body.slice(0, 70)
                        : m.image
                          ? 'Hình ảnh đính kèm'
                          : 'Tin nhắn';
                    const moreMenu =
                        m.removed_at || m._optimistic
                            ? ''
                            : `<div class="fb-msg-more-wrap">
                                   <button type="button" class="fb-msg-more-btn" data-msg-more="${esc(m.id)}" aria-label="Tùy chọn tin nhắn" aria-expanded="false">
                                       ${icon('moreVertical', 'ico-xs', '2')}
                                   </button>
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
                    const bubbleStyle =
                        m._optimistic === 'sending' ? ' style="opacity:0.78"' : '';
                    return `<div class="fb-bubble-row${mine ? ' is-mine' : ''}">
                        <div class="fb-bubble-col">
                            <div class="fb-bubble-line">
                                ${moreMenu}
                                <div class="fb-bubble" tabindex="0"${bubbleStyle}>
                                    ${fullTime ? `<span class="fb-bubble-tooltip" role="tooltip">${esc(fullTime)}</span>` : ''}
                                    ${replyText ? `<div class="fb-bubble-reply">Trả lời: ${esc(replyText)}</div>` : ''}
                                    ${imgTag}
                                    ${m.body ? `<div>${esc(m.body)}</div>` : ''}
                                </div>
                            </div>
                            ${receiptText ? `<div class="fb-bubble-meta"><span${receiptStyle}>${esc(receiptText)}</span></div>` : ''}
                        </div>
                    </div>`;
                })
                .join('') ||
            '<div style="margin:auto;text-align:center;color:#94a3b8;font-size:13px">Chưa có tin nhắn nào. Hãy gửi lời chào để bắt đầu trao đổi!</div>';

        for (const imgEl of box.querySelectorAll('[data-chat-image]')) {
            try {
                const url = await fetchAuthImageUrl(imgEl.dataset.chatImage);
                if (!disposed && imgEl.isConnected && url) imgEl.src = url;
            } catch {}
        }
        applyThreadSearchFilter();
        box.scrollTop = box.scrollHeight;
        if (updateRight && c) renderRightPanel(c, serverRows);
    }

    async function sendOptimisticMessage({ bodyText, file = null, replyToId = null }) {
        const targetCid = active;
        if (!targetCid) return;
        const clientId = crypto.randomUUID();
        const localImgUrl = file ? URL.createObjectURL(file) : null;
        if (localImgUrl) blobCache.set('opt:' + clientId, localImgUrl);

        const optMsg = {
            id: 'opt-' + clientId,
            client_id: clientId,
            sender_id: user.id,
            body: bodyText,
            image: localImgUrl,
            reply_id: replyToId,
            created_at: new Date().toISOString(),
            _optimistic: 'sending',
        };
        const queue = pendingByConv.get(targetCid) || [];
        queue.push(optMsg);
        pendingByConv.set(targetCid, queue);

        await renderThreadMessages(activeConv || { id: targetCid }, lastRows, {
            force: true,
            updateRight: false,
        });

        const form = new FormData();
        form.append(
            'payload',
            JSON.stringify({ body: bodyText, clientId, replyId: replyToId })
        );
        if (file) form.append('images', file);

        try {
            await api('/messenger/conversations/' + targetCid + '/messages', 'POST', form);
            if (disposed) return;
            const curQueue = pendingByConv.get(targetCid) || [];
            const nextQueue = curQueue.filter((x) => x.client_id !== clientId);
            if (nextQueue.length) pendingByConv.set(targetCid, nextQueue);
            else pendingByConv.delete(targetCid);

            if (active === targetCid) {
                const updatedConv = await get('/messenger/conversations/' + targetCid).catch(
                    () => null
                );
                if (updatedConv?.status === 'ACTIVE' && inboxTab === 'pending') {
                    inboxTab = 'all';
                    root.querySelectorAll('[data-itab]').forEach((b) =>
                        b.classList.toggle('is-active', b.dataset.itab === 'all')
                    );
                }
                signature = '';
                if (running) pendingReload = true;
                else await update();
            }
        } catch (err) {
            optMsg._optimistic = 'failed';
            if (!disposed && active === targetCid) {
                await renderThreadMessages(activeConv || { id: targetCid }, lastRows, {
                    force: true,
                    updateRight: false,
                });
            }
            toast(err.message);
        }
    }

    async function update() {
        if (disposed || running) return;
        running = true;
        try {
            const targetActive = active;
            const listReq = get('/messenger/conversations?tab=' + encodeURIComponent(inboxTab));
            const threadReq = targetActive
                ? Promise.all([
                      get('/messenger/conversations/' + targetActive),
                      get('/messenger/conversations/' + targetActive + '/messages'),
                  ])
                : Promise.resolve([null, null]);

            const [list, [c, rows]] = await Promise.all([listReq, threadReq]);
            if (disposed) return;
            cachedList = Array.isArray(list) ? list : [];

            const term = ($('#inbox-search')?.value || '').trim().toLowerCase();
            const filtered = cachedList.filter((item) =>
                (item.peer?.display_name || '').toLowerCase().includes(term)
            );

            $('#inbox-list').innerHTML =
                filtered
                    .map((item) => {
                        const isSel = active === item.id;
                        const lastText = item.last?.body
                            ? item.last.body
                            : item.status === 'REQUESTED'
                              ? 'Chờ chấp nhận'
                              : 'Chưa có tin nhắn';
                        const peerName = item.peer?.display_name || 'Người dùng FindBack';
                        return `<a class="fb-msg-item${isSel ? ' is-active' : ''}" href="/messenger/${esc(item.id)}" data-open-conv="${esc(item.id)}">
                            <div class="fb-msg-item-avatar">
                                ${avatarHtml(item.peer)}
                                <span class="fb-online-dot${item.online ? ' is-online' : ''}"></span>
                            </div>
                            <div class="fb-msg-item-body">
                                <div class="fb-msg-item-top">
                                    <span class="fb-msg-item-name">
                                        <span>${esc(peerName)}</span>
                                        ${item.own.pinned ? icon('pin', 'ico-2xs', '2') : ''}
                                        ${item.own.muted ? icon('bellOff', 'ico-2xs', '2') : ''}
                                    </span>
                                    <span class="fb-msg-item-time">${esc(formatShortTime(item.last?.created_at))}</span>
                                </div>
                                <div class="fb-msg-item-bottom">
                                    <p class="fb-msg-item-last">${esc(lastText)}</p>
                                    ${item.unread ? `<span class="fb-msg-unread">${item.unread}</span>` : ''}
                                </div>
                            </div>
                        </a>`;
                    })
                    .join('') ||
                '<div style="padding:28px 14px;text-align:center;font-size:12.5px;color:#94a3b8">Không có cuộc trò chuyện nào trong mục này.</div>';

            if (!active) {
                activeConv = null;
                $('#thread-head').innerHTML =
                    '<div><strong style="font-size:15px">Chọn cuộc trò chuyện</strong><div style="font-size:12px;color:#64748b">Hoặc mở một tin đăng để liên hệ với người đăng.</div></div>';
                $('#thread-head').dataset.sig = '';
                $('#pending-banner').hidden = true;
                $('#handover-banner').hidden = true;
                $('#thread-compose').hidden = true;
                $('#thread-quick-chips').hidden = true;
                renderRightPanel(null, []);
                return;
            }
            if (targetActive !== active || !c || !rows) return;
            activeConv = c;

            // Check prefilled message from post detail
            const prefillKey = 'fb_prefill_chat:' + active;
            const prefillVal = sessionStorage.getItem(prefillKey);
            if (prefillVal && $('#msg-body-input')) {
                $('#msg-body-input').value = prefillVal;
                sessionStorage.removeItem(prefillKey);
            }

            renderThreadHead(c);

            const banner = $('#pending-banner');
            if (c.status === 'REQUESTED' && !c.blocked) {
                banner.hidden = false;
                if (c.requestedBy !== user.id) {
                    banner.innerHTML = `
                        <span><strong>Yêu cầu trò chuyện mới:</strong> Chấp nhận để bắt đầu trao đổi.</span>
                        <div style="display:flex;gap:8px">
                            <button type="button" class="primary" style="padding:6px 12px;font-size:12px" data-chat-action="accept">Chấp nhận</button>
                            <button type="button" class="secondary" style="padding:6px 12px;font-size:12px" data-chat-action="decline">Từ chối</button>
                        </div>`;
                } else {
                    banner.innerHTML =
                        '<span><strong>Đang chờ xác nhận:</strong> Đang chờ đối phương chấp nhận yêu cầu trò chuyện của bạn.</span>';
                }
            } else {
                banner.hidden = true;
            }

            const handoverBanner = $('#handover-banner');
            const hInfo = handoverSummary(c.handover);
            if (
                handoverBanner &&
                hInfo &&
                c.status === 'ACTIVE' &&
                !c.blocked &&
                (c.handover.canConfirm ||
                    c.handover.myConfirmed ||
                    c.handover.peerConfirmed ||
                    c.handover.completed)
            ) {
                handoverBanner.hidden = false;
                handoverBanner.className = `fb-handover-banner ${hInfo.statusCls}`;
                handoverBanner.innerHTML = `
                    <div class="fb-handover-banner-info">
                        ${icon(c.handover.completed ? 'checkCircle' : 'shieldCheck', 'ico-sm', '2')}
                        <div>
                            <a href="/posts/${esc(c.handover.postId)}" data-nav class="fb-handover-post-link">${esc(c.handover.postTitle || 'Tin đăng')}</a>
                            <div class="fb-handover-sub">${esc(hInfo.statusText)}</div>
                        </div>
                    </div>
                    ${hInfo.actionHtml ? `<div class="fb-handover-banner-actions">${hInfo.actionHtml}</div>` : ''}`;
            } else if (handoverBanner) {
                handoverBanner.hidden = true;
                handoverBanner.innerHTML = '';
            }

            const canChat = ['ACTIVE', 'REQUESTED'].includes(c.status) && !c.blocked;
            $('#thread-compose').hidden = !canChat;
            $('#thread-quick-chips').hidden = !canChat;
            $('#thread-typing').textContent =
                c.remote?.typing_until && Date.parse(c.remote.typing_until) > Date.now()
                    ? `${c.peer?.display_name || 'Người dùng'} đang nhập…`
                    : '';

            lastRows = Array.isArray(rows) ? rows : [];
            await renderThreadMessages(c, lastRows, { updateRight: true });

            if (
                rows.length &&
                (!c.own.read_at || c.own.read_at < rows.at(-1).created_at) &&
                !document.hidden
            ) {
                await post('/messenger/conversations/' + active + '/read', {
                    messageId: rows.at(-1).id,
                });
            }
        } finally {
            running = false;
            if (pendingReload && !disposed) {
                pendingReload = false;
                update().catch(() => {});
            }
        }
    }

    root.addEventListener(
        'click',
        safe(async (e) => {
            const convLink = e.target.closest('[data-open-conv]');
            if (convLink && !e.ctrlKey && !e.metaKey && e.button === 0) {
                e.preventDefault();
                closeMoreMenus();
                const nextCid = convLink.dataset.openConv;
                if (!nextCid || nextCid === active) return;
                active = nextCid;
                history.pushState({}, '', '/messenger/' + nextCid);
                root.querySelectorAll('.fb-msg-item').forEach((item) => {
                    item.classList.toggle('is-active', item.dataset.openConv === nextCid);
                });
                replyId = null;
                lastRows = [];
                const preview = $('#reply-preview');
                if (preview) {
                    preview.hidden = true;
                    preview.innerHTML = '';
                }
                signature = '';
                const quickConv = cachedList.find((x) => x.id === nextCid);
                if (quickConv) renderThreadHead(quickConv);
                const msgBox = $('#thread-messages');
                if (msgBox) {
                    msgBox.innerHTML =
                        '<div style="margin:auto;text-align:center;color:#94a3b8;font-size:13px">Đang tải tin nhắn…</div>';
                }
                running = false;
                await update();
                return;
            }
            const moreBtn = e.target.closest('[data-msg-more]');
            if (moreBtn) {
                e.stopPropagation();
                const wrap = moreBtn.closest('.fb-msg-more-wrap');
                const menu = wrap?.querySelector('.fb-msg-more-menu');
                const willOpen = !wrap?.classList.contains('is-open');
                closeMoreMenus();
                if (wrap && menu && willOpen) {
                    wrap.classList.add('is-open');
                    menu.hidden = false;
                    moreBtn.setAttribute('aria-expanded', 'true');
                }
                return;
            }
            if (e.target.closest('#cancel-reply-btn')) {
                replyId = null;
                lastRows = [];
                const preview = $('#reply-preview');
                if (preview) {
                    preview.hidden = true;
                    preview.innerHTML = '';
                }
                return;
            }
            if (!e.target.closest('.fb-msg-more-wrap')) {
                closeMoreMenus();
            }
            const tabBtn = e.target.closest('[data-itab]');
            if (tabBtn) {
                inboxTab = tabBtn.dataset.itab;
                root.querySelectorAll('[data-itab]').forEach((b) =>
                    b.classList.toggle('is-active', b.dataset.itab === inboxTab)
                );
                await update();
                return;
            }
            if (e.target.closest('#toggle-thread-search')) {
                const bar = $('#thread-search-bar');
                bar.hidden = !bar.hidden;
                if (!bar.hidden) $('#thread-search-input')?.focus();
                return;
            }
            if (e.target.closest('#thread-search-close')) {
                $('#thread-search-input').value = '';
                $('#thread-search-bar').hidden = true;
                applyThreadSearchFilter();
                return;
            }
            if (e.target.closest('#toggle-right-panel')) {
                showRightContext = !showRightContext;
                const btnPanel = $('#toggle-right-panel');
                btnPanel?.classList.toggle('is-active', showRightContext);
                const rc = $('#right-context');
                if (rc) {
                    rc.hidden = !showRightContext;
                    rc.classList.toggle('is-open-mobile', showRightContext);
                }
                return;
            }
            const quickBtn = e.target.closest('[data-quick]');
            if (quickBtn && active) {
                sendOptimisticMessage({ bodyText: quickBtn.dataset.quick });
                return;
            }
            if (e.target.closest('#chat-location')) {
                $('#msg-location-dialog')?.showModal();
                return;
            }
            if (e.target.closest('#msg-location-cancel')) {
                $('#msg-location-dialog')?.close();
                return;
            }
            if (e.target.closest('#msg-report-cancel')) {
                $('#msg-report-dialog')?.close();
                return;
            }
            if (e.target.closest('#msg-lightbox-close')) {
                $('#msg-lightbox-dialog')?.close();
                return;
            }
            const openImg =
                e.target.closest('.fb-bubble-img') || e.target.closest('[data-media-open]');
            if (openImg) {
                const src =
                    openImg.tagName === 'IMG'
                        ? openImg.src
                        : openImg.querySelector('img')?.src || '';
                if (src) {
                    $('#msg-lightbox-img').src = src;
                    $('#msg-lightbox-dialog')?.showModal();
                }
                return;
            }
            const el = e.target.closest('[data-chat-action]');
            if (!el || !active) return;
            const a = el.dataset.chatAction;
            if (a === 'reply') {
                closeMoreMenus();
                replyId = el.dataset.message;
                const preview = $('#reply-preview');
                const targetText = el.dataset.msgBody || 'Tin nhắn';
                preview.innerHTML = `<span>Đang trả lời: ${esc(targetText)}</span><button type="button" id="cancel-reply-btn" aria-label="Hủy trả lời">${icon('x', 'ico-2xs', '2.2')}</button>`;
                preview.hidden = false;
                $('#msg-body-input')?.focus();
                return;
            }
            if (a === 'report') {
                closeMoreMenus();
                reportTargetMid = el.dataset.message;
                $('#msg-report-dialog')?.showModal();
                return;
            }
            if (a === 'recall') {
                closeMoreMenus();
                await post('/messenger/messages/' + el.dataset.message + '/recall');
                toast('Đã thu hồi tin nhắn.');
                signature = '';
                await update();
                return;
            }
            const base = '/messenger/conversations/' + active;
            if (a === 'accept' || a === 'decline') {
                await post(base + '/decision', {
                    status: a === 'accept' ? 'ACTIVE' : 'DECLINED',
                });
                toast(a === 'accept' ? 'Đã chấp nhận cuộc trò chuyện' : 'Đã từ chối yêu cầu');
                if (a === 'accept') {
                    inboxTab = 'all';
                    root.querySelectorAll('[data-itab]').forEach((b) =>
                        b.classList.toggle('is-active', b.dataset.itab === 'all')
                    );
                }
            } else if (a === 'confirm-handover') {
                const confirmed = await choose(
                    'Xác nhận hoàn tất bàn giao',
                    'Chỉ xác nhận khi bạn và đối phương đã trực tiếp giao hoặc nhận lại món đồ.',
                    [
                        { label: 'Chưa, quay lại', value: false, cls: 'secondary' },
                        { label: 'Xác nhận hoàn tất', value: true, cls: 'primary' },
                    ]
                );
                if (!confirmed) return;
                const updated = await post(base + '/handover/confirm', {});
                signature = '';
                await update();
                if (updated?.handover?.completed) {
                    toast('Hoàn tất bàn giao thành công!');
                    if (updated.handover.claimId && updated.handover.canReview) {
                        openHandoverReviewModal({
                            claimId: updated.handover.claimId,
                            peerName: updated.peer?.display_name || 'đối phương',
                            autoSkipOnDismiss: true,
                            onDone: () => {
                                signature = '';
                                update().catch(() => {});
                            },
                        });
                    }
                } else {
                    toast('Đã xác nhận phía bạn (1/2), đang chờ đối phương xác nhận.');
                }
                return;
            } else if (a === 'review-handover') {
                const h = activeConv?.handover;
                if (!h?.claimId) return;
                openHandoverReviewModal({
                    claimId: h.claimId,
                    peerName: activeConv?.peer?.display_name || 'đối phương',
                    autoSkipOnDismiss: false,
                    onDone: () => {
                        signature = '';
                        update().catch(() => {});
                    },
                });
                return;
            } else if (['pin', 'archive', 'mute'].includes(a)) {
                const conv = activeConv || (await get(base));
                const key = { pin: 'pinned', archive: 'archived', mute: 'muted' }[a];
                await api(base + '/settings', 'PATCH', { [key]: !conv.own[key] });
                toast('Đã cập nhật cuộc trò chuyện.');
            } else if (a === 'block' || a === 'unblock') {
                const conv = activeConv || (await get(base));
                await api('/messenger/blocks/' + conv.peer.id, 'PUT', {
                    blocked: a === 'block',
                });
                toast(a === 'block' ? 'Đã chặn người dùng' : 'Đã bỏ chặn người dùng');
            }
            signature = '';
            await update();
        })
    );

    $('#msg-lightbox-dialog')?.addEventListener('click', (e) => {
        if (e.target.id === 'msg-lightbox-dialog') e.target.close();
    });

    $('#msg-location-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const place = String(fd.get('place') || '').trim();
        const time = String(fd.get('time') || '').trim();
        if ($('#msg-body-input')) {
            $('#msg-body-input').value = `Đề xuất lịch hẹn bàn giao: ${time} tại ${place}`;
            $('#msg-body-input').focus();
        }
        e.target.reset();
        $('#msg-location-dialog')?.close();
    });

    $('#msg-report-form')?.addEventListener(
        'submit',
        safe(async (e) => {
            e.preventDefault();
            if (!reportTargetMid) return;
            const fd = new FormData(e.target);
            await post('/messenger/messages/' + reportTargetMid + '/report', {
                reason: String(fd.get('reason') || '').trim(),
            });
            e.target.reset();
            reportTargetMid = null;
            $('#msg-report-dialog')?.close();
            toast('Đã gửi báo cáo tới quản trị viên.');
        })
    );

    $('#inbox-search').oninput = safe(update);
    $('#thread-search-input').oninput = applyThreadSearchFilter;

    $('#thread-compose').oninput = () => {
        if (active && Date.now() - lastTyping > 3500) {
            lastTyping = Date.now();
            post('/messenger/conversations/' + active + '/typing').catch(() => {});
        }
    };

    $('#thread-compose').onsubmit = (e) => {
        e.preventDefault();
        if (!active) return;
        const f = e.target;
        const file = f.image.files[0] || null;
        const bodyText = f.body.value.trim();
        if (!file && !bodyText) return;
        const currentReplyId = replyId;
        f.reset();
        replyId = null;
        const preview = $('#reply-preview');
        if (preview) {
            preview.hidden = true;
            preview.textContent = '';
        }
        sendOptimisticMessage({ bodyText, file, replyToId: currentReplyId });
    };

    // Auto-send when user picks an image file
    $('#thread-compose input[name=image]')?.addEventListener('change', (e) => {
        if (!e.target.files?.[0] || !active) return;
        $('#thread-compose').requestSubmit();
    });

    const onDocKeydown = (ev) => {
        if (ev.key === 'Escape') closeMoreMenus();
    };
    document.addEventListener('keydown', onDocKeydown);

    await update();
    const timer = setInterval(() => {
        if (!document.hidden) update().catch(() => {});
    }, 4000);

    (async () => {
        while (!disposed) {
            try {
                const r = await fetch('/api/v1/messenger/events', {
                    headers: { Authorization: 'Bearer ' + ctx.token() },
                    signal: controller.signal,
                });
                if (!r.ok) throw Error('stream unavailable');
                const reader = r.body.getReader();
                while (!disposed) {
                    const { done } = await reader.read();
                    if (done) break;
                    await update();
                }
            } catch {}
            if (!disposed) await new Promise((r) => setTimeout(r, 3000));
        }
    })();

    return () => {
        disposed = true;
        document.removeEventListener('keydown', onDocKeydown);
        controller.abort();
        clearInterval(timer);
        for (const url of blobCache.values()) URL.revokeObjectURL(url);
        blobCache.clear();
    };
}
