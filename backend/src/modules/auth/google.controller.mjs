import { randomBytes } from 'node:crypto';
import { id, now } from '../../database/connection.mjs';
import {
    session,
    cookie,
    text,
    fail,
    rate,
    passwordOK,
    passwordHash,
} from '../../middlewares/security.mjs';
import { requireMfa } from './mfa.routes.mjs';
import { throwAccountLocked } from './appeal.service.mjs';
import { settings, conflict } from '../common/access.mjs';

async function identity(b) {
    if (!process.env.GOOGLE_CLIENT_ID)
        fail(503, 'GOOGLE_DISABLED', 'Chưa cấu hình đăng nhập Google.');
    const { OAuth2Client } = await import('google-auth-library');
    let p;
    try {
        const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
        p = (
            await client.verifyIdToken({
                idToken: text(b.credential, 10, 10000, 'Thông tin Google'),
                audience: process.env.GOOGLE_CLIENT_ID,
            })
        ).getPayload();
    } catch {
        fail(401, 'GOOGLE_INVALID', 'Không xác thực được tài khoản Google.');
    }
    if (!p?.sub || !p.email_verified || !p.email)
        fail(401, 'GOOGLE_INVALID', 'Email Google chưa xác thực.');
    return p;
}

export async function checkTurnstile(b) {
    if (!process.env.TURNSTILE_SECRET_KEY) return;
    const t = text(b.turnstileToken, 1, 2048, 'Mã chống tự động');
    const r = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: new URLSearchParams({ secret: process.env.TURNSTILE_SECRET_KEY, response: t }),
        signal: AbortSignal.timeout(7000),
    });
    const result = await r.json();
    if (!result.success) fail(403, 'TURNSTILE', 'Xác minh chống tự động thất bại.');
}

export const googleConfig = async () => ({
    clientId: process.env.GOOGLE_CLIENT_ID || null,
    turnstileSiteKey: process.env.TURNSTILE_SITE_KEY || null,
});

export async function googleLogin({ d, b, ip, res }) {
    rate('google:' + ip, 10, 60000);
    const p = await identity(b);
    let isNewUser = false;
    let row = await d.get(
        'SELECT u.* FROM users u JOIN google_identities g ON g.user_id=u.id WHERE g.subject=?',
        p.sub
    );
    if (!row) {
        const email = p.email.toLowerCase();
        if (await d.get('SELECT id FROM users WHERE email=?', email))
            conflict(
                'Email đã có tài khoản. Hãy đăng nhập bằng mật khẩu rồi liên kết Google trong trang bảo mật.'
            );
        if (!email.endsWith('@gmail.com') && !p.hd)
            fail(
                403,
                'GOOGLE_EMAIL',
                'Chỉ tạo tài khoản mới từ Gmail hoặc Google Workspace đã xác thực.'
            );
        const uid = id();
        await d.run(
            'INSERT INTO users(id,email,password_hash,display_name,role,status,created_at,updated_at,has_password,profile_completed) VALUES(?,?,?,?,?,?,?,?,?,?)',
            uid,
            email,
            passwordHash(randomBytes(32).toString('hex')),
            String(p.name || email).slice(0, 80),
            'USER',
            'ACTIVE',
            now(),
            now(),
            0,
            0
        );
        await d.run(
            'INSERT INTO google_identities(subject,user_id,created_at) VALUES(?,?,?)',
            p.sub,
            uid,
            now()
        );
        await settings(d, uid);
        await d.run('UPDATE account_settings SET verified_at=? WHERE user_id=?', now(), uid);
        row = await d.get('SELECT * FROM users WHERE id=?', uid);
        isNewUser = true;
    }
    if (row.status !== 'ACTIVE') await throwAccountLocked(d, row);
    await requireMfa(d, row, b.mfaCode);
    const s = await session(d, row);
    res.setHeader('Set-Cookie', cookie(s.token));
    return {
        ...s.data,
        isNewUser,
        needsProfileSetup: isNewUser || !row.profile_completed || !row.username,
    };
}

export async function linkGoogle({ d, u, b }) {
    if (!passwordOK(text(b.password, 1, 128, 'Mật khẩu'), u.password_hash))
        fail(403, 'WRONG_PASSWORD', 'Mật khẩu không đúng.');
    await requireMfa(d, u, b.mfaCode);
    const p = await identity(b);
    if (p.email.toLowerCase() !== u.email) conflict('Email Google phải trùng tài khoản.');
    if (
        await d.get(
            'SELECT subject FROM google_identities WHERE subject=? OR user_id=?',
            p.sub,
            u.id
        )
    )
        conflict('Tài khoản đã được liên kết.');
    await d.run(
        'INSERT INTO google_identities(subject,user_id,created_at) VALUES(?,?,?)',
        p.sub,
        u.id,
        now()
    );
    return { ok: true };
}
