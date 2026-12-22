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
    invalidateAuthCache,
} from '../../middlewares/security.mjs';
import { requireMfa } from './mfa.routes.mjs';
import { notice } from '../notifications/notification.service.mjs';
import { sendRegisterOtpService, verifyRegisterOtpService } from './auth-otp.service.mjs';
import { registerUserService } from './auth-register.service.mjs';
import {
    checkAuthStatusService,
    submitAppealService,
    throwAccountLocked,
} from './appeal.service.mjs';

export const health = async () => ({ status: 'ok' });
export const submitAppeal = (ctx) => submitAppealService(ctx);
export const checkAuthStatus = (ctx) => checkAuthStatusService(ctx);
export const sendRegisterOtp = (ctx) => sendRegisterOtpService(ctx);
export const verifyRegisterOtp = (ctx) => verifyRegisterOtpService(ctx);
export const registerUser = (ctx) => registerUserService(ctx);

export async function login({ d, b, ip, res }) {
    const identifier = text(
        b.identifier ?? b.email,
        1,
        254,
        'Email hoặc tên đăng nhập'
    ).toLowerCase();
    const pw = text(b.password, 1, 128, 'Mật khẩu');
    rate('login:' + ip + ':' + identifier, 5, 900000);
    let u = await d.get('SELECT * FROM users WHERE email=? OR username=?', identifier, identifier);
    if (!u) {
        u = await d.get(
            'SELECT u.* FROM users u JOIN user_usernames un ON un.user_id=u.id WHERE un.username=?',
            identifier
        );
    }
    if (!u || !passwordOK(pw, u.password_hash))
        fail(401, 'AUTH_FAILED', 'Tài khoản hoặc mật khẩu không đúng.');
    if (u.status !== 'ACTIVE') await throwAccountLocked(d, u);
    await requireMfa(d, u, b.mfaCode);
    const existed = await d.get('SELECT id FROM sessions WHERE user_id=? LIMIT 1', u.id);
    const remember = b.remember !== undefined ? b.remember === true : b.rememberMe === true;
    const ttlSeconds = 604800;
    const s = await session(d, u, id(), ttlSeconds * 1000);
    await d.run(
        'INSERT INTO security_events(id,user_id,action,created_at) VALUES(?,?,?,?)',
        id(),
        u.id,
        'LOGIN',
        now()
    );
    if (existed) await notice(d, u.id, 'login:' + s.sid, 'NEW_LOGIN', {});
    const fam = await d.get('SELECT family_id FROM sessions WHERE id=?', s.sid);
    await d.run(
        'INSERT INTO session_preferences(family_id,remember) VALUES(?,?) ON CONFLICT(family_id) DO UPDATE SET remember=excluded.remember',
        fam.family_id,
        +remember
    );
    res.setHeader('Set-Cookie', cookie(s.token, remember ? ttlSeconds : false));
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
        invalidateAuthCache({ familyId: s.family_id });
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
    if (!u) fail(401, 'SESSION_EXPIRED', 'Phiên đăng nhập không hợp lệ.');
    if (u.status !== 'ACTIVE') await throwAccountLocked(d, u);
    const pref = await d.get(
        'SELECT remember FROM session_preferences WHERE family_id=?',
        s.family_id
    );
    const remember = pref ? !!pref.remember : true;
    const n = await session(d, u, s.family_id);
    await d.run('UPDATE sessions SET revoked_at=?,replaced_by=? WHERE id=?', now(), n.sid, s.id);
    invalidateAuthCache({ sid: s.id });
    res.setHeader('Set-Cookie', cookie(n.token, remember));
    return n.data;
}

export async function logout({ d, u, req, res }) {
    const s = await d.get(
        'SELECT family_id FROM sessions WHERE token_hash=?',
        hash(refreshCookie(req))
    );
    const family = s?.family_id || u?.family_id;
    if (family) {
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE family_id=? AND revoked_at IS NULL',
            now(),
            family
        );
        invalidateAuthCache({ familyId: family, sid: u?.sid });
    } else if (u?.sid) {
        invalidateAuthCache({ sid: u.sid });
    }
    res.setHeader('Set-Cookie', cookie(''));
    return null;
}
