import { id, now } from '../../database/connection.mjs';
import { fail, uuid, text, rate } from '../../middlewares/security.mjs';
import { save, sanitize, load } from '../../integrations/storage/images.mjs';
import { requireRow, conflict, other, notice, limit } from '../common/access.mjs';
import { blocked, member } from './messenger.service.mjs';

export async function listMessagesService({ d, u, p, q }) {
    const c = await member(d, p.cid, u.id);
    const rows = await d.all(
        'SELECT * FROM chat_messages WHERE conversation_id=? ORDER BY created_at DESC,id DESC LIMIT ?',
        c.id,
        limit(q, 200)
    );
    if (rows.length) {
        await d.run(
            'UPDATE conversation_members SET delivered_at=CASE WHEN delivered_at IS NULL OR delivered_at<? THEN ? ELSE delivered_at END WHERE conversation_id=? AND user_id=?',
            rows[0].created_at,
            rows[0].created_at,
            c.id,
            u.id
        );
    }
    return rows.reverse().map((m) => ({
        ...m,
        body: m.removed_at ? 'Tin nhắn đã thu hồi' : m.body,
        image: m.storage_key && !m.removed_at ? `/api/v1/messenger/messages/${m.id}/image` : null,
        storage_key: undefined,
    }));
}

export async function sendMessageService({ d, u, p, b, files, newKeys }) {
    const c = await member(d, p.cid, u.id);
    const peer = other(c, u.id);
    const client = uuid(b.clientId);
    const prev = await d.get(
        'SELECT id FROM chat_messages WHERE conversation_id=? AND sender_id=? AND client_id=?',
        c.id,
        u.id,
        client
    );
    if (prev) return prev;
    if (!['ACTIVE', 'REQUESTED'].includes(c.status) || (await blocked(d, u.id, peer)))
        conflict('Cuộc trò chuyện đã bị từ chối hoặc đã bị chặn.');
    if (c.status === 'REQUESTED' && u.id !== c.requested_by) {
        await d.run("UPDATE conversations SET status='ACTIVE' WHERE id=?", c.id);
    }
    rate('chat:' + u.id, 60, 60000);
    if (files.length > 1) fail(422, 'INVALID_IMAGE', 'Tối đa một ảnh mỗi tin.');
    const body = text(b.body || '', files.length ? 0 : 1, 2000, 'Tin nhắn');
    if (b.replyId) {
        requireRow(
            await d.get(
                'SELECT id FROM chat_messages WHERE id=? AND conversation_id=?',
                uuid(b.replyId),
                c.id
            )
        );
    }
    const key = files.length ? await save(await sanitize(files[0])) : null;
    if (key) newKeys.push(key);
    const mid = id();
    await d.run(
        'INSERT INTO chat_messages(id,conversation_id,sender_id,client_id,body,storage_key,reply_id,created_at) VALUES(?,?,?,?,?,?,?,?)',
        mid,
        c.id,
        u.id,
        client,
        body,
        key,
        b.replyId || null,
        now()
    );
    const pref = await d.get(
        'SELECT muted FROM conversation_members WHERE conversation_id=? AND user_id=?',
        c.id,
        peer
    );
    if (!pref.muted) await notice(d, peer, 'chat:' + mid, 'CHAT_MESSAGE', { conversationId: c.id });
    return { id: mid };
}

export async function getMessageImageService({ d, u, p }) {
    const m = requireRow(await d.get('SELECT * FROM chat_messages WHERE id=?', uuid(p.mid)));
    await member(d, m.conversation_id, u.id);
    requireRow(m.storage_key && !m.removed_at);
    return { __image: await load(m.storage_key) };
}

export async function recallMessageService({ d, u, p }) {
    const m = requireRow(
        await d.get('SELECT * FROM chat_messages WHERE id=? AND sender_id=?', uuid(p.mid), u.id)
    );
    await member(d, m.conversation_id, u.id);
    if (Date.now() - Date.parse(m.created_at) > 600000) conflict('Chỉ thu hồi trong 10 phút.');
    await d.run(
        'UPDATE chat_messages SET removed_at=COALESCE(removed_at,?) WHERE id=?',
        now(),
        m.id
    );
    return { ok: true };
}

export async function reportMessageService({ d, u, p, b }) {
    const m = requireRow(await d.get('SELECT * FROM chat_messages WHERE id=?', uuid(p.mid)));
    await member(d, m.conversation_id, u.id);
    if (m.sender_id === u.id) conflict();
    await d.run(
        'INSERT INTO chat_reports(id,message_id,reporter_id,reason,created_at) VALUES(?,?,?,?,?) ON CONFLICT(message_id,reporter_id) DO NOTHING',
        id(),
        m.id,
        u.id,
        text(b.reason, 10, 1000, 'Lý do'),
        now()
    );
    return { ok: true };
}
