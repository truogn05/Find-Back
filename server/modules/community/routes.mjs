import { id, now } from '../../db.mjs';
import { fail, text, uuid, rate } from '../../security.mjs';
import { requireRow, conflict, settings } from '../common/helpers.mjs';
import { coordinates, approximate } from '../geo/service.mjs';
import { vector, MODEL } from '../../ai.mjs';
export function registerCommunity(route) {
    route('GET', '/watches', 'user', async ({ d, u }) =>
        (await d.all('SELECT * FROM watches WHERE user_id=? ORDER BY created_at DESC', u.id)).map(
            (x) => ({ ...x, embedding: undefined, hasEmbedding: !!x.embedding })
        )
    );
    route('POST', '/watches', 'user', async ({ d, u, b }) => {
        rate('watch:' + u.id, 20, 3600000);
        if (
            Number((await d.get('SELECT COUNT(*) AS n FROM watches WHERE user_id=?', u.id)).n) >= 20
        )
            conflict('Tối đa 20 theo dõi.');
        const keyword = text(b.keyword || '', 0, 120, 'Từ khóa');
        let loc = null;
        if (b.lat != null || b.lng != null) loc = approximate(b.lat, b.lng);
        const radius = Number(b.radius || 1000),
            days = Number(b.days || 30);
        if (
            !Number.isInteger(radius) ||
            radius < 100 ||
            radius > 50000 ||
            !Number.isInteger(days) ||
            days < 1 ||
            days > 90
        )
            fail(422, 'INVALID_WATCH', 'Bán kính hoặc thời hạn không hợp lệ.');
        const v = vector(b);
        if (!keyword && !b.categoryId && !loc && !v)
            fail(422, 'INVALID_WATCH', 'Cần ít nhất một tiêu chí.');
        if (b.categoryId)
            requireRow(await d.get('SELECT id FROM categories WHERE id=?', uuid(b.categoryId)));
        const wid = id();
        await d.run(
            'INSERT INTO watches VALUES(?,?,?,?,?,?,?,?,?,?,?)',
            wid,
            u.id,
            keyword,
            b.categoryId || null,
            loc?.lat ?? null,
            loc?.lng ?? null,
            radius,
            new Date(Date.now() + days * 86400000).toISOString(),
            v ? JSON.stringify(v) : null,
            v ? MODEL : null,
            now()
        );
        return { id: wid };
    });
    route('DELETE', '/watches/:wid', 'user', async ({ d, u, p }) => {
        await d.run('DELETE FROM watches WHERE id=? AND user_id=?', uuid(p.wid), u.id);
        return { ok: true };
    });
    route('POST', '/push/subscribe', 'user', async ({ d, u, b }) => {
        const s = b.subscription;
        if (
            !s ||
            typeof s.endpoint !== 'string' ||
            s.endpoint.length > 2048 ||
            typeof s.keys?.p256dh !== 'string' ||
            typeof s.keys?.auth !== 'string'
        )
            fail(422, 'INVALID_SUBSCRIPTION', 'Đăng ký thông báo không hợp lệ.');
        let url;
        try {
            url = new URL(s.endpoint);
        } catch {
            fail(422, 'INVALID_SUBSCRIPTION', 'Địa chỉ không hợp lệ.');
        }
        const host = url.hostname;
        if (
            url.protocol !== 'https:' ||
            url.port ||
            url.username ||
            url.password ||
            !(
                [
                    'fcm.googleapis.com',
                    'updates.push.services.mozilla.com',
                    'web.push.apple.com',
                ].includes(host) ||
                host.endsWith('.notify.windows.com') ||
                host.endsWith('.push.apple.com')
            )
        )
            fail(422, 'INVALID_SUBSCRIPTION', 'Máy chủ thông báo không được hỗ trợ.');
        if (s.keys.p256dh.length > 200 || s.keys.auth.length > 100)
            fail(422, 'INVALID_SUBSCRIPTION', 'Khóa không hợp lệ.');
        const prev = await d.get(
            'SELECT user_id FROM push_subscriptions WHERE endpoint=?',
            s.endpoint
        );
        if (prev && prev.user_id !== u.id) conflict('Đăng ký đang thuộc tài khoản khác.');
        await settings(d, u.id);
        await d.run('UPDATE account_settings SET push_enabled=1 WHERE user_id=?', u.id);
        await d.run(
            'INSERT INTO push_subscriptions VALUES(?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET subscription=excluded.subscription',
            id(),
            u.id,
            s.endpoint,
            JSON.stringify(s)
        );
        return { ok: true };
    });
    route('POST', '/push/unsubscribe', 'user', async ({ d, u, b }) => {
        const s = await d.get(
            'SELECT id FROM push_subscriptions WHERE endpoint=? AND user_id=?',
            b.endpoint || '',
            u.id
        );
        if (s) {
            await d.run('DELETE FROM push_deliveries WHERE subscription_id=?', s.id);
            await d.run('DELETE FROM push_subscriptions WHERE id=?', s.id);
        }
        return { ok: true };
    });
    route('GET', '/centers', 'public', async ({ d }) =>
        d.all('SELECT * FROM centers ORDER BY name LIMIT 100')
    );
    route('POST', '/centers', 'admin', async ({ d, b }) => {
        const cid = id();
        await d.run(
            'INSERT INTO centers VALUES(?,?,?,?)',
            cid,
            text(b.name, 3, 100, 'Tên điểm'),
            text(b.address, 5, 200, 'Địa chỉ'),
            now()
        );
        return { id: cid };
    });
    route('POST', '/centers/:cid/members', 'admin', async ({ d, p, b }) => {
        requireRow(await d.get('SELECT id FROM centers WHERE id=?', uuid(p.cid)));
        const u = requireRow(
            await d.get(
                'SELECT id FROM users WHERE email=?',
                text(b.email, 5, 254, 'Email').toLowerCase()
            )
        );
        await d.run('INSERT INTO center_members VALUES(?,?) ON CONFLICT DO NOTHING', p.cid, u.id);
        return { ok: true };
    });
    async function staff(d, u, cid) {
        requireRow(await d.get('SELECT id FROM centers WHERE id=?', uuid(cid)));
        if (u.role !== 'ADMIN')
            requireRow(
                await d.get(
                    'SELECT user_id FROM center_members WHERE center_id=? AND user_id=?',
                    cid,
                    u.id
                )
            );
    }
    route('GET', '/centers/:cid/items', 'user', async ({ d, u, p }) => {
        await staff(d, u, p.cid);
        return d.all(
            'SELECT i.*,p.title,p.status AS post_status FROM center_items i JOIN posts p ON p.id=i.post_id WHERE i.center_id=? ORDER BY i.created_at DESC LIMIT 200',
            p.cid
        );
    });
    route('POST', '/centers/:cid/items', 'user', async ({ d, u, p, b }) => {
        await staff(d, u, p.cid);
        const post = requireRow(
            await d.get(
                "SELECT * FROM posts WHERE id=? AND type='FOUND' AND status='OPEN'",
                uuid(b.postId)
            )
        );
        if (post.author_id !== u.id && u.role !== 'ADMIN')
            conflict('Chỉ tiếp nhận tin do mình đăng hoặc quản trị viên ghi nhận.');
        const iid = id();
        await d.run(
            'INSERT INTO center_items(id,center_id,post_id,shelf,status,received_by,created_at) VALUES(?,?,?,?,?,?,?)',
            iid,
            p.cid,
            post.id,
            text(b.shelf, 1, 80, 'Vị trí kho'),
            'STORED',
            u.id,
            now()
        );
        return { id: iid };
    });
    route('POST', '/centers/:cid/items/:iid/release', 'user', async ({ d, u, p }) => {
        await staff(d, u, p.cid);
        const i = requireRow(
            await d.get('SELECT * FROM center_items WHERE id=? AND center_id=?', uuid(p.iid), p.cid)
        );
        if (
            i.status !== 'STORED' ||
            !(await d.get(
                "SELECT id FROM claims WHERE found_post_id=? AND status='COMPLETED'",
                i.post_id
            ))
        )
            conflict('Cần hoàn tất nghiệp vụ bàn giao hai phía.');
        await d.run(
            "UPDATE center_items SET status='RELEASED',released_by=?,released_at=? WHERE id=?",
            u.id,
            now(),
            i.id
        );
        return { ok: true };
    });
    route('GET', '/admin/insights', 'admin', async ({ d }) => ({
        categories: await d.all(
            'SELECT c.name,COUNT(p.id) AS count FROM categories c LEFT JOIN posts p ON p.category_id=c.id GROUP BY c.name'
        ),
        returned: await d.all(
            "SELECT substr(updated_at,1,10) AS day,COUNT(*) AS count FROM claims WHERE status='COMPLETED' GROUP BY substr(updated_at,1,10) ORDER BY day DESC LIMIT 30"
        ),
        ai: await d.get(
            'SELECT COUNT(*) AS total,SUM(CASE WHEN embedding IS NOT NULL THEN 1 ELSE 0 END) AS embedded FROM post_images'
        ),
        locations: await d.get('SELECT COUNT(*) AS count FROM post_locations'),
        email: await d.all('SELECT status,COUNT(*) AS count FROM email_jobs GROUP BY status'),
        chats: await d.get('SELECT COUNT(*) AS count FROM conversations'),
    }));
}
