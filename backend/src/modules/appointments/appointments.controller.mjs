import { id, now } from '../../database/connection.mjs';
import { text, choice, fail } from '../../middlewares/security.mjs';
import { claimFor, conflict, requireRow, notice } from '../common/access.mjs';
import { coordinates } from '../geolocation/geolocation.service.mjs';

export async function listAppointments({ d, u, p }) {
    await claimFor(d, p.cid, u.id);
    return d.all(
        'SELECT * FROM appointments WHERE claim_id=? ORDER BY created_at DESC LIMIT 20',
        p.cid
    );
}

export async function createAppointment({ d, u, p, b }) {
    const c = await claimFor(d, p.cid, u.id);
    if (c.status !== 'ACCEPTED') conflict();
    const time = new Date(b.startsAt);
    if (!Number.isFinite(+time) || +time < Date.now() + 60000 || +time > Date.now() + 30 * 86400000)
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
        'INSERT INTO appointments(id,claim_id,proposed_by,starts_at,place,lat,lng,status,created_at) VALUES(?,?,?,?,?,?,?,?,?)',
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
}

export async function decideAppointment({ d, u, p, b }) {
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
}
