import { randomBytes } from 'node:crypto';
import { id, now } from '../../database/connection.mjs';
import { hash, text, rate } from '../../middlewares/security.mjs';
import { claimFor, conflict, requireRow, notice } from '../common/access.mjs';

export async function createHandoverCode({ d, u, p }) {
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
}

export async function redeemHandoverCode({ d, u, p, b }) {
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
}
