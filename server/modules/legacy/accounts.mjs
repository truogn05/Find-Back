import { id, now } from '../../db.mjs';
import {
    fail,
    text,
    passwordHash,
    passwordOK,
    publicUser,
    session,
    refreshCookie,
    cookie,
    hash,
    rate,
} from '../../security.mjs';

import { requireMfa } from '../accounts/mfa.mjs';
import { checkTurnstile } from '../accounts/google.mjs';
import { conflict, notice } from './services.mjs';
export function register(route) {
    route('GET', '/health', 'public', async () => ({ status: 'ok' }));
    route('POST', '/auth/register', 'public', async ({ d, b, ip }) => {
        rate('register:' + ip, 5, 3600000);
        await checkTurnstile(b);
        const email = text(b.email, 5, 254, 'Email').toLowerCase();
        if (!/^\S+@[^\s@]+\.[^\s@]+$/.test(email))
            fail(422, 'INVALID_FIELD', 'Email không hợp lệ.');
        const password = text(b.password, 8, 128, 'Mật khẩu'),
            name = text(b.displayName, 2, 80, 'Tên hiển thị');
        if (await d.get('SELECT id FROM users WHERE email=?', email))
            conflict('Email đã được sử dụng.');
        const uid = id();
        await d.run(
            'INSERT INTO users VALUES(?,?,?,?,?,?,?,?)',
            uid,
            email,
            passwordHash(password),
            name,
            'USER',
            'ACTIVE',
            now(),
            now()
        );
        return publicUser(await d.get('SELECT * FROM users WHERE id=?', uid));
    });
    route('POST', '/auth/login', 'public', async ({ d, b, req, ip, res }) => {
        const email = text(b.email, 1, 254, 'Email').toLowerCase(),
            pw = text(b.password, 1, 128, 'Mật khẩu');
        rate('login:' + ip + ':' + email, 5, 900000);
        const u = await d.get('SELECT * FROM users WHERE email=?', email);
        if (!u || !passwordOK(pw, u.password_hash) || u.status !== 'ACTIVE')
            fail(401, 'AUTH_FAILED', 'Email hoặc mật khẩu không đúng.');
        await requireMfa(d, u, b.mfaCode);
        const existed = await d.get('SELECT id FROM sessions WHERE user_id=? LIMIT 1', u.id);
        const s = await session(d, u);
        await d.run('INSERT INTO security_events VALUES(?,?,?,?)', id(), u.id, 'LOGIN', now());
        if (existed) await notice(d, u.id, 'login:' + s.sid, 'NEW_LOGIN', {});
        res.setHeader('Set-Cookie', cookie(s.token));
        return s.data;
    });
    route('POST', '/auth/refresh', 'public', async ({ d, req, res }) => {
        const s = await d.get(
            'SELECT * FROM sessions WHERE token_hash=?',
            hash(refreshCookie(req))
        );
        if (!s || s.expires_at <= now())
            fail(401, 'SESSION_EXPIRED', 'Phiên đăng nhập đã hết hạn.');
        if (s.revoked_at) {
            await d.run(
                'UPDATE sessions SET revoked_at=? WHERE family_id=? AND revoked_at IS NULL',
                now(),
                s.family_id
            );
            res.setHeader('Set-Cookie', cookie(''));
            return {
                __error: {
                    status: 401,
                    code: 'SESSION_REUSED',
                    message: 'Phiên đã được sử dụng lại. Đăng nhập lại.',
                },
            };
        }
        const u = await d.get('SELECT * FROM users WHERE id=?', s.user_id);
        if (u.status !== 'ACTIVE') fail(401, 'SESSION_EXPIRED', 'Phiên đăng nhập không hợp lệ.');
        const n = await session(d, u, s.family_id);
        await d.run(
            'UPDATE sessions SET revoked_at=?,replaced_by=? WHERE id=?',
            now(),
            n.sid,
            s.id
        );
        res.setHeader('Set-Cookie', cookie(n.token));
        return n.data;
    });
    route('POST', '/auth/logout', 'public', async ({ d, u, req, res }) => {
        const s = await d.get(
            'SELECT family_id FROM sessions WHERE token_hash=?',
            hash(refreshCookie(req))
        );
        const family = s?.family_id || u?.family_id;
        if (family)
            await d.run(
                'UPDATE sessions SET revoked_at=? WHERE family_id=? AND revoked_at IS NULL',
                now(),
                family
            );
        res.setHeader('Set-Cookie', cookie(''));
        return null;
    });
    route('GET', '/me', 'user', async ({ u }) => publicUser(u));
    route('PATCH', '/me', 'user', async ({ d, u, b }) => {
        const n = text(b.displayName, 2, 80, 'Tên');
        await d.run('UPDATE users SET display_name=?,updated_at=? WHERE id=?', n, now(), u.id);
        return publicUser({ ...u, display_name: n });
    });
}
