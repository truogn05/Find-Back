import { randomBytes, scryptSync, timingSafeEqual, createHash, createHmac } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { local, id, now } from '../database/connection.mjs';
export class HttpError extends Error {
    constructor(status, code, message, extra = null) {
        super(message);
        Object.assign(this, { status, code, ...(extra ? { extra } : {}) });
    }
}
export const fail = (s, c, m, extra = null) => {
    throw new HttpError(s, c, m, extra);
};
export const hash = (v) => createHash('sha256').update(v).digest('hex');
export function passwordHash(p) {
    const s = randomBytes(16).toString('hex');
    return s + ':' + scryptSync(p, s, 64).toString('hex');
}
export function passwordOK(p, h) {
    try {
        const [s, v] = h.split(':');
        return timingSafeEqual(Buffer.from(v, 'hex'), scryptSync(p, s, 64));
    } catch {
        return false;
    }
}
const prod = process.env.NODE_ENV === 'production';
let secret = process.env.JWT_SECRET;
if (prod && (!secret || secret.length < 32)) throw Error('JWT_SECRET >= 32 required');
if (!secret) {
    const path = resolve(local, 'secret');
    try {
        secret = readFileSync(path, 'utf8');
    } catch {
        secret = randomBytes(48).toString('hex');
        mkdirSync(local, { recursive: true });
        writeFileSync(path, secret, { mode: 0o600 });
    }
}
export function registrationDigest(challenge, code) {
    return createHmac('sha256', secret)
        .update('signup:' + challenge + ':' + code)
        .digest('hex');
}
export function signRegistrationToken(email, ttlMs = 1200000) {
    const payload = enc({
        purpose: 'REGISTER_COMPLETE',
        email: String(email || '').toLowerCase(),
        exp: Date.now() + ttlMs,
        jti: randomBytes(12).toString('hex'),
    });
    return payload + '.' + sign(payload);
}
export function verifyRegistrationToken(token) {
    try {
        const parts = String(token || '').split('.');
        if (parts.length !== 2) return null;
        const [payload, sig] = parts;
        const expected = sign(payload);
        if (sig.length !== expected.length || !timingSafeEqual(Buffer.from(expected), Buffer.from(sig))) {
            return null;
        }
        const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
        if (
            parsed?.purpose !== 'REGISTER_COMPLETE' ||
            typeof parsed.email !== 'string' ||
            Number(parsed.exp) <= Date.now()
        ) {
            return null;
        }
        return parsed;
    } catch {
        return null;
    }
}
const enc = (v) => Buffer.from(JSON.stringify(v)).toString('base64url');
const sign = (v) => createHmac('sha256', secret).update(v).digest('base64url');
export function jwt(u, sid) {
    const data =
        enc({ alg: 'HS256', typ: 'JWT' }) +
        '.' +
        enc({ sub: u.id, sid, exp: Math.floor(Date.now() / 1000) + 900 });
    return data + '.' + sign(data);
}
export function decode(t) {
    try {
        const [a, b, c, ...extra] = t.split('.');
        if (extra.length || !timingSafeEqual(Buffer.from(sign(a + '.' + b)), Buffer.from(c)))
            return null;
        const p = JSON.parse(Buffer.from(b, 'base64url'));
        return p.exp > Date.now() / 1000 ? p : null;
    } catch {
        return null;
    }
}
export const publicUser = (u) => ({
    id: u.id,
    email: u.email,
    displayName: u.display_name,
    username: u.username || null,
    phone: u.phone || null,
    gender: u.gender || null,
    birthDate: u.birth_date || '',
    showBirthDate: Number(u.show_birth_date) !== 0,
    nationality: u.nationality || '',
    hometown: u.hometown || '',
    provinceId: u.province_id || '',
    ward: u.ward || '',
    addressDetail: u.address_detail || '',
    address: u.address || null,
    avatarDataUrl: u.avatar_key || '',
    bio: u.bio || '',
    createdAt: u.created_at || null,
    profileCompleted: !!u.profile_completed,
    hasPassword: Number(u.has_password) !== 0,
    locale: u.locale === 'en' ? 'en' : 'vi',
    theme: u.theme === 'dark' ? 'dark' : 'light',
    recoveryEmail: u.recovery_email || null,
    recoveryEmailVerified: !!u.recovery_email_verified_at,
    role: u.role,
    status: u.status,
});
export const cookie = (t, remember = true) => {
    const sec = prod ? '; Secure' : '';
    if (!t) return `fb_refresh=; Path=/api/v1/auth; HttpOnly; SameSite=Lax${sec}; Max-Age=0`;
    if (remember === false)
        return `fb_refresh=${t}; Path=/api/v1/auth; HttpOnly; SameSite=Lax${sec}`;
    const maxAge = typeof remember === 'number' ? remember : 604800;
    return `fb_refresh=${t}; Path=/api/v1/auth; HttpOnly; SameSite=Lax${sec}; Max-Age=${maxAge}`;
};
export const refreshCookie = (req) =>
    (req.headers.cookie || '')
        .split(';')
        .map((x) => x.trim())
        .find((x) => x.startsWith('fb_refresh='))
        ?.slice(11) || '';
