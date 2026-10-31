import { randomBytes } from 'node:crypto';
import { id, now } from '../../db.mjs';
import { hash, text, choice, fail, rate } from '../../security.mjs';
import { claimFor, conflict, requireRow, notice } from '../common/helpers.mjs';
import { coordinates } from '../geo/service.mjs';
export function registerHandover(route) {
    route('GET', '/claims/:cid/appointments', 'user', async ({ d, u, p }) => {
        await claimFor(d, p.cid, u.id);
        return d.all(
            'SELECT * FROM appointments WHERE claim_id=? ORDER BY created_at DESC LIMIT 20',
            p.cid
        );
    });
    route('POST', '/claims/:cid/appointments', 'user', async ({ d, u, p, b }) => {
        const c = await claimFor(d, p.cid, u.id);
        if (c.status !== 'ACCEPTED') conflict();
        const time = new Date(b.startsAt);
        if (
            !Number.isFinite(+time) ||
            +time < Date.now() + 60000 ||
            +time > Date.now() + 30 * 86400000
        )
            fail(422, 'INVALID_DATE', 'Lịch hẹn phải trong 30 ngày tới.');
        const place = text(b.place, 5, 200, 'Nơi hẹn');
        let loc = null;
        if (b.lat != null || b.lng != null) loc = coordinates(b.lat, b.lng);
        await d.run(
            "UPDATE appointments SET status='SUPERSEDED' WHERE claim_id=? AND status IN ('PROPOSED','ACCEPTED')",
            c.id
        );
        const aid = id();
        await d.run(
            'INSERT INTO appointments VALUES(?,?,?,?,?,?,?,?,?)',
            aid,
            c.id,
            u.id,
            time.toISOString(),
            place,
            loc?.lat ?? null,
            loc?.lng ?? null,
            'PROPOSED',
            now()
        );
        await notice(
            d,
            u.id === c.finder_id ? c.claimant_id : c.finder_id,
            'appointment:' + aid,
            'APPOINTMENT',
            { claimId: c.id }
        );
        return { id: aid };
    });
    route('POST', '/claims/:cid/appointments/:aid/decision', 'user', async ({ d, u, p, b }) => {
        const c = await claimFor(d, p.cid, u.id);
        if (c.status !== 'ACCEPTED') conflict();
        const a = requireRow(
            await d.get('SELECT * FROM appointments WHERE id=? AND claim_id=?', p.aid, c.id)
        );
        const status = choice(b.status, ['ACCEPTED', 'DECLINED', 'CANCELLED']);
        if (
            !['PROPOSED', 'ACCEPTED'].includes(a.status) ||
            ((status === 'ACCEPTED' || status === 'DECLINED') &&
                (a.status !== 'PROPOSED' || a.proposed_by === u.id)) ||
            (status === 'ACCEPTED' && Date.parse(a.starts_at) <= Date.now())
        )
            conflict();
        await d.run('UPDATE appointments SET status=? WHERE id=?', status, a.id);
        await notice(
            d,
            u.id === c.finder_id ? c.claimant_id : c.finder_id,
            `appointment:${a.id}:${status}`,
            'APPOINTMENT',
            { claimId: c.id }
        );
        return { ok: true };
    });
    route('POST', '/claims/:cid/qr', 'user', async ({ d, u, p }) => {
        const c = await claimFor(d, p.cid, u.id);
        if (
            c.status !== 'ACCEPTED' ||
            c.finder_id !== u.id ||
            c.finder_cancel_at ||
            c.claimant_cancel_at
        )
            conflict();
        rate('qr:' + u.id, 10, 60000);
        const code = randomBytes(24).toString('hex');
        await d.run(
            'UPDATE handover_codes SET used_at=? WHERE claim_id=? AND used_at IS NULL',
            now(),
            c.id
        );
        await d.run(
            'INSERT INTO handover_codes(code_hash,claim_id,expires_at) VALUES(?,?,?)',
            hash(code),
            c.id,
            new Date(Date.now() + 300000).toISOString()
        );
        let image = null;
        try {
            const { default: qr } = await import('qrcode');
            image = await qr.toDataURL(code, { width: 240, margin: 2 });
        } catch {}
        return { code, image, expiresIn: 300 };
    });
    // QR is a possession check, not a replacement for either explicit confirmation.
    route('POST', '/claims/:cid/qr/redeem', 'user', async ({ d, u, p, b }) => {
        const c = await claimFor(d, p.cid, u.id);
        if (
            c.status !== 'ACCEPTED' ||
            c.claimant_id !== u.id ||
            c.finder_cancel_at ||
            c.claimant_cancel_at
        )
            conflict();
        rate('qr-redeem:' + u.id, 15, 60000);
        const key = hash(text(b.code, 48, 48, 'Mã bàn giao'));
        requireRow(
            await d.get(
                'SELECT * FROM handover_codes WHERE code_hash=? AND claim_id=? AND expires_at>? AND used_at IS NULL',
                key,
                c.id,
                now()
            )
        );
        await d.run('UPDATE handover_codes SET used_at=? WHERE code_hash=?', now(), key);
        await notice(d, c.finder_id, 'qr:' + key, 'QR_VERIFIED', { claimId: c.id });
        return { ok: true, requiresBothConfirmations: true };
    });
    route('POST', '/claims/:cid/review', 'user', async ({ d, u, p, b }) => {
        const c = await claimFor(d, p.cid, u.id);
        if (c.status !== 'COMPLETED') conflict();
        const r = b.rating;
        if (!Number.isInteger(r) || r < 1 || r > 5) fail(422, 'INVALID_RATING', 'Điểm từ 1 đến 5.');
        await d.run(
            'INSERT INTO reviews VALUES(?,?,?,?,?,?) ON CONFLICT(claim_id,reviewer_id) DO NOTHING',
            c.id,
            u.id,
            u.id === c.finder_id ? c.claimant_id : c.finder_id,
            r,
            text(b.comment || '', 0, 500, 'Nhận xét'),
            now()
        );
        return { ok: true };
    });
    route('GET', '/reputation/:uid', 'public', async ({ d, p }) => {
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
                ...(count >= 3 && Number(reviews.average) >= 4
                    ? ['Được cộng đồng đánh giá tốt']
                    : []),
            ],
        };
    });
}
