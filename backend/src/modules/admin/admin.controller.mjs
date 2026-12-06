import { id, now, dbInfo } from '../../database/connection.mjs';
import { fail, uuid, choice, invalidateAuthCache } from '../../middlewares/security.mjs';
import { notfound, conflict, need, reason } from '../common/errors.mjs';
import { getPost } from '../posts/posts.repository.mjs';
import { visible, postView, statePost } from '../posts/posts.service.mjs';
import { audit } from './audit.service.mjs';
import { stateClaim, getClaim, claimView } from '../claims/claims.service.mjs';
import { page } from '../common/pagination.mjs';

export async function createReport({ d, u, b }) {
    if (!!b.postId === !!b.messageId)
        fail(422, 'INVALID_FIELD', 'Chọn đúng một đối tượng báo cáo.');
    if (b.postId) {
        const x = await getPost(d, b.postId);
        if (!visible(x, u)) notfound();
    } else {
        const m = need(await d.get('SELECT * FROM messages WHERE id=?', uuid(b.messageId)));
        await getClaim(d, m.claim_id, u);
    }
    const col = b.postId ? 'post_id' : 'message_id',
        val = b.postId || b.messageId;
    if (
        await d.get(
            `SELECT id FROM reports WHERE reporter_id=? AND ${col}=? AND status='OPEN'`,
            u.id,
            val
        )
    )
        conflict('Báo cáo đang được xử lý.');
    const rid = id();
    await d.run(
        'INSERT INTO reports(id,reporter_id,post_id,message_id,reason,created_at) VALUES(?,?,?,?,?,?)',
        rid,
        u.id,
        b.postId || null,
        b.messageId || null,
        reason(b),
        now()
    );
    return { id: rid };
}

export async function listCases({ d, q }, table) {
    const conds = [];
    const params = [];
    const status = q.get('status');
    if (status) {
        conds.push('status=?');
        params.push(status);
    }
    const baseWhere = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
    const total = Number(
        (await d.get(`SELECT COUNT(*) AS n FROM ${table}` + baseWhere, ...params)).n
    );
    const limit = Math.min(50, Math.max(1, Math.floor(Number(q.get('limit')) || 12)));
    const pageConds = [...conds];
    const pageParams = [...params];
    const cursorId = q.get('cursor');
    if (cursorId) {
        const cur = await d.get(`SELECT id,created_at FROM ${table} WHERE id=?`, cursorId);
        if (cur) {
            pageConds.push('(created_at<? OR (created_at=? AND id<?))');
            pageParams.push(cur.created_at, cur.created_at, cur.id);
        }
    }
    const pageWhere = pageConds.length ? ' WHERE ' + pageConds.join(' AND ') : '';
    const rows = await d.all(
        `SELECT * FROM ${table}${pageWhere} ORDER BY created_at DESC,id DESC LIMIT ?`,
        ...pageParams,
        limit + 1
    );
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    return {
        __page: {
            data,
            meta: {
                nextCursor: hasMore ? data.at(-1)?.id || null : null,
                total,
            },
        },
    };
}

export async function getCase({ d, u, p, requestId }, table) {
    const x = need(await d.get(`SELECT * FROM ${table} WHERE id=?`, uuid(p.rid)));
    await audit(d, u, 'VIEW_CASE', table, x.id, 'Xem vụ việc', requestId);
    if (table === 'disputes') {
        const c = await d.get('SELECT * FROM claims WHERE id=?', x.claim_id);
        return {
            ...x,
            claim: await claimView(d, c),
            messages: await d.all(
                'SELECT * FROM messages WHERE claim_id=? ORDER BY created_at',
                c.id
            ),
        };
    }
    return {
        ...x,
        target: x.post_id
            ? await postView(d, await getPost(d, x.post_id), u)
            : await d.get('SELECT * FROM messages WHERE id=?', x.message_id),
    };
}

export async function resolveCase({ d, u, b, p, requestId }, table) {
    const x = need(await d.get(`SELECT * FROM ${table} WHERE id=?`, uuid(p.rid)));
    if (x.status !== 'OPEN') conflict();
    const r = reason(b);
    let s;
    if (table === 'reports') {
        s = choice(b.action, ['DISMISS', 'ACTION']) === 'DISMISS' ? 'DISMISSED' : 'ACTIONED';
    } else {
        const c = need(await d.get('SELECT * FROM claims WHERE id=?', x.claim_id));
        if (c.status !== 'DISPUTED') conflict();
        const action = choice(b.action, ['RESUME', 'CANCEL']);
        if (action === 'RESUME') {
            await d.run(
                'UPDATE claims SET finder_cancel_at=NULL,claimant_cancel_at=NULL WHERE id=?',
                c.id
            );
            await stateClaim(d, c, 'ACCEPTED', r);
        } else {
            await stateClaim(d, c, 'CANCELLED', r);
            for (const pid of [c.found_post_id, c.lost_post_id].filter(Boolean))
                await statePost(d, pid, 'OPEN');
        }
        s = 'RESOLVED';
    }
    await d.run(
        `UPDATE ${table} SET status=?,resolution=?,resolved_by=?,resolved_at=? WHERE id=?`,
        s,
        r,
        u.id,
        now(),
        x.id
    );
    await audit(d, u, b.action, table, x.id, r, requestId);
    return { ok: true };
}

