import { id, now } from '../../database/connection.mjs';
import { uuid } from '../../middlewares/security.mjs';
import { need } from '../common/errors.mjs';
import { page } from '../common/pagination.mjs';

export async function listNotifications({ d, u, q }) {
    const r = page(
        (
            await d.all(
                'SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC,id DESC',
                u.id
            )
        )
            .filter((x) => q.get('unread') !== 'true' || !x.read_at)
            .map((x) => ({ ...x, payload: JSON.parse(x.payload) })),
        q
    );
    return { __page: r };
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
