import { now } from '../../database/connection.mjs';
import { choice, invalidateAuthCache, uuid } from '../../middlewares/security.mjs';
import { conflict, need, reason } from '../common/errors.mjs';
import { audit } from './audit.service.mjs';

export function mapAccountAppeal(a) {
    return {
        id: a.id,
        kind: 'ACCOUNT_APPEAL',
        title: a.user_name
            ? `Kháng nghị mở khóa: ${a.user_name}${a.user_username ? ` (@${a.user_username})` : ''}`
            : 'Kháng nghị mở khóa tài khoản',
        category: 'Kháng nghị mở khóa',
        reason: a.reason,
        reporterName: a.user_name || a.user_email || '—',
        targetUserId: a.user_id,
        targetUserName: a.user_name || null,
        targetUserHandle: a.user_username || null,
        targetUserStatus: a.user_status || 'LOCKED',
        targetUserRole: a.user_role || 'USER',
        postId: null,
        postTitle: null,
        claimId: null,
        messageBody: a.lock_reason ? `Lý do bị khóa: ${a.lock_reason}` : null,
        status: a.status,
        resolution: a.resolution || null,
        createdAt: a.created_at,
    };
}

export async function resolveAccountAppealService({ d, u, b, p, requestId }) {
    const x = need(await d.get('SELECT * FROM account_appeals WHERE id=?', uuid(p.rid)));
    if (x.status !== 'OPEN') conflict();
    const action = choice(b.action, ['APPROVE', 'REJECT']);
    const r = reason(b);
    const stamp = now();
    const nextStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';
    await d.run(
        'UPDATE account_appeals SET status=?,resolution=?,resolved_by=?,resolved_at=? WHERE id=?',
        nextStatus,
        r,
        u.id,
        stamp,
        x.id
    );
    if (action === 'APPROVE') {
        await d.run(
            "UPDATE users SET status='ACTIVE',lock_reason=NULL,updated_at=? WHERE id=?",
            stamp,
            x.user_id
        );
        invalidateAuthCache({ userId: x.user_id });
    }
    await audit(d, u, `APPEAL_${action}`, 'USER', x.user_id, r, requestId);
    return { ok: true, status: nextStatus };
}
