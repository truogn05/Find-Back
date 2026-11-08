// Messenger owns its own lifecycle, separate from the claim page.
export async function messenger(root, ctx, cid) {
    const { get, post, api, esc, user, toast, nav } = ctx;
    let disposed = false,
        active = cid,
        signature = '',
        lastTyping = 0,
        replyId = null,
        controller = new AbortController(),
        imageUrls = [],
        running = false;
    root.innerHTML = `<h1>Tin nhắn</h1><div class="v2-messenger"><aside class="panel v2-inbox"><input id="inbox-search" placeholder="Tìm cuộc trò chuyện"><label><input id="inbox-archived" type="checkbox"> Đã lưu trữ</label><div id="inbox-list"></div><h3>Trao đổi theo yêu cầu cũ</h3><div id="legacy-chat"></div></aside><section class="panel v2-thread"><div id="thread-head"></div><div id="thread-messages" class="v2-messages"></div><div id="thread-typing" class="v2-muted"></div><form id="thread-compose" hidden><div id="reply-preview"></div><textarea name="body" placeholder="Nhập tin nhắn..." maxlength="2000"></textarea><div class="actions"><input name="image" type="file" accept="image/jpeg,image/png,image/webp"><button type="button" class="secondary" id="chat-location">Chia sẻ điểm hẹn</button><button class="primary">Gửi</button></div></form></section></div>`;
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
    const legacy = await get('/me/claims?limit=50');
    if (disposed) return () => {};
    $('#legacy-chat').innerHTML =
        legacy
            .map(
                (c) => `<a data-nav class="listrow" href="/claims/${c.id}">${esc(c.foundTitle)}</a>`
            )
            .join('') || '<p class="v2-muted">Không có yêu cầu cũ.</p>';
    async function update() {
        if (disposed || running) return;
        running = true;
        try {
            const list = await get(
                '/messenger/conversations?archived=' + ($('#inbox-archived').checked ? '1' : '0')
            );
            if (disposed) return;
            const term = $('#inbox-search').value.toLowerCase();
            $('#inbox-list').innerHTML =
                list
                    .filter((c) =>
                        `${c.peer.display_name} ${c.post.title}`.toLowerCase().includes(term)
                    )
                    .map(
                        (c) =>
                            `<a class="v2-conversation ${active === c.id ? 'selected' : ''}" href="/messenger/${c.id}" data-nav><span class="v2-avatar">${esc(c.peer.display_name.slice(0, 1))}</span><span><strong>${esc(c.peer.display_name)}</strong><small>${esc(c.last?.body || c.post.title)}</small></span>${c.unread ? `<b>${c.unread}</b>` : ''}</a>`
                    )
                    .join('') || '<p>Chưa có cuộc trò chuyện. Mở tin đăng để liên hệ.</p>';
            if (!active) {
                $('#thread-head').innerHTML =
                    '<h2>Chọn cuộc trò chuyện</h2><p>Hoặc mở một tin đăng để gửi yêu cầu trò chuyện.</p>';
                return;
            }
            const c = await get('/messenger/conversations/' + active),
                rows = await get('/messenger/conversations/' + active + '/messages');
            if (disposed) return;
            const action = (t, a) =>
                `<button type="button" class="secondary" data-chat-action="${a}">${t}</button>`;
            const head = `<div class="v2-row"><div><h2>${esc(c.peer.display_name)}</h2><small>${c.online ? 'Đang hoạt động' : 'Ngoại tuyến'} · ${c.status === 'ACTIVE' ? 'Đã kết nối' : c.status === 'REQUESTED' ? 'Chờ chấp nhận' : 'Đã từ chối'}</small></div><a data-nav href="/posts/${c.post.id}">${esc(c.post.title)}</a></div><div class="actions">${c.status === 'REQUESTED' && c.requestedBy !== user.id ? action('Chấp nhận', 'accept') + action('Từ chối', 'decline') : ''}${action(c.own.pinned ? 'Bỏ ghim' : 'Ghim', 'pin')}${action(c.own.muted ? 'Bật thông báo' : 'Tắt thông báo', 'mute')}${action(c.own.archived ? 'Bỏ lưu trữ' : 'Lưu trữ', 'archive')}${action('Chặn người dùng', 'block')}${action('Bỏ chặn của tôi', 'unblock')}</div><input id="message-search" placeholder="Tìm trong 50 tin gần nhất">`;
            if ($('#thread-head').dataset.value !== head) {
                $('#thread-head').innerHTML = head;
                $('#thread-head').dataset.value = head;
                $('#message-search').oninput = () => {
                    for (const el of $('#thread-messages').children)
                        el.hidden = !el.textContent
                            .toLowerCase()
                            .includes($('#message-search').value.toLowerCase());
                };
            }
            $('#thread-compose').hidden = c.status !== 'ACTIVE' || c.blocked;
            $('#thread-typing').textContent =
                c.remote?.typing_until && Date.parse(c.remote.typing_until) > Date.now()
                    ? `${c.peer.display_name} đang nhập…`
                    : '';
            const sig = JSON.stringify([rows, c.remote?.read_at, c.remote?.delivered_at]);
            if (sig !== signature) {
                signature = sig;
                imageUrls.forEach(URL.revokeObjectURL);
                imageUrls = [];
                const box = $('#thread-messages');
                box.innerHTML =
                    rows
                        .map(
                            (m) =>
                                `<div class="bubble ${m.sender_id === user.id ? 'mine' : ''}"><small>${esc(new Date(m.created_at).toLocaleString('vi-VN'))}${m.sender_id === user.id ? ' · ' + (c.remote?.read_at >= m.created_at ? 'Đã xem' : c.remote?.delivered_at >= m.created_at ? 'Đã nhận' : 'Đã gửi') : ''}</small>${m.reply_id ? '<small>Trả lời: ' + esc(rows.find((r) => r.id === m.reply_id)?.body?.slice(0, 100) || 'Tin trước đó') + '</small>' : ''}<span>${esc(m.body)}</span>${m.image ? `<img class="v2-chat-image" data-chat-image="${m.image}">` : ''}${m.removed_at ? '' : `<div class="v2-message-actions"><button type="button" data-message="${m.id}" data-chat-action="reply">Trả lời</button><button type="button" data-message="${m.id}" data-chat-action="${m.sender_id === user.id ? 'recall' : 'report'}">${m.sender_id === user.id ? 'Thu hồi' : 'Báo cáo'}</button></div>`}</div>`
                        )
                        .join('') || '<p>Chưa có tin nhắn.</p>';
                for (const img of box.querySelectorAll('[data-chat-image]')) {
                    try {
                        const blob = await api(
                            img.dataset.chatImage.slice(7),
                            'GET',
                            undefined,
                            true
                        );
                        if (!disposed && img.isConnected) {
                            const url = URL.createObjectURL(blob);
                            imageUrls.push(url);
                            img.src = url;
                        }
                    } catch {}
                }
                box.scrollTop = box.scrollHeight;
            }
            if (
                rows.length &&
                (!c.own.read_at || c.own.read_at < rows.at(-1).created_at) &&
                !document.hidden
            )
                await post('/messenger/conversations/' + active + '/read', {
                    messageId: rows.at(-1).id,
                });
            root.onclick = safe(async (e) => {
                const el = e.target.closest('[data-chat-action]');
                if (!el) return;
                const a = el.dataset.chatAction,
                    base = '/messenger/conversations/' + active;
                if (a === 'accept' || a === 'decline')
                    await post(base + '/decision', {
                        status: a === 'accept' ? 'ACTIVE' : 'DECLINED',
                    });
                if (['pin', 'archive', 'mute'].includes(a)) {
                    const key = { pin: 'pinned', archive: 'archived', mute: 'muted' }[a];
                    await api(base + '/settings', 'PATCH', { [key]: !c.own[key] });
                }
                if (a === 'block' || a === 'unblock')
                    await api('/messenger/blocks/' + c.peer.id, 'PUT', { blocked: a === 'block' });
                if (a === 'reply') {
                    replyId = el.dataset.message;
                    $('#reply-preview').textContent =
                        'Đang trả lời tin nhắn · ' +
                        (rows.find((m) => m.id === replyId)?.body || '').slice(0, 80);
                    return;
                }
                if (a === 'recall')
                    await post('/messenger/messages/' + el.dataset.message + '/recall');
                if (a === 'report') {
                    const reason = prompt('Lý do báo cáo (ít nhất 10 ký tự)');
                    if (!reason) return;
                    await post('/messenger/messages/' + el.dataset.message + '/report', { reason });
                    toast('Đã gửi báo cáo.');
                }
                await update();
            });
        } finally {
            running = false;
        }
    }
    $('#inbox-search').oninput = safe(update);
    $('#inbox-archived').onchange = safe(update);
    $('#chat-location').onclick = () => {
        const label = prompt(
            'Nhập tên địa điểm công cộng hoặc tọa độ điểm hẹn (không chia sẻ vị trí riêng tư):'
        );
        if (label) $('#thread-compose').elements.body.value += '\nĐiểm hẹn: ' + label;
    };
    $('#thread-compose').oninput = () => {
        if (Date.now() - lastTyping > 3500) {
            lastTyping = Date.now();
            post('/messenger/conversations/' + active + '/typing').catch(() => {});
        }
    };
    let sending = false;
    $('#thread-compose').onsubmit = safe(async (e) => {
        e.preventDefault();
        if (sending) return;
        sending = true;
        try {
            const f = e.target,
                form = new FormData();
            form.append(
                'payload',
                JSON.stringify({ body: f.body.value, clientId: crypto.randomUUID(), replyId })
            );
            if (f.image.files[0]) form.append('images', f.image.files[0]);
            await api('/messenger/conversations/' + active + '/messages', 'POST', form);
            f.reset();
            replyId = null;
            $('#reply-preview').textContent = '';
            await update();
        } finally {
            sending = false;
        }
    });
    await update();
    const timer = setInterval(() => {
        if (!document.hidden) update().catch(() => {});
    }, 4000);
    // SSE is an accelerator, periodic REST reconciliation remains the fallback.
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
        controller.abort();
        clearInterval(timer);
        imageUrls.forEach(URL.revokeObjectURL);
        root.onclick = null;
    };
}