export async function listUsers({ d, q }) {
    const conds = [];
    const params = [];
    const status = q.get('status');
    if (status) {
        conds.push('status=?');
        params.push(status);
    }
    const term = (q.get('q') || '').trim().toLowerCase();
    const isPg = dbInfo().isPg;
    if (term && !isPg) {
        const where = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
        const rows = await d.all(
            'SELECT id,email,phone,display_name,role,status,created_at FROM users' +
                where +
                ' ORDER BY created_at DESC,id DESC',
            ...params
        );
        return {
            __page: page(
                rows.filter(
                    (x) =>
                        (x.email || '').toLowerCase().includes(term) ||
                        (x.phone || '').toLowerCase().includes(term) ||
                        x.display_name.toLowerCase().includes(term)
                ),
                q
            ),
        };
    }
    if (term && isPg) {
        conds.push(
            "(LOWER(COALESCE(email,'')) LIKE ? OR LOWER(COALESCE(phone,'')) LIKE ? OR LOWER(display_name) LIKE ?)"
        );
        const pat = `%${term}%`;
        params.push(pat, pat, pat);
    }
    const baseWhere = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
    const total = Number((await d.get('SELECT COUNT(*) AS n FROM users' + baseWhere, ...params)).n);
    const limit = Math.min(50, Math.max(1, Math.floor(Number(q.get('limit')) || 12)));
    const pageConds = [...conds];
    const pageParams = [...params];
    const cursorId = q.get('cursor');
    if (cursorId) {
        const cur = await d.get('SELECT id,created_at FROM users WHERE id=?', cursorId);
        if (cur) {
            pageConds.push('(created_at<? OR (created_at=? AND id<?))');
            pageParams.push(cur.created_at, cur.created_at, cur.id);
        }
    }
    const pageWhere = pageConds.length ? ' WHERE ' + pageConds.join(' AND ') : '';
    const rows = await d.all(
        'SELECT id,email,phone,display_name,role,status,created_at FROM users' +
            pageWhere +
            ' ORDER BY created_at DESC,id DESC LIMIT ?',
        ...pageParams,
        limit + 1
    );
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    return {
        __page: {
            data,
            meta: {
                nextCursor: hasMore ? data.at(-1)?.id || null : null,
                total,
            },
        },
    };
}

export async function setUserStatus({ d, u, b, p, requestId }) {
    const x = need(await d.get('SELECT * FROM users WHERE id=?', uuid(p.uid)));
    if (x.role === 'ADMIN') conflict('Không thể khóa quản trị viên.');
    const s = choice(b.status, ['ACTIVE', 'LOCKED']),
        r = reason(b);
    await d.run('UPDATE users SET status=?,updated_at=? WHERE id=?', s, now(), x.id);
    if (s === 'LOCKED')
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',
            now(),
            x.id
        );
    invalidateAuthCache({ userId: x.id });
    await audit(d, u, s, 'USER', x.id, r, requestId);
    return { ok: true };
}

export const getStats = async ({ d }) => ({
    posts: await d.all('SELECT status,COUNT(*) AS count FROM posts GROUP BY status'),
    claims: await d.all('SELECT status,COUNT(*) AS count FROM claims GROUP BY status'),
    daily: await d.all(
        'SELECT substr(created_at,1,10) AS day,COUNT(*) AS count FROM posts GROUP BY substr(created_at,1,10) ORDER BY day DESC LIMIT 30'
    ),
    users: Number((await d.get('SELECT COUNT(*) AS count FROM users')).count),
});

export async function listAudit({ d, q }) {
    const total = Number((await d.get('SELECT COUNT(*) AS n FROM audit_logs')).n);
    const limit = Math.min(50, Math.max(1, Math.floor(Number(q.get('limit')) || 12)));
    const conds = [];
    const params = [];
    const cursorId = q.get('cursor');
    if (cursorId) {
        const cur = await d.get('SELECT id,created_at FROM audit_logs WHERE id=?', cursorId);
        if (cur) {
            conds.push('(created_at<? OR (created_at=? AND id<?))');
            params.push(cur.created_at, cur.created_at, cur.id);
        }
    }
    const where = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
    const rows = await d.all(
        'SELECT * FROM audit_logs' + where + ' ORDER BY created_at DESC,id DESC LIMIT ?',
        ...params,
        limit + 1
    );
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    return {
        __page: {
            data,
            meta: {
                nextCursor: hasMore ? data.at(-1)?.id || null : null,
                total,
            },
        },
    };
}

export async function listUserReports({ d, q }) {
    const status = q.get('status');
    const conds = [];
    const params = [];
    if (status) {
        conds.push('r.status=?');
        params.push(status);
    }
    const where = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
    const rows = await d.all(
        `SELECT r.*,ru.display_name AS reporter_name,tu.display_name AS target_name,tu.username AS target_username FROM user_reports r JOIN users ru ON ru.id=r.reporter_id JOIN users tu ON tu.id=r.target_user_id${where} ORDER BY r.created_at DESC LIMIT 100`,
        ...params
    );
    return rows;
}

export async function resolveUserReport({ d, u, b, p, requestId }) {
    const x = need(await d.get('SELECT * FROM user_reports WHERE id=?', uuid(p.rid)));
    if (x.status !== 'OPEN') conflict();
    const action = choice(b.action, ['VERIFY', 'DISMISS']);
    const nextStatus = action === 'VERIFY' ? 'VERIFIED' : 'DISMISSED';
    const r = reason(b);
    await d.run(
        'UPDATE user_reports SET status=?,resolution=?,resolved_by=?,resolved_at=? WHERE id=?',
        nextStatus,
        r,
        u.id,
        now(),
        x.id
    );
    await audit(d, u, action, 'USER_REPORT', x.id, r, requestId);
    return { ok: true, status: nextStatus };
}
