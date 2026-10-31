import { randomBytes } from 'node:crypto';
import { id, now } from '../../db.mjs';
import { hash, passwordHash, passwordOK, text, rate, fail, uuid } from '../../security.mjs';
import { settings, requireRow, conflict } from '../common/helpers.mjs';
export async function enqueue(d, uid, key, subject, body) {
    await d.run(
        'INSERT INTO email_jobs(id,user_id,event_key,subject,body,next_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,event_key) DO NOTHING',
        id(),
        uid,
        key,
        subject,
        body,
        now()
    );
}
async function tokenFor(d, u, purpose) {
    const token = randomBytes(32).toString('hex'),
        digest = hash(token),
        expiry = new Date(Date.now() + 30 * 60000).toISOString();
    await d.run(
        'UPDATE account_tokens SET used_at=? WHERE user_id=? AND purpose=? AND used_at IS NULL',
        now(),
        u.id,
        purpose
    );
    await d.run(
        'INSERT INTO account_tokens(token_hash,user_id,purpose,expires_at) VALUES(?,?,?,?)',
        digest,
        u.id,
        purpose,
        expiry
    );
    const url =
        (process.env.FRONTEND_ORIGIN || 'http://localhost:3000') +
        (purpose === 'VERIFY' ? '/verify-email' : '/reset-password') +
        '#' +
        token;
    await enqueue(
        d,
        u.id,
        purpose + ':' + digest,
        purpose === 'VERIFY' ? 'Xác thực địa chỉ email' : 'Đặt lại mật khẩu',
        `Mở liên kết trong vòng 30 phút: ${url}\nNếu bạn không yêu cầu, hãy bỏ qua thư này.`
    );
}
async function consume(d, b, purpose) {
    const t = text(b.token, 64, 64, 'Mã xác thực');
    const row = requireRow(
        await d.get(
            'SELECT * FROM account_tokens WHERE token_hash=? AND purpose=? AND used_at IS NULL AND expires_at>?',
            hash(t),
            purpose,
            now()
        )
    );
    await d.run('UPDATE account_tokens SET used_at=? WHERE token_hash=?', now(), row.token_hash);
    return row;
}
export function registerAccounts(route) {
    route('GET', '/account/settings', 'user', async ({ d, u }) => ({
        ...(await settings(d, u.id)),
        weeklyDigest: !!(
            await d.get('SELECT enabled FROM digest_preferences WHERE user_id=?', u.id)
        )?.enabled,
        emailConfigured: !!(process.env.RESEND_API_KEY || process.env.GMAIL_APP_PASSWORD),
        pushPublicKey: process.env.VAPID_PUBLIC_KEY || null,
    }));
    route('PATCH', '/account/settings', 'user', async ({ d, u, b }) => {
        await settings(d, u.id);
        for (const k of ['email_enabled', 'message_email', 'push_enabled'])
            if (typeof b[k] === 'boolean')
                await d.run(`UPDATE account_settings SET ${k}=? WHERE user_id=?`, +b[k], u.id);
        if (typeof b.weeklyDigest === 'boolean')
            await d.run(
                'INSERT INTO digest_preferences VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled',
                u.id,
                +b.weeklyDigest
            );
        return settings(d, u.id);
    });
    route('POST', '/account/verify/request', 'user', async ({ d, u }) => {
        rate('verify:' + u.id, 3, 3600000);
        if ((await settings(d, u.id)).verified_at) conflict('Email đã được xác thực.');
        await tokenFor(d, u, 'VERIFY');
        return { ok: true };
    });
    route('POST', '/account/verify', 'public', async ({ d, b, ip }) => {
        rate('verify-token:' + ip, 20, 3600000);
        const t = await consume(d, b, 'VERIFY');
        await settings(d, t.user_id);
        await d.run('UPDATE account_settings SET verified_at=? WHERE user_id=?', now(), t.user_id);
        return { ok: true };
    });
    route('POST', '/account/password/request', 'public', async ({ d, b, ip }) => {
        rate('reset:' + ip, 10, 3600000);
        const email = text(b.email, 5, 254, 'Email').toLowerCase();
        const u = await d.get("SELECT * FROM users WHERE email=? AND status='ACTIVE'", email);
        if (u) {
            rate('reset-email:' + email, 3, 3600000);
            await tokenFor(d, u, 'RESET');
        }
        return { ok: true };
    });
    route('POST', '/account/password/reset', 'public', async ({ d, b, ip }) => {
        rate('reset-token:' + ip, 20, 3600000);
        const pw = text(b.password, 8, 128, 'Mật khẩu');
        const t = await consume(d, b, 'RESET');
        await d.run(
            'UPDATE users SET password_hash=?,updated_at=? WHERE id=?',
            passwordHash(pw),
            now(),
            t.user_id
        );
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',
            now(),
            t.user_id
        );
        return { ok: true };
    });
    route('POST', '/account/password/change', 'user', async ({ d, u, b }) => {
        rate('password:' + u.id, 5, 3600000);
        if (!passwordOK(text(b.oldPassword, 1, 128, 'Mật khẩu'), u.password_hash))
            fail(403, 'WRONG_PASSWORD', 'Mật khẩu hiện tại không đúng.');
        await d.run(
            'UPDATE users SET password_hash=?,updated_at=? WHERE id=?',
            passwordHash(text(b.password, 8, 128, 'Mật khẩu mới')),
            now(),
            u.id
        );
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE user_id=? AND id<>? AND revoked_at IS NULL',
            now(),
            u.id,
            u.sid
        );
        return { ok: true };
    });
    route('GET', '/account/sessions', 'user', async ({ d, u }) =>
        (
            await d.all(
                'SELECT id,expires_at,revoked_at FROM sessions WHERE user_id=? AND revoked_at IS NULL AND expires_at>?',
                u.id,
                now()
            )
        ).map((x) => ({ ...x, current: x.id === u.sid }))
    );
    route('DELETE', '/account/sessions/:sid', 'user', async ({ d, u, p }) => {
        const s = requireRow(
            await d.get('SELECT * FROM sessions WHERE user_id=? AND id=?', u.id, uuid(p.sid))
        );
        if (s.id === u.sid) conflict('Hãy đăng xuất phiên hiện tại.');
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE family_id=? AND user_id=?',
            now(),
            s.family_id,
            u.id
        );
        return { ok: true };
    });
    route('GET', '/account/export', 'user', async ({ d, u }) => ({
        account: { email: u.email, displayName: u.display_name },
        posts: await d.all('SELECT * FROM posts WHERE author_id=?', u.id),
        claims: await d.all('SELECT * FROM claims WHERE claimant_id=? OR finder_id=?', u.id, u.id),
        messages: await d.all(
            'SELECT id,body,created_at FROM chat_messages WHERE sender_id=?',
            u.id
        ),
    }));
    route('POST', '/account/delete-request', 'user', async ({ d, u, b }) => {
        if (!passwordOK(text(b.password, 1, 128, 'Mật khẩu'), u.password_hash))
            fail(403, 'WRONG_PASSWORD', 'Mật khẩu không đúng.');
        await d.run(
            'INSERT INTO deletion_requests(user_id,status,reason,created_at) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET status=excluded.status,reason=excluded.reason,created_at=excluded.created_at',
            u.id,
            'PENDING',
            text(b.reason || '', 0, 500, 'Lý do'),
            now()
        );
        return { ok: true };
    });
    route('GET', '/admin/deletion-requests', 'admin', async ({ d }) =>
        d.all(
            'SELECT r.*,u.email FROM deletion_requests r JOIN users u ON u.id=r.user_id ORDER BY r.created_at DESC LIMIT 100'
        )
    );
    route('GET', '/admin/email-jobs', 'admin', async ({ d }) =>
        d.all(
            'SELECT id,user_id,event_key,status,attempts,next_at,last_error FROM email_jobs ORDER BY next_at DESC LIMIT 100'
        )
    );
}
