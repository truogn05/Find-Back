import { id, now } from '../../database/connection.mjs';
import { uuid } from '../../middlewares/security.mjs';
import { requireRow, other } from '../common/access.mjs';

export async function member(d, cid, uid) {
    return requireRow(
        await d.get(
            'SELECT * FROM conversations WHERE id=? AND (user_a=? OR user_b=?)',
            uuid(cid),
            uid,
            uid
        )
    );
}

export async function blocked(d, a, b) {
    return !!(await d.get(
        'SELECT user_id FROM blocks WHERE (user_id=? AND blocked_id=?) OR (user_id=? AND blocked_id=?)',
        a,
        b,
        b,
        a
    ));
}

export async function findConversationClaim(d, postId, uid, peerId) {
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

function buildHandoverSummary(c, post, claim, uid, isBlocked, myReview) {
    if (!post) return null;
    const mySide = claim ? (claim.finder_id === uid ? 'finder' : 'claimant') : null;
    const myConfirmed = Boolean(claim && mySide && claim[mySide + '_confirmed_at']);
    const peerConfirmed = Boolean(
        claim && mySide && claim[(mySide === 'finder' ? 'claimant' : 'finder') + '_confirmed_at']
    );
    const activeClaimAllowed = !claim || ['SUBMITTED', 'ACCEPTED'].includes(claim.status);
    return {
        postId: post.id,
        postTitle: post.title,
        postType: post.type,
        postStatus: post.status,
        claimId: claim?.id || null,
        claimStatus: claim?.status || null,
        myConfirmed,
        peerConfirmed,
        confirmedCount: (myConfirmed ? 1 : 0) + (peerConfirmed ? 1 : 0),
        completed: claim?.status === 'COMPLETED' || post.status === 'RESOLVED',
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

export async function conversationView(d, c, uid) {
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
    return {
        id: c.id,
        status: c.status,
        requestedBy: c.requested_by,
        peer,
        post,
        handover: buildHandoverSummary(c, post, claim, uid, isBlocked, myReview),
        own,
        remote,
        unread: Number(unreadRow?.n || 0),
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

export async function ensureFallbackPost(d, uid, peerId) {
    return (
        (await d.get(
            "SELECT id FROM posts WHERE author_id=? AND status IN ('OPEN','RESERVED') ORDER BY created_at DESC LIMIT 1",
            peerId
        )) ||
        (await d.get(
            "SELECT id FROM posts WHERE author_id=? AND status IN ('OPEN','RESERVED') ORDER BY created_at DESC LIMIT 1",
            uid
        )) ||
        (await d.get(
            'SELECT id FROM posts WHERE author_id=? ORDER BY created_at DESC LIMIT 1',
            peerId
        ))
    );
}

export async function createConversationRow(d, a, z, postId, requesterId) {
    const cid = id();
    await d.run(
        'INSERT INTO conversations(id,user_a,user_b,post_id,status,requested_by,created_at) VALUES(?,?,?,?,?,?,?)',
        cid,
        a,
        z,
        postId,
        'REQUESTED',
        requesterId,
        now()
    );
    for (const uid of [a, z]) {
        await d.run(
            'INSERT INTO conversation_members(conversation_id,user_id) VALUES(?,?)',
            cid,
            uid
        );
    }
    return cid;
}
