import { id, now } from '../../db.mjs';
import { uuid } from '../../security.mjs';

import { need, page } from './services.mjs';
export function register(route) {
    route('GET', '/notifications', 'user', async ({ d, u, q }) => {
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
    });
    route('PATCH', '/notifications/:nid/read', 'user', async ({ d, u, p }) => {
        need(
            await d.get('SELECT id FROM notifications WHERE id=? AND user_id=?', uuid(p.nid), u.id)
        );
        await d.run(
            'UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE id=?',
            now(),
            p.nid
        );
        return { ok: true };
    });
    route('POST', '/notifications/read-all', 'user', async ({ d, u }) => {
        await d.run(
            'UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE user_id=?',
            now(),
            u.id
        );
        return { ok: true };
    });
}
