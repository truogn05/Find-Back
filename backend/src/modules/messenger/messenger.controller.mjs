import { now } from '../../database/connection.mjs';
import { fail, uuid, text, choice, rate } from '../../middlewares/security.mjs';
import { requireRow, conflict, other, notice, postFor } from '../common/access.mjs';
import {
    blocked,
    conversationView,
    createConversationRow,
    ensureFallbackPost,
    member,
} from './messenger.service.mjs';
import {
    listConversationViews,
    sortAndDedupeConversations,
} from './messenger-list.service.mjs';
import { confirmHandoverService } from './messenger-handover.service.mjs';
import {
    getMessageImageService,
    listMessagesService,
    recallMessageService,
    reportMessageService,
    sendMessageService,
} from './messenger-messages.service.mjs';

export const confirmConversationHandover = (ctx) => confirmHandoverService(ctx);
export const listMessages = (ctx) => listMessagesService(ctx);
export const sendMessage = (ctx) => sendMessageService(ctx);
export const getMessageImage = (ctx) => getMessageImageService(ctx);
export const recallMessage = (ctx) => recallMessageService(ctx);
export const reportMessage = (ctx) => reportMessageService(ctx);

async function resolveDirectPeerPost(d, u, rawPeerId) {
    const peerId = uuid(rawPeerId);
    if (peerId === u.id) conflict('Không thể tự nhắn tin cho chính mình.');
    const targetUser = await d.get(
        "SELECT id FROM users WHERE id=? AND status='ACTIVE'",
        peerId
    );
    if (!targetUser) conflict('Người dùng không tồn tại.');
    const [a0, z0] = [u.id, peerId].sort();
    const existingConv = await d.get(
        "SELECT * FROM conversations WHERE user_a=? AND user_b=? AND status<>'DECLINED' ORDER BY created_at DESC LIMIT 1",
        a0,
        z0
    );
    if (existingConv) {
        if (await blocked(d, u.id, peerId)) conflict('Không thể mở cuộc trò chuyện.');
        await d.run(
            'UPDATE conversation_members SET archived=0 WHERE conversation_id=? AND user_id=?',
            existingConv.id,
            u.id
        );
        return { existing: existingConv, peerId, postId: existingConv.post_id };
    }
    const fallbackPost = await ensureFallbackPost(d, u.id, peerId);
    if (!fallbackPost) conflict('Người dùng này chưa có tin đăng nào để bắt đầu cuộc trò chuyện.');
    return { existing: null, peerId, postId: fallbackPost.id };
}

export async function createConversation({ d, u, b }) {
    rate('conversation:' + u.id, 20, 3600000);
    let postId = b.postId || null;
    let peerId = null;
    if (postId) {
        const p = await postFor(d, postId, u.id);
        if (p.author_id === u.id || !['OPEN', 'RESERVED'].includes(p.status)) conflict();
        peerId = p.author_id;
    } else if (b.peerUserId) {
        const res = await resolveDirectPeerPost(d, u, b.peerUserId);
        if (res.existing) return conversationView(d, res.existing, u.id);
        peerId = res.peerId;
        postId = res.postId;
    } else {
        fail(422, 'INVALID_FIELD', 'Thiếu thông tin tin đăng hoặc người nhận.');
    }

    if (await blocked(d, u.id, peerId)) conflict('Không thể mở cuộc trò chuyện.');
    const [a, z] = [u.id, peerId].sort();
    let c = await d.get(
        'SELECT * FROM conversations WHERE user_a=? AND user_b=? AND post_id=?',
        a,
        z,
        postId
    );
    if (!c) {
        const peerSettings = await d.get(
            'SELECT allow_messages FROM account_settings WHERE user_id=?',
            peerId
        );
        if (peerSettings && Number(peerSettings.allow_messages) === 0) {
            fail(
                403,
                'MESSAGES_DISABLED',
                'Người dùng này hiện không nhận tin nhắn mới từ người lạ.'
            );
        }
        const cid = await createConversationRow(d, a, z, postId, u.id);
        await notice(d, peerId, 'conversation:' + cid, 'CHAT_REQUEST', { conversationId: cid });
        c = await member(d, cid, u.id);
    }
    return conversationView(d, c, u.id);
}

