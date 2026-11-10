import { id, now } from '../../database/connection.mjs';
import { uuid } from '../../middlewares/security.mjs';
import { need } from '../common/errors.mjs';
import { page } from '../common/pagination.mjs';

export async function listNotifications({ d, u, q }) {
    const conds = ['user_id=?'];
    const params = [u.id];
    if (q.get('unread') === 'true') conds.push('read_at IS NULL');
    const baseWhere = ' WHERE ' + conds.join(' AND ');
    const total = Number(
        (await d.get('SELECT COUNT(*) AS n FROM notifications' + baseWhere, ...params)).n
    );
    const limit = Math.min(50, Math.max(1, Math.floor(Number(q.get('limit')) || 12)));
    const pageConds = [...conds];
    const pageParams = [...params];
    const cursorId = q.get('cursor');
    if (cursorId) {
        const cur = await d.get(
            'SELECT id,created_at FROM notifications WHERE id=? AND user_id=?',
            cursorId,
            u.id
        );
        if (cur) {
            pageConds.push('(created_at<? OR (created_at=? AND id<?))');
            pageParams.push(cur.created_at, cur.created_at, cur.id);
        }
    }
    const pageWhere = ' WHERE ' + pageConds.join(' AND ');
    const rows = await d.all(
        'SELECT * FROM notifications' + pageWhere + ' ORDER BY created_at DESC,id DESC LIMIT ?',
        ...pageParams,
        limit + 1
    );
    const hasMore = rows.length > limit;
    const slice = hasMore ? rows.slice(0, limit) : rows;
    return {
        __page: {
            data: slice.map((x) => ({ ...x, payload: JSON.parse(x.payload) })),
            meta: {
                nextCursor: hasMore ? slice.at(-1)?.id || null : null,
                total,
            },
        },
    };
}

export async function readNotification({ d, u, p }) {
    need(await d.get('SELECT id FROM notifications WHERE id=? AND user_id=?', uuid(p.nid), u.id));
    await d.run('UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE id=?', now(), p.nid);
    return { ok: true };
}

export async function readAllNotifications({ d, u }) {
    await d.run(
        'UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE user_id=?',
        now(),
        u.id
    );
    return { ok: true };
}
