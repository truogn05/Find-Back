import { id, now } from '../../database/connection.mjs';
import { fail, uuid, text, choice, rate } from '../../middlewares/security.mjs';
import { save, sanitize, load } from '../../integrations/storage/images.mjs';
import { requireRow, conflict, other, notice, postFor, limit } from '../common/access.mjs';
import { statePost } from '../posts/posts.service.mjs';
import { stateClaim, cancelOthers } from '../claims/claims.service.mjs';

async function member(d, cid, uid) {
    return requireRow(
        await d.get(
            'SELECT * FROM conversations WHERE id=? AND (user_a=? OR user_b=?)',
            uuid(cid),
            uid,
            uid
        )
    );
}

async function blocked(d, a, b) {
    return !!(await d.get(
        'SELECT user_id FROM blocks WHERE (user_id=? AND blocked_id=?) OR (user_id=? AND blocked_id=?)',
        a,
        b,
        b,
        a
    ));
}

async function findConversationClaim(d, postId, uid, peerId) {
    if (!postId) return null;
    return d.get(
        `SELECT * FROM claims
         WHERE (found_post_id=? OR lost_post_id=?)
           AND ((finder_id=? AND claimant_id=?) OR (finder_id=? AND claimant_id=?))
         ORDER BY CASE status WHEN 'ACCEPTED' THEN 0 WHEN 'COMPLETED' THEN 1 WHEN 'SUBMITTED' THEN 2 ELSE 3 END, created_at DESC
         LIMIT 1`,
        postId,
        postId,
        uid,
        peerId,
        peerId,
        uid
    );
}

async function view(d, c, uid) {
    const peerId = other(c, uid);
    const [person, own, remote, last, post, presence, isBlocked, claim] = await Promise.all([
        d.get('SELECT id,display_name,username,avatar_key,status FROM users WHERE id=?', peerId),
        d.get(
            'SELECT * FROM conversation_members WHERE conversation_id=? AND user_id=?',
            c.id,
            uid
        ),
        d.get(
            'SELECT read_at,delivered_at,typing_until FROM conversation_members WHERE conversation_id=? AND user_id=?',
            c.id,
            peerId
        ),
        d.get(
            'SELECT * FROM chat_messages WHERE conversation_id=? ORDER BY created_at DESC,id DESC LIMIT 1',
            c.id
        ),
        d.get('SELECT id,title,status,type,author_id FROM posts WHERE id=?', c.post_id),
        d.get('SELECT seen_at FROM presence WHERE user_id=?', peerId),
        blocked(d, uid, peerId),
        findConversationClaim(d, c.post_id, uid, peerId),
    ]);
    const [unRow, unreadRow, myReview] = await Promise.all([
        person && !person.username
            ? d.get('SELECT username FROM user_usernames WHERE user_id=?', peerId)
            : null,
        d.get(
            'SELECT COUNT(*) AS n FROM chat_messages WHERE conversation_id=? AND sender_id<>? AND created_at>?',
            c.id,
            uid,
            own?.read_at || ''
        ),
        claim && claim.status === 'COMPLETED'
            ? d.get(
                  'SELECT rating,is_default FROM reviews WHERE claim_id=? AND reviewer_id=?',
                  claim.id,
                  uid
              )
            : null,
    ]);
    const peer = person
        ? { ...person, username: person.username || unRow?.username || null }
        : {
              id: peerId,
              display_name: 'Người dùng FindBack',
              username: null,
              avatar_key: null,
              status: 'LOCKED',
          };
    const unread = Number(unreadRow?.n || 0);

    let handover = null;
    if (post) {
        const mySide = claim ? (claim.finder_id === uid ? 'finder' : 'claimant') : null;
        const myConfirmed = Boolean(
            claim && mySide && claim[mySide + '_confirmed_at']
        );
        const peerConfirmed = Boolean(
            claim &&
                mySide &&
                claim[(mySide === 'finder' ? 'claimant' : 'finder') + '_confirmed_at']
        );
        const confirmedCount = (myConfirmed ? 1 : 0) + (peerConfirmed ? 1 : 0);
        const completed = claim?.status === 'COMPLETED' || post.status === 'RESOLVED';
        const activeClaimAllowed = !claim || ['SUBMITTED', 'ACCEPTED'].includes(claim.status);
        handover = {
            postId: post.id,
            postTitle: post.title,
            postType: post.type,
            postStatus: post.status,
            claimId: claim?.id || null,
            claimStatus: claim?.status || null,
            myConfirmed,
            peerConfirmed,
            confirmedCount,
            completed,
            canConfirm:
                c.status === 'ACTIVE' &&
                !isBlocked &&
                ['OPEN', 'RESERVED'].includes(post.status) &&
                !myConfirmed &&
                activeClaimAllowed,
            canReview:
                Boolean(claim && claim.status === 'COMPLETED') &&
                (!myReview || Number(myReview.is_default || 0) === 1),
        };
    }

    return {
        id: c.id,
        status: c.status,
        requestedBy: c.requested_by,
        peer,
        post,
        handover,
        own,
        remote,
        unread,
        last: last
            ? {
                  ...last,
                  body: last.removed_at ? 'Tin nhắn đã thu hồi' : last.body,
                  storage_key: undefined,
              }
            : null,
        online: !!presence && Date.now() - Date.parse(presence.seen_at) < 35000,
        blocked: isBlocked,
    };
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
        peerId = uuid(b.peerUserId);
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
            return view(d, existingConv, u.id);
        }
        const fallbackPost =
            (await d.get(
                "SELECT id FROM posts WHERE author_id=? AND status IN ('OPEN','RESERVED') ORDER BY created_at DESC LIMIT 1",
                peerId
            )) ||
            (await d.get(
                "SELECT id FROM posts WHERE author_id=? AND status IN ('OPEN','RESERVED') ORDER BY created_at DESC LIMIT 1",
                u.id
            )) ||
            (await d.get(
                'SELECT id FROM posts WHERE author_id=? ORDER BY created_at DESC LIMIT 1',
                peerId
            ));
        if (!fallbackPost)
            conflict('Người dùng này chưa có tin đăng nào để bắt đầu cuộc trò chuyện.');
        postId = fallbackPost.id;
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
        const cid = id();
        await d.run(
            'INSERT INTO conversations(id,user_a,user_b,post_id,status,requested_by,created_at) VALUES(?,?,?,?,?,?,?)',
            cid,
            a,
            z,
            postId,
            'REQUESTED',
            u.id,
            now()
        );
        for (const uid of [a, z])
            await d.run(
                'INSERT INTO conversation_members(conversation_id,user_id) VALUES(?,?)',
                cid,
                uid
            );
        await notice(d, peerId, 'conversation:' + cid, 'CHAT_REQUEST', {
            conversationId: cid,
        });
        c = await member(d, cid, u.id);
    }
    return view(d, c, u.id);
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
    const views = await Promise.all(rows.map((c) => view(d, c, u.id)));
    const tab = q.get('tab');
    const out = [];
    for (const x of views) {
        if (tab === 'archived') {
            if (x.own.archived) out.push(x);
        } else if (tab === 'pending') {
            if (!x.own.archived && x.status === 'REQUESTED') out.push(x);
        } else if (tab === 'all') {
            if (!x.own.archived && x.status === 'ACTIVE') out.push(x);
        } else if (q.get('archived') === '1' ? x.own.archived : !x.own.archived) {
            out.push(x);
        }
    }
    return out.sort(
        (a, b) =>
            b.own.pinned - a.own.pinned ||
            (b.last?.created_at || '').localeCompare(a.last?.created_at || '')
    );
}

