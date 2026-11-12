import { now } from '../../database/connection.mjs';
import { session, cookie, text, fail, rate, passwordOK } from '../../middlewares/security.mjs';
import { requireMfa } from './mfa.routes.mjs';
import { conflict } from '../common/access.mjs';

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
    const row = await d.get(
        'SELECT u.* FROM users u JOIN google_identities g ON g.user_id=u.id WHERE g.subject=?',
        p.sub
    );
    if (!row)
        fail(
            403,
            'GOOGLE_SIGNUP_DISABLED',
            'Tạo tài khoản bằng email và mã xác thực tại trang đăng ký.'
        );
    if (row.status !== 'ACTIVE') fail(403, 'LOCKED', 'Tài khoản bị khóa.');
    await requireMfa(d, row, b.mfaCode);
    const s = await session(d, row);
    res.setHeader('Set-Cookie', cookie(s.token));
    return s.data;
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
