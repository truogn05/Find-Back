import { id, now } from '../../database/connection.mjs';
import { text, fail } from '../../middlewares/security.mjs';
import { claimFor, conflict, requireRow } from '../common/access.mjs';

export async function reviewHandover({ d, u, p, b }) {
    const c = await claimFor(d, p.cid, u.id);
    if (c.status !== 'COMPLETED') conflict();
    const revieweeId = u.id === c.finder_id ? c.claimant_id : c.finder_id;
    if (b.skipped === true) {
        await d.run(
            'INSERT INTO reviews(claim_id,reviewer_id,reviewee_id,rating,comment,is_default,created_at) VALUES(?,?,?,?,?,1,?) ON CONFLICT(claim_id,reviewer_id) DO NOTHING',
            c.id,
            u.id,
            revieweeId,
            5,
            '',
            now()
        );
        return { ok: true, skipped: true };
    }
    const r = Number(b.rating);
    if (!Number.isInteger(r) || r < 1 || r > 5) fail(422, 'INVALID_RATING', 'Điểm từ 1 đến 5.');
    await d.run(
        'INSERT INTO reviews(claim_id,reviewer_id,reviewee_id,rating,comment,is_default,created_at) VALUES(?,?,?,?,?,0,?) ON CONFLICT(claim_id,reviewer_id) DO UPDATE SET rating=excluded.rating,comment=excluded.comment,is_default=0,created_at=excluded.created_at WHERE reviews.is_default=1',
        c.id,
        u.id,
        revieweeId,
        r,
        text(b.comment || '', 0, 500, 'Nhận xét'),
        now()
    );
    return { ok: true };
}

export async function getReputation({ d, p }) {
    const u = requireRow(
        await d.get(
            "SELECT id,display_name,created_at FROM users WHERE id=? AND status='ACTIVE'",
            p.uid
        )
    );
    const stats = await d.get(
        "SELECT COUNT(*) AS completed FROM claims WHERE status='COMPLETED' AND finder_id=?",
        u.id
    );
    const reviews = await d.get(
        'SELECT COUNT(*) AS count,AVG(rating) AS average FROM reviews WHERE reviewee_id=?',
        u.id
    );
    const completed = Number(stats.completed),
        count = Number(reviews.count);
    return {
        ...u,
        completed,
        count,
        average: count ? Number(reviews.average) : null,
        badges: [
            ...(completed >= 1 ? ['Đã hoàn trả đồ'] : []),
            ...(completed >= 10 ? ['10 lần hoàn trả'] : []),
            ...(count >= 3 && Number(reviews.average) >= 4 ? ['Được cộng đồng đánh giá tốt'] : []),
        ],
    };
}
