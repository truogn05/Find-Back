import { id, now } from '../../database/connection.mjs';
import {
    fail,
    text,
    passwordOK,
    session,
    refreshCookie,
    cookie,
    hash,
    rate,
} from '../../middlewares/security.mjs';
import { requireMfa } from './mfa.routes.mjs';
import { notice } from '../notifications/notification.service.mjs';

export const health = async () => ({ status: 'ok' });

export async function login({ d, b, req, ip, res }) {
    const email = text(b.email, 1, 254, 'Email').toLowerCase(),
        pw = text(b.password, 1, 128, 'Mật khẩu');
    rate('login:' + ip + ':' + email, 5, 900000);
    const u = await d.get('SELECT * FROM users WHERE email=?', email);
    if (!u || !passwordOK(pw, u.password_hash) || u.status !== 'ACTIVE')
        fail(401, 'AUTH_FAILED', 'Email hoặc mật khẩu không đúng.');
    await requireMfa(d, u, b.mfaCode);
    const existed = await d.get('SELECT id FROM sessions WHERE user_id=? LIMIT 1', u.id);
    const s = await session(d, u);
    await d.run(
        'INSERT INTO security_events(id,user_id,action,created_at) VALUES(?,?,?,?)',
        id(),
        u.id,
        'LOGIN',
        now()
    );
    if (existed) await notice(d, u.id, 'login:' + s.sid, 'NEW_LOGIN', {});
    const remember = b.remember === true;
    const family = await d.get('SELECT family_id FROM sessions WHERE id=?', s.sid);
    await d.run(
        'INSERT INTO session_preferences(family_id,remember) VALUES(?,?)',
        family.family_id,
        +remember
    );
    res.setHeader('Set-Cookie', cookie(s.token, remember));
    return s.data;
}

export async function refreshSession({ d, req, res }) {
    const s = await d.get('SELECT * FROM sessions WHERE token_hash=?', hash(refreshCookie(req)));
    if (!s || s.expires_at <= now()) fail(401, 'SESSION_EXPIRED', 'Phiên đăng nhập đã hết hạn.');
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
    await d.run('UPDATE sessions SET revoked_at=?,replaced_by=? WHERE id=?', now(), n.sid, s.id);
    const pref = await d.get(
        'SELECT remember FROM session_preferences WHERE family_id=?',
        s.family_id
    );
    res.setHeader('Set-Cookie', cookie(n.token, pref ? !!pref.remember : true));
    return n.data;
}

export async function logout({ d, u, req, res }) {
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
}
