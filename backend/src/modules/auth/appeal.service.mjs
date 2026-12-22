import { id, now } from '../../database/connection.mjs';
import {
    fail,
    hash,
    rate,
    refreshCookie,
    decode,
    signAppealToken,
    text,
    verifyAppealToken,
} from '../../middlewares/security.mjs';
import { conflict } from '../common/errors.mjs';

export async function throwAccountLocked(d, u) {
    const pending = await d.get(
        "SELECT id FROM account_appeals WHERE user_id=? AND status='OPEN' LIMIT 1",
        u.id
    );
    const appealToken = signAppealToken(u.id);
    fail(403, 'ACCOUNT_LOCKED', 'Tài khoản của bạn đã bị khóa.', {
        lockReason: u.lock_reason || '',
        appealToken,
        hasPendingAppeal: Boolean(pending),
        displayName: u.display_name || '',
        email: u.email || '',
    });
}

export async function submitAppealService({ d, b, ip }) {
    const parsed = verifyAppealToken(b.appealToken);
    if (!parsed) {
        fail(401, 'INVALID_APPEAL_TOKEN', 'Phiên kháng nghị đã hết hạn. Vui lòng thử lại.');
    }
    rate(`appeal:${ip}:${parsed.sub}`, 5, 600000);
    const target = await d.get('SELECT * FROM users WHERE id=?', parsed.sub);
    if (!target || target.status !== 'LOCKED') {
        conflict('Tài khoản này hiện không ở trạng thái bị khóa.');
    }
    const existing = await d.get(
        "SELECT id FROM account_appeals WHERE user_id=? AND status='OPEN' LIMIT 1",
        target.id
    );
    if (existing) {
        conflict('Bạn đã gửi kháng nghị và đang chờ quản trị viên xem xét.');
    }
    const appealReason = text(b.reason, 10, 1000, 'Lý do kháng nghị');
    const aid = id();
    await d.run(
        'INSERT INTO account_appeals(id,user_id,lock_reason,reason,status,created_at) VALUES(?,?,?,?,?,?)',
        aid,
        target.id,
        target.lock_reason || null,
        appealReason,
        'OPEN',
        now()
    );
    return { id: aid, status: 'OPEN', ok: true };
}

export async function checkAuthStatusService({ d, req }) {
    const bearer = decode((req.headers.authorization || '').replace(/^Bearer /, ''));
    let row = null;
    if (bearer?.sub) {
        row = await d.get('SELECT * FROM users WHERE id=?', bearer.sub);
    } else {
        const rc = refreshCookie(req);
        if (rc) {
            const s = await d.get('SELECT user_id FROM sessions WHERE token_hash=?', hash(rc));
            if (s?.user_id) row = await d.get('SELECT * FROM users WHERE id=?', s.user_id);
        }
    }
    if (row && row.status === 'LOCKED') {
        await throwAccountLocked(d, row);
    }
    return { status: row && row.status === 'ACTIVE' ? 'ACTIVE' : 'GUEST' };
}