export const getConversation = async ({ d, u, p }) => view(d, await member(d, p.cid, u.id), u.id);

export async function confirmConversationHandover({ d, u, p }) {
    const c = await member(d, p.cid, u.id);
    const peerId = other(c, u.id);
    if (c.status !== 'ACTIVE' || (await blocked(d, u.id, peerId))) {
        conflict('Cuộc trò chuyện chưa sẵn sàng để xác nhận bàn giao.');
    }
    const post = requireRow(await d.get('SELECT * FROM posts WHERE id=?', c.post_id));
    if (!['OPEN', 'RESERVED'].includes(post.status)) {
        conflict('Tin đăng này không còn ở trạng thái mở để bàn giao.');
    }

    let claim = await d.get(
        `SELECT * FROM claims
         WHERE (found_post_id=? OR lost_post_id=?)
           AND ((finder_id=? AND claimant_id=?) OR (finder_id=? AND claimant_id=?))
           AND status IN ('SUBMITTED','ACCEPTED')
         ORDER BY CASE status WHEN 'ACCEPTED' THEN 0 ELSE 1 END, created_at DESC
         LIMIT 1`,
        post.id,
        post.id,
        u.id,
        peerId,
        peerId,
        u.id
    );

    if (!claim) {
        const otherActive = await d.get(
            "SELECT id FROM claims WHERE (found_post_id=? OR lost_post_id=?) AND status IN ('ACCEPTED','DISPUTED')",
            post.id,
            post.id
        );
        if (otherActive) {
            conflict('Tin đăng này đang được bàn giao trong một yêu cầu khác.');
        }
        const finderId =
            post.type === 'FOUND'
                ? post.author_id
                : peerId === post.author_id
                  ? u.id
                  : peerId;
        const claimantId =
            post.type === 'FOUND'
                ? peerId === post.author_id
                    ? u.id
                    : peerId
                : post.author_id;
        const cid = id();
        const stamp = now();
        await d.run(
            'INSERT INTO claims(id,found_post_id,lost_post_id,claimant_id,finder_id,evidence,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)',
            cid,
            post.id,
            post.type === 'LOST' ? post.id : null,
            claimantId,
            finderId,
            'Xác nhận bàn giao trực tiếp qua tin nhắn.',
            'ACCEPTED',
            stamp,
            stamp
        );
        if (post.status === 'OPEN') {
            await statePost(d, post.id, 'RESERVED');
        }
        claim = await d.get('SELECT * FROM claims WHERE id=?', cid);
    } else if (claim.status === 'SUBMITTED') {
        const otherActive = await d.get(
            "SELECT id FROM claims WHERE id<>? AND (found_post_id=? OR lost_post_id=?) AND status IN ('ACCEPTED','DISPUTED')",
            claim.id,
            claim.found_post_id,
            claim.lost_post_id || claim.found_post_id
        );
        if (otherActive) {
            conflict('Tin đăng này đang được bàn giao trong một yêu cầu khác.');
        }
        for (const pid of [claim.found_post_id, claim.lost_post_id].filter(Boolean)) {
            const linked = await d.get('SELECT id,status FROM posts WHERE id=?', pid);
            if (linked && linked.status === 'OPEN') {
                await statePost(d, pid, 'RESERVED');
            }
        }
        await stateClaim(d, claim, 'ACCEPTED');
        await cancelOthers(d, claim);
        claim = await d.get('SELECT * FROM claims WHERE id=?', claim.id);
    }

    const side = claim.finder_id === u.id ? 'finder' : 'claimant';
    if (!claim[side + '_confirmed_at']) {
        const stamp = now();
        await d.run(
            `UPDATE claims SET ${side}_confirmed_at=?,updated_at=? WHERE id=?`,
            stamp,
            stamp,
            claim.id
        );
        await notice(d, peerId, `confirm:${claim.id}:${side}`, 'CONFIRMED', {
            claimId: claim.id,
        });
        const fresh = await d.get('SELECT * FROM claims WHERE id=?', claim.id);
        if (fresh.finder_confirmed_at && fresh.claimant_confirmed_at) {
            await stateClaim(d, fresh, 'COMPLETED');
            const postIds = [...new Set([fresh.found_post_id, fresh.lost_post_id].filter(Boolean))];
            for (const pid of postIds) {
                await statePost(d, pid, 'RESOLVED');
            }
        }
    }

    return view(d, c, u.id);
}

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
    for (const k of ['muted', 'archived', 'pinned'])
        if (typeof b[k] === 'boolean')
            await d.run(
                `UPDATE conversation_members SET ${k}=? WHERE conversation_id=? AND user_id=?`,
                +b[k],
                c.id,
                u.id
            );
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

