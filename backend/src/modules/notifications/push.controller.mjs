import { id } from '../../database/connection.mjs';
import { fail } from '../../middlewares/security.mjs';
import { conflict, settings } from '../common/access.mjs';

export async function subscribePush({ d, u, b }) {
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
    const prev = await d.get('SELECT user_id FROM push_subscriptions WHERE endpoint=?', s.endpoint);
    if (prev && prev.user_id !== u.id) conflict('Đăng ký đang thuộc tài khoản khác.');
    await settings(d, u.id);
    await d.run('UPDATE account_settings SET push_enabled=1 WHERE user_id=?', u.id);
    await d.run(
        'INSERT INTO push_subscriptions(id,user_id,endpoint,subscription) VALUES(?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET subscription=excluded.subscription',
        id(),
        u.id,
        s.endpoint,
        JSON.stringify(s)
    );
    return { ok: true };
}

export async function unsubscribePush({ d, u, b }) {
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
}
