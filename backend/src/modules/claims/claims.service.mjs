import { id, now } from '../../database/connection.mjs';
import { uuid } from '../../middlewares/security.mjs';
import { need, notfound } from '../common/errors.mjs';
import { notice } from '../notifications/notification.service.mjs';

async function stateClaim(d, c, state, r = null) {
    await d.run(
        'UPDATE claims SET status=?,decision_reason=?,updated_at=? WHERE id=?',
        state,
        r,
        now(),
        c.id
    );
    for (const uid of [c.claimant_id, c.finder_id])
        await notice(
            d,
            uid,
            `claim:${c.id}:${state}:${state === 'ACCEPTED' ? id() : ''}`,
            `CLAIM_${state}`,
            { claimId: c.id }
        );
}
async function cancelOthers(d, c) {
    const others = await d.all(
        "SELECT * FROM claims WHERE status='SUBMITTED' AND id<>? AND (found_post_id=? OR lost_post_id=?)",
        c.id,
        c.found_post_id,
        c.lost_post_id || ''
    );
    for (const x of others)
        await stateClaim(d, x, 'CANCELLED', 'Đồ vật liên quan đã được giữ chỗ.');
}
async function getClaim(d, cid, u) {
    const c = need(await d.get('SELECT * FROM claims WHERE id=?', uuid(cid)));
    if (![c.finder_id, c.claimant_id].includes(u.id)) notfound();
    return c;
}
const participantSide = (c, u) => (u.id === c.finder_id ? 'finder' : 'claimant');
async function claimView(d, c) {
    const found = await d.get('SELECT title FROM posts WHERE id=?', c.found_post_id);
    const lost = c.lost_post_id
        ? await d.get('SELECT title FROM posts WHERE id=?', c.lost_post_id)
        : null;
    const a = await d.get('SELECT display_name FROM users WHERE id=?', c.claimant_id);
    const f = await d.get('SELECT display_name FROM users WHERE id=?', c.finder_id);
    return {
        id: c.id,
        foundPostId: c.found_post_id,
        lostPostId: c.lost_post_id,
        foundTitle: found?.title,
        lostTitle: lost?.title,
        claimantId: c.claimant_id,
        finderId: c.finder_id,
        claimantName: a?.display_name,
        finderName: f?.display_name,
        evidence: c.evidence,
        status: c.status,
        decisionReason: c.decision_reason,
        finderConfirmedAt: c.finder_confirmed_at,
        claimantConfirmedAt: c.claimant_confirmed_at,
        finderCancelAt: c.finder_cancel_at,
        claimantCancelAt: c.claimant_cancel_at,
        createdAt: c.created_at,
    };
}

export { stateClaim, cancelOthers, getClaim, participantSide, claimView };