export async function session(d, u, family = id(), ttlMs = 604800000) {
    const token = randomBytes(32).toString('hex'),
        sid = id();
    await d.run(
        'INSERT INTO sessions(id,user_id,family_id,token_hash,expires_at) VALUES(?,?,?,?,?)',
        sid,
        u.id,
        family,
        hash(token),
        new Date(Date.now() + ttlMs).toISOString()
    );
    return { sid, token, data: { user: publicUser(u), accessToken: jwt(u, sid) } };
}
const AUTH_CACHE_TTL_MS = 20000;
const AUTH_CACHE_MAX = 2000;
const authCache = new Map();

export function invalidateAuthCache({ sid, userId, familyId } = {}) {
    if (sid) {
        authCache.delete(sid);
    }
    if (userId || familyId) {
        for (const [k, v] of authCache.entries()) {
            if ((userId && v.userId === userId) || (familyId && v.familyId === familyId)) {
                authCache.delete(k);
            }
        }
    } else if (!sid) {
        authCache.clear();
    }
}

export function signAppealToken(userId, ttlMs = 3600000) {
    const p = enc({ purpose: 'ACCOUNT_APPEAL', sub: String(userId), exp: Date.now() + ttlMs, jti: randomBytes(10).toString('hex') });
    return p + '.' + sign(p);
}
export function verifyAppealToken(token) {
    try {
        const [p, sig, ...extra] = String(token || '').split('.');
        const exp = sign(p);
        if (extra.length || !sig || sig.length !== exp.length || !timingSafeEqual(Buffer.from(exp), Buffer.from(sig))) return null;
        const data = JSON.parse(Buffer.from(p, 'base64url').toString('utf8'));
        return data?.purpose === 'ACCOUNT_APPEAL' && data.sub && Number(data.exp) > Date.now() ? data : null;
    } catch { return null; }
}
export async function checkLockedBearer(d, req) {
    const p = decode((req.headers.authorization || '').replace(/^Bearer /, ''));
    if (!p?.sub) return null;
    const row = await d.get('SELECT * FROM users WHERE id=?', p.sub);
    return row && row.status === 'LOCKED' ? row : null;
}
export async function authenticate(d, req) {
    const p = decode((req.headers.authorization || '').replace(/^Bearer /, ''));
    if (!p) return null;
    const cached = authCache.get(p.sid);
    if (cached && cached.expiresAt > Date.now() && cached.userId === p.sub) {
        return cached.user;
    }
    const row = await d.get(
        "SELECT u.*,s.id AS sid,s.family_id FROM users u JOIN sessions s ON s.user_id=u.id WHERE u.id=? AND s.id=? AND s.revoked_at IS NULL AND s.expires_at>? AND u.status='ACTIVE'",
        p.sub,
        p.sid,
        now()
    );
    if (!row) {
        authCache.delete(p.sid);
        return null;
    }
    if (authCache.size >= AUTH_CACHE_MAX) {
        const oldestKey = authCache.keys().next().value;
        if (oldestKey !== undefined) authCache.delete(oldestKey);
    }
    authCache.set(p.sid, {
        user: row,
        userId: row.id,
        familyId: row.family_id,
        expiresAt: Date.now() + AUTH_CACHE_TTL_MS,
    });
    return row;
}
export function text(v, min, max, name) {
    if (typeof v !== 'string' || v.trim().length < min || v.trim().length > max)
        fail(422, 'INVALID_FIELD', `${name}: cần ${min}–${max} ký tự.`);
    return v.trim();
}
export function uuid(v) {
    if (
        typeof v !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)
    )
        fail(422, 'INVALID_ID', 'Mã định danh không hợp lệ.');
    return v;
}
export function choice(v, values) {
    if (!values.includes(v)) fail(422, 'INVALID_FIELD', 'Giá trị lựa chọn không hợp lệ.');
    return v;
}
const limits = new Map();
export function rate(key, count, ms) {
    let a = limits.get(key);
    const t = Date.now();
    if (!a || a.end < t) {
        a = { end: t + ms, n: 0 };
        limits.set(key, a);
    }
    if (++a.n > count) fail(429, 'RATE_LIMIT', 'Bạn thao tác quá nhiều. Vui lòng thử lại sau.');
    if (limits.size > 10000) for (const [k, v] of limits) if (v.end < t) limits.delete(k);
}
