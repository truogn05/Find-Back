import { randomInt, timingSafeEqual } from 'node:crypto';
import { id, now } from '../../database/connection.mjs';
import {
    fail,
    text,
    passwordHash,
    publicUser,
    rate,
    uuid,
    registrationDigest,
} from '../../middlewares/security.mjs';
import { checkTurnstile } from './google.routes.mjs';
import { settings } from '../common/access.mjs';

const CODE_TTL = 10 * 60_000;
const RESEND_DELAY = 60_000;
const MAX_ATTEMPTS = 5;
const MAX_SENDS = 5;
const after = (ms) => new Date(Date.now() + ms).toISOString();
const invalid = (code, message, status = 422) => ({ __error: { status, code, message } });

async function deliver(send, email, code) {
    try {
        const result = await send(email, {
            id: id(),
            subject: 'FindBack — Mã xác thực đăng ký',
            body: `Mã xác thực đăng ký FindBack của bạn: ${code}\nMã có hiệu lực trong 10 phút. Không chia sẻ mã này với người khác. Nếu bạn không yêu cầu đăng ký, hãy bỏ qua thư này.`,
        });
        if (result !== 'SENT') throw Error('Mail unavailable');
    } catch {
        fail(
            503,
            'EMAIL_UNAVAILABLE',
            'Không gửi được email xác thực. Vui lòng thử lại sau hoặc liên hệ quản trị viên.'
        );
    }
}
function passwordPair(b) {
    // Match the existing password handling, including its whitespace normalization.
    const password = text(b.password, 8, 128, 'Mật khẩu');
    if (b.password !== b.confirmPassword)
        fail(422, 'PASSWORD_MISMATCH', 'Mật khẩu xác nhận không khớp.');
    return password;
}
async function available(d, email, username) {
    if (await d.get('SELECT id FROM users WHERE email=?', email))
        fail(409, 'EMAIL_IN_USE', 'Email đã được sử dụng.');
    if (await d.get('SELECT user_id FROM user_usernames WHERE username=?', username))
        fail(409, 'USERNAME_IN_USE', 'Tên người dùng đã được sử dụng.');
}
async function issue(d, send, data, sends = 1) {
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const expiresAt = after(CODE_TTL),
        nextSendAt = after(RESEND_DELAY);
    // The pending row is transactional: delivery failure rolls back the issuance.
    await d.run('DELETE FROM pending_registrations WHERE email=?', data.email);
    await d.run(
        'INSERT INTO pending_registrations(id,email,username,display_name,password_hash,code_digest,expires_at,next_send_at,attempts,send_count,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        data.id,
        data.email,
        data.username,
        data.display_name,
        data.password_hash,
        registrationDigest(data.id, code),
        expiresAt,
        nextSendAt,
        0,
        sends,
        now()
    );
    await deliver(send, data.email, code);
    return { registrationId: data.id, email: data.email, expiresAt, resendAfter: 60 };
}
export async function registerUser({ d, b, ip, sendRegistrationEmail }) {
    rate('register:' + ip, 10, 3600000);
    await checkTurnstile(b);
    const email = text(b.email, 5, 254, 'Email').toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
        fail(422, 'INVALID_FIELD', 'Email không hợp lệ.');
    const username = text(b.username, 3, 30, 'Tên người dùng').toLowerCase();
    if (!/^[a-z0-9_]{3,30}$/.test(username))
        fail(
            422,
            'INVALID_USERNAME',
            'Tên người dùng chỉ gồm chữ cái không dấu, số và dấu gạch dưới.'
        );
    const password = passwordPair(b);
    const displayName = text(b.displayName, 2, 80, 'Họ và tên');
    await available(d, email, username);
    const existing = await d.get('SELECT * FROM pending_registrations WHERE email=?', email);
    if (existing && existing.next_send_at > now())
        fail(429, 'RESEND_TOO_SOON', 'Vui lòng đợi 60 giây trước khi yêu cầu mã mới.');
    if (existing && existing.expires_at > now() && existing.send_count >= MAX_SENDS)
        fail(429, 'SEND_LIMIT', 'Đã đạt giới hạn gửi mã. Vui lòng thử lại khi mã hết hạn.');
    rate('register-email:' + email, 5, 3600000);
    await d.run('DELETE FROM pending_registrations WHERE expires_at<=?', now());
    return issue(
        d,
        sendRegistrationEmail,
        {
            id: id(),
            email,
            username,
            display_name: displayName,
            password_hash: passwordHash(password),
        },
        existing && existing.expires_at > now() ? Number(existing.send_count) + 1 : 1
    );
}
export async function resendRegistration({ d, b, ip, sendRegistrationEmail }) {
    rate('signup-resend:' + ip, 15, 3600000);
    const row = await d.get(
        'SELECT * FROM pending_registrations WHERE id=?',
        uuid(b.registrationId)
    );
    if (!row || row.expires_at <= now())
        fail(410, 'REGISTRATION_EXPIRED', 'Yêu cầu đã hết hạn. Vui lòng đăng ký lại.');
    if (row.next_send_at > now())
        fail(429, 'RESEND_TOO_SOON', 'Vui lòng đợi 60 giây trước khi yêu cầu mã mới.');
    if (row.send_count >= MAX_SENDS)
        fail(429, 'SEND_LIMIT', 'Đã đạt giới hạn gửi mã. Vui lòng đăng ký lại sau.');
    rate('register-email:' + row.email, 5, 3600000);
    await available(d, row.email, row.username);
    // Rotate the challenge ID on resend, invalidating the old code and request.
    return issue(d, sendRegistrationEmail, { ...row, id: id() }, Number(row.send_count) + 1);
}
export async function verifyRegistration({ d, b, ip }) {
    rate('signup-verify:' + ip, 50, 3600000);
    const challenge = uuid(b.registrationId),
        code = b.code;
    if (typeof code !== 'string' || !/^\d{6}$/.test(code))
        fail(422, 'INVALID_CODE', 'Nhập đúng 6 chữ số.');
    const row = await d.get('SELECT * FROM pending_registrations WHERE id=?', challenge);
    if (!row || row.expires_at <= now())
        fail(410, 'REGISTRATION_EXPIRED', 'Yêu cầu đã hết hạn. Vui lòng đăng ký lại.');
    if (row.attempts >= MAX_ATTEMPTS)
        fail(429, 'CODE_LOCKED', 'Đã nhập sai quá nhiều lần. Hãy yêu cầu mã mới.');
    if (
        !timingSafeEqual(
            Buffer.from(row.code_digest, 'hex'),
            Buffer.from(registrationDigest(challenge, code), 'hex')
        )
    ) {
        await d.run('UPDATE pending_registrations SET attempts=attempts+1 WHERE id=?', challenge);
        // Return instead of throwing so the failed attempt is committed.
        return invalid(
            'INCORRECT_CODE',
            row.attempts + 1 >= MAX_ATTEMPTS
                ? 'Đã nhập sai 5 lần. Hãy yêu cầu mã mới.'
                : 'Mã xác thực không đúng.'
        );
    }
    await available(d, row.email, row.username);
    const uid = id(),
        timestamp = now();
    await d.run(
        'INSERT INTO users(id,email,password_hash,display_name,role,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
        uid,
        row.email,
        row.password_hash,
        row.display_name,
        'USER',
        'ACTIVE',
        timestamp,
        timestamp
    );
    await d.run('INSERT INTO user_usernames VALUES(?,?)', uid, row.username);
    await settings(d, uid);
    await d.run('UPDATE account_settings SET verified_at=? WHERE user_id=?', timestamp, uid);
    await d.run('DELETE FROM pending_registrations WHERE id=?', challenge);
    return {
        ...publicUser(await d.get('SELECT * FROM users WHERE id=?', uid)),
        username: row.username,
    };
}