export async function listMessages({ d, u, p, q }) {
    const c = await member(d, p.cid, u.id);
    const rows = await d.all(
        'SELECT * FROM chat_messages WHERE conversation_id=? ORDER BY created_at DESC,id DESC LIMIT ?',
        c.id,
        limit(q, 200)
    );
    if (rows.length)
        await d.run(
            'UPDATE conversation_members SET delivered_at=CASE WHEN delivered_at IS NULL OR delivered_at<? THEN ? ELSE delivered_at END WHERE conversation_id=? AND user_id=?',
            rows[0].created_at,
            rows[0].created_at,
            c.id,
            u.id
        );
    return rows.reverse().map((m) => ({
        ...m,
        body: m.removed_at ? 'Tin nhắn đã thu hồi' : m.body,
        image: m.storage_key && !m.removed_at ? `/api/v1/messenger/messages/${m.id}/image` : null,
        storage_key: undefined,
    }));
}

export async function sendMessage({ d, u, p, b, files, newKeys }) {
    const c = await member(d, p.cid, u.id);
    const peer = other(c, u.id),
        client = uuid(b.clientId);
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
    if (b.replyId)
        requireRow(
            await d.get(
                'SELECT id FROM chat_messages WHERE id=? AND conversation_id=?',
                uuid(b.replyId),
                c.id
            )
        );
    let key = null;
    if (files.length) {
        key = await save(await sanitize(files[0]));
        newKeys.push(key);
    }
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

export async function getMessageImage({ d, u, p }) {
    const m = requireRow(await d.get('SELECT * FROM chat_messages WHERE id=?', uuid(p.mid)));
    await member(d, m.conversation_id, u.id);
    requireRow(m.storage_key && !m.removed_at);
    return { __image: await load(m.storage_key) };
}

export async function recallMessage({ d, u, p }) {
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

export async function reportMessage({ d, u, p, b }) {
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

export async function setBlock({ d, u, p, b }) {
    const peer = uuid(p.uid);
    requireRow(await d.get('SELECT id FROM users WHERE id=?', peer));
    if (peer === u.id) conflict();
    if (typeof b.blocked !== 'boolean') fail(422, 'INVALID_FIELD', 'Thiếu lựa chọn.');
    if (b.blocked)
        await d.run(
            'INSERT INTO blocks(user_id,blocked_id) VALUES(?,?) ON CONFLICT DO NOTHING',
            u.id,
            peer
        );
    else await d.run('DELETE FROM blocks WHERE user_id=? AND blocked_id=?', u.id, peer);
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
