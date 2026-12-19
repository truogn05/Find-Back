import { id, now } from '../../database/connection.mjs';
import { requireRow, conflict, other, notice } from '../common/access.mjs';
import { statePost } from '../posts/posts.service.mjs';
import { stateClaim, cancelOthers } from '../claims/claims.service.mjs';
import { member, blocked, conversationView } from './messenger.service.mjs';

async function createDirectClaim(d, post, uid, peerId) {
    const otherActive = await d.get(
        "SELECT id FROM claims WHERE (found_post_id=? OR lost_post_id=?) AND status IN ('ACCEPTED','DISPUTED')",
        post.id,
        post.id
    );
    if (otherActive) {
        conflict('Tin đăng này đang được bàn giao trong một yêu cầu khác.');
    }
    const finderId =
        post.type === 'FOUND' ? post.author_id : peerId === post.author_id ? uid : peerId;
    const claimantId =
        post.type === 'FOUND' ? (peerId === post.author_id ? uid : peerId) : post.author_id;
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
    return d.get('SELECT * FROM claims WHERE id=?', cid);
}

async function acceptSubmittedClaim(d, claim) {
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
    return d.get('SELECT * FROM claims WHERE id=?', claim.id);
}

export async function confirmHandoverService({ d, u, p }) {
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
        claim = await createDirectClaim(d, post, u.id, peerId);
    } else if (claim.status === 'SUBMITTED') {
        claim = await acceptSubmittedClaim(d, claim);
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

    return conversationView(d, c, u.id);
}