export async function listConversations({ d, u, q }) {
    const [, rows] = await Promise.all([
        d.run(
            'INSERT INTO presence(user_id,seen_at) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET seen_at=excluded.seen_at',
            u.id,
            now()
        ),
        d.all(
            'SELECT * FROM conversations WHERE user_a=? OR user_b=? ORDER BY created_at DESC LIMIT 300',
            u.id,
            u.id
        ),
    ]);
    const views = await listConversationViews(d, rows, u.id);
    const tab = q.get('tab');
    const out = views.filter((x) => {
        if (tab === 'archived') return Boolean(x.own.archived);
        if (tab === 'pending') return !x.own.archived && x.status === 'REQUESTED';
        if (tab === 'all') {
            return !x.own.archived && (x.status === 'ACTIVE' || x.status === 'REQUESTED');
        }
        return q.get('archived') === '1' ? Boolean(x.own.archived) : !x.own.archived;
    });
    return sortAndDedupeConversations(out);
}

export const getConversation = async ({ d, u, p }) =>
    conversationView(d, await member(d, p.cid, u.id), u.id);

export async function decideConversation({ d, u, b, p }) {
    const c = await member(d, p.cid, u.id);
    if (c.status !== 'REQUESTED' || c.requested_by === u.id) conflict();
    const status = choice(b.status, ['ACTIVE', 'DECLINED']);
    if (await blocked(d, u.id, other(c, u.id))) conflict();
    await d.run('UPDATE conversations SET status=? WHERE id=?', status, c.id);
    return { status };
}

export async function updateConversationSettings({ d, u, b, p }) {
    const c = await member(d, p.cid, u.id);
    for (const k of ['muted', 'archived', 'pinned']) {
        if (typeof b[k] === 'boolean') {
            await d.run(
                `UPDATE conversation_members SET ${k}=? WHERE conversation_id=? AND user_id=?`,
                +b[k],
                c.id,
                u.id
            );
        }
    }
    return { ok: true };
}

export async function setTyping({ d, u, p }) {
    const c = await member(d, p.cid, u.id);
    if (c.status !== 'ACTIVE' || (await blocked(d, u.id, other(c, u.id)))) conflict();
    rate('typing:' + u.id, 60, 60000);
    await d.run(
        'UPDATE conversation_members SET typing_until=? WHERE conversation_id=? AND user_id=?',
        new Date(Date.now() + 5000).toISOString(),
        c.id,
        u.id
    );
    return { ok: true };
}

export async function markRead({ d, u, p, b }) {
    const c = await member(d, p.cid, u.id);
    const m = await d.get(
        'SELECT created_at FROM chat_messages WHERE id=? AND conversation_id=?',
        uuid(b.messageId),
        c.id
    );
    requireRow(m);
    await d.run(
        'UPDATE conversation_members SET read_at=CASE WHEN read_at IS NULL OR read_at<? THEN ? ELSE read_at END WHERE conversation_id=? AND user_id=?',
        m.created_at,
        m.created_at,
        c.id,
        u.id
    );
    return { ok: true };
}

export async function setBlock({ d, u, p, b }) {
    const peer = uuid(p.uid);
    requireRow(await d.get('SELECT id FROM users WHERE id=?', peer));
    if (peer === u.id) conflict();
    if (typeof b.blocked !== 'boolean') fail(422, 'INVALID_FIELD', 'Thiếu lựa chọn.');
    if (b.blocked) {
        await d.run(
            'INSERT INTO blocks(user_id,blocked_id) VALUES(?,?) ON CONFLICT DO NOTHING',
            u.id,
            peer
        );
    } else {
        await d.run('DELETE FROM blocks WHERE user_id=? AND blocked_id=?', u.id, peer);
    }
    return { ok: true };
}

export const listChatReports = async ({ d }) =>
    d.all(
        'SELECT r.*,m.body,m.sender_id FROM chat_reports r JOIN chat_messages m ON m.id=r.message_id ORDER BY r.created_at DESC LIMIT 100'
    );

export async function resolveChatReport({ d, u, p, b }) {
    const r = requireRow(await d.get('SELECT * FROM chat_reports WHERE id=?', uuid(p.rid)));
    if (r.status !== 'OPEN') conflict();
    await d.run(
        'UPDATE chat_reports SET status=?,resolution=?,resolved_by=? WHERE id=?',
        choice(b.status, ['DISMISSED', 'ACTIONED']),
        text(b.reason, 10, 1000, 'Kết luận'),
        u.id,
        r.id
    );
    return { ok: true };
}
