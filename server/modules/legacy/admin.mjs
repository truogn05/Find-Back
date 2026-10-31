import { id, now } from '../../db.mjs';
import { fail, uuid, choice } from '../../security.mjs';

import {
    notfound,
    conflict,
    need,
    reason,
    getPost,
    visible,
    postView,
    audit,
    statePost,
    stateClaim,
    getClaim,
    claimView,
    page,
} from './services.mjs';
export function register(route) {
    route('POST', '/reports', 'user', async ({ d, u, b }) => {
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
    });
    for (const table of ['reports', 'disputes']) {
        route('GET', '/admin/' + table, 'admin', async ({ d, q }) => ({
            __page: page(
                (await d.all(`SELECT * FROM ${table} ORDER BY created_at DESC,id DESC`)).filter(
                    (x) => !q.get('status') || x.status === q.get('status')
                ),
                q
            ),
        }));
        route('GET', '/admin/' + table + '/:rid', 'admin', async ({ d, u, p, requestId }) => {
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
        });
        route(
            'POST',
            '/admin/' + table + '/:rid/resolve',
            'admin',
            async ({ d, u, b, p, requestId }) => {
                const x = need(await d.get(`SELECT * FROM ${table} WHERE id=?`, uuid(p.rid)));
                if (x.status !== 'OPEN') conflict();
                const r = reason(b);
                let s;
                if (table === 'reports') {
                    s =
                        choice(b.action, ['DISMISS', 'ACTION']) === 'DISMISS'
                            ? 'DISMISSED'
                            : 'ACTIONED';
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
        );
    }
    route('GET', '/admin/users', 'admin', async ({ d, q }) => ({
        __page: page(
            (
                await d.all(
                    'SELECT id,email,display_name,role,status,created_at FROM users ORDER BY created_at DESC,id DESC'
                )
            ).filter(
                (x) =>
                    (!q.get('q') ||
                        x.email.includes(q.get('q')) ||
                        x.display_name.includes(q.get('q'))) &&
                    (!q.get('status') || x.status === q.get('status'))
            ),
            q
        ),
    }));
    route('PATCH', '/admin/users/:uid/status', 'admin', async ({ d, u, b, p, requestId }) => {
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
        await audit(d, u, s, 'USER', x.id, r, requestId);
        return { ok: true };
    });
    route('GET', '/admin/stats', 'admin', async ({ d }) => ({
        posts: await d.all('SELECT status,COUNT(*) AS count FROM posts GROUP BY status'),
        claims: await d.all('SELECT status,COUNT(*) AS count FROM claims GROUP BY status'),
        daily: await d.all(
            'SELECT substr(created_at,1,10) AS day,COUNT(*) AS count FROM posts GROUP BY substr(created_at,1,10) ORDER BY day DESC LIMIT 30'
        ),
        users: Number((await d.get('SELECT COUNT(*) AS count FROM users')).count),
    }));
    route('GET', '/admin/audit', 'admin', async ({ d, q }) => ({
        __page: page(await d.all('SELECT * FROM audit_logs ORDER BY created_at DESC,id DESC'), q),
    }));
}
