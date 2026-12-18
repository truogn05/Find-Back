import { enqueue } from '../notifications/email-queue.mjs';
import {
    isEmailConfigured,
    sendDirectEmail,
    buildOtpEmailHtml,
} from '../../integrations/email/send-email.mjs';
import { randomBytes, randomInt } from 'node:crypto';
import { id, now } from '../../database/connection.mjs';
import {
    hash,
    passwordHash,
    passwordOK,
    cookie,
    text,
    rate,
    fail,
    uuid,
    invalidateAuthCache,
} from '../../middlewares/security.mjs';
import { settings, requireRow, conflict } from '../common/access.mjs';

const EMAIL_RE = /^\S+@[^\s@]+\.[^\s@]+$/;
const OTP_RE = /^\d{6}$/;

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

async function listUserRecoveryEmails(d, userId) {
    return d.all(
        'SELECT id,email,verified_at FROM user_recovery_emails WHERE user_id=? ORDER BY created_at ASC',
        userId
    );
}

function formatSettings(row, userRow, weeklyDigest, recoveryEmails = []) {
    return {
        ...row,
        weeklyDigest: !!weeklyDigest,
        twoFactorEmail: Number(row.two_factor_email) !== 0,
        showPersonalInfo: Number(row.show_personal_info) !== 0,
        allowMessages: Number(row.allow_messages) !== 0,
        locale: userRow?.locale === 'en' ? 'en' : 'vi',
        theme: userRow?.theme === 'dark' ? 'dark' : 'light',
        recoveryEmail: recoveryEmails[0]?.email || userRow?.recovery_email || null,
        recoveryEmailVerified:
            recoveryEmails.length > 0 || !!userRow?.recovery_email_verified_at,
        recoveryEmails,
        hasPassword: Number(userRow?.has_password) !== 0,
        emailConfigured: isEmailConfigured(),
        pushPublicKey: process.env.VAPID_PUBLIC_KEY || null,
    };
}

export const getSettings = async ({ d, u }) => {
    const [row, digest, recoveryEmails] = await Promise.all([
        settings(d, u.id),
        d.get('SELECT enabled FROM digest_preferences WHERE user_id=?', u.id),
        listUserRecoveryEmails(d, u.id),
    ]);
    return formatSettings(row, u, digest?.enabled, recoveryEmails);
};

export async function updateSettings({ d, u, b }) {
    await settings(d, u.id);
    const boolMap = [
        ['email_enabled', 'email_enabled'],
        ['message_email', 'message_email'],
        ['push_enabled', 'push_enabled'],
        ['twoFactorEmail', 'two_factor_email'],
        ['showPersonalInfo', 'show_personal_info'],
        ['allowMessages', 'allow_messages'],
    ];
    for (const [bodyKey, colName] of boolMap) {
        if (typeof b[bodyKey] === 'boolean') {
            await d.run(
                `UPDATE account_settings SET ${colName}=? WHERE user_id=?`,
                +b[bodyKey],
                u.id
            );
        }
    }
    if (typeof b.weeklyDigest === 'boolean') {
        await d.run(
            'INSERT INTO digest_preferences(user_id,enabled) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled',
            u.id,
            +b.weeklyDigest
        );
    }
    if (b.locale !== undefined) {
        const loc = String(b.locale).trim().toLowerCase();
        if (!['vi', 'en'].includes(loc)) fail(422, 'INVALID_FIELD', 'Ngôn ngữ không hợp lệ.');
        await d.run('UPDATE users SET locale=?,updated_at=? WHERE id=?', loc, now(), u.id);
    }
    if (b.theme !== undefined) {
        const th = String(b.theme).trim().toLowerCase();
        if (!['light', 'dark'].includes(th)) fail(422, 'INVALID_FIELD', 'Giao diện không hợp lệ.');
        await d.run('UPDATE users SET theme=?,updated_at=? WHERE id=?', th, now(), u.id);
    }
    const [row, userRow, digest, recoveryEmails] = await Promise.all([
        settings(d, u.id),
        d.get('SELECT * FROM users WHERE id=?', u.id),
        d.get('SELECT enabled FROM digest_preferences WHERE user_id=?', u.id),
        listUserRecoveryEmails(d, u.id),
    ]);
    return formatSettings(row, userRow, digest?.enabled, recoveryEmails);
}

async function createAndSendEmailOtp(d, { target, purpose, userId, subject, bodyIntro }) {
    const hasEmailProvider = isEmailConfigured();
    if (!hasEmailProvider && process.env.NODE_ENV !== 'test') {
        fail(503, 'EMAIL_UNAVAILABLE', 'Dịch vụ gửi email chưa khả dụng (chưa cấu hình trong .env).');
    }
    const code = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 10 * 60000).toISOString();
    await d.run(
        'UPDATE otp_codes SET used_at=? WHERE user_id=? AND purpose=? AND used_at IS NULL',
        now(),
        userId,
        purpose
    );
    await d.run(
        'INSERT INTO otp_codes(id,target,channel,purpose,user_id,code_hash,attempts,max_attempts,expires_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)',
        id(),
        target,
        'EMAIL',
        purpose,
        userId,
        hash(code),
        0,
        5,
        expiresAt,
        now()
    );
    if (!hasEmailProvider || String(target || '').toLowerCase().endsWith('.test')) {
        return { code, status: 'DEV_FALLBACK' };
    }
    void sendDirectEmail({
        to: target,
        subject,
        text: `${bodyIntro}\n\nMã OTP của bạn là: ${code}\nMã có hiệu lực trong 10 phút.`,
        html: buildOtpEmailHtml({
            title: subject.replace(/^FindBack\s*[—-]\s*/i, ''),
            intro: bodyIntro,
            code,
            targetEmail: target,
            expiryMinutes: 10,
        }),
    }).catch((err) => {
        console.warn(`[otp:${purpose}] background email failed:`, err?.message || err);
    });
    return { code, status: 'QUEUED' };
}

async function verifyEmailOtpRecord(d, { target, purpose, userId, otp }) {
    const cleanOtp = String(otp || '').trim();
    if (!OTP_RE.test(cleanOtp)) fail(422, 'INVALID_OTP', 'Mã OTP cần đúng 6 chữ số.');
    const row = userId
        ? await d.get(
              'SELECT * FROM otp_codes WHERE target=? AND purpose=? AND user_id=? AND used_at IS NULL ORDER BY created_at DESC LIMIT 1',
              target,
              purpose,
              userId
          )
        : await d.get(
              'SELECT * FROM otp_codes WHERE target=? AND purpose=? AND used_at IS NULL ORDER BY created_at DESC LIMIT 1',
              target,
              purpose
          );
    if (!row || row.expires_at <= now()) {
        fail(400, 'OTP_EXPIRED', 'Mã OTP không tồn tại hoặc đã hết hạn.');
    }
    if (Number(row.attempts) >= Number(row.max_attempts || 5)) {
        fail(429, 'OTP_LOCKED', 'Bạn đã nhập sai OTP quá nhiều lần. Vui lòng gửi lại mã mới.');
    }
    if (row.code_hash !== hash(cleanOtp)) {
        await d.run('UPDATE otp_codes SET attempts=attempts+1 WHERE id=?', row.id);
        fail(400, 'INVALID_OTP', 'Mã OTP không chính xác.');
    }
    await d.run('UPDATE otp_codes SET used_at=? WHERE id=?', now(), row.id);
    return row;
}

export async function requestRecoveryEmailOtp({ d, u, b }) {
    rate('recovery-otp:' + u.id, 5, 3600000);
    const recoveryEmail = text(b.recoveryEmail, 5, 254, 'Email khôi phục').toLowerCase();
    if (!EMAIL_RE.test(recoveryEmail)) {
        fail(422, 'INVALID_FIELD', 'Email khôi phục không hợp lệ.');
    }
    if (u.email && recoveryEmail === u.email.toLowerCase()) {
        fail(422, 'INVALID_FIELD', 'Email khôi phục phải khác email chính.');
    }
    const existingList = await listUserRecoveryEmails(d, u.id);
    if (existingList.some((r) => r.email === recoveryEmail)) {
        conflict('Email này đã được thêm làm tài khoản khôi phục.');
    }
    if (existingList.length >= 3) {
        fail(422, 'LIMIT_REACHED', 'Tối đa 3 tài khoản khôi phục.');
    }
    const { code, status } = await createAndSendEmailOtp(d, {
        target: recoveryEmail,
        purpose: 'VERIFY_EMAIL',
        userId: u.id,
        subject: 'FindBack — Mã xác nhận email khôi phục',
        bodyIntro: 'Bạn vừa yêu cầu liên kết email này làm tài khoản khôi phục cho FindBack.',
    });
    return {
        ok: true,
        cooldownSeconds: 60,
        delivery: status,
        ...(status === 'DEV_FALLBACK' && process.env.NODE_ENV !== 'production'
            ? { devCode: code }
            : {}),
    };
}

export async function verifyRecoveryEmailOtp({ d, u, b }) {
    const recoveryEmail = text(b.recoveryEmail, 5, 254, 'Email khôi phục').toLowerCase();
    if (!EMAIL_RE.test(recoveryEmail)) {
        fail(422, 'INVALID_FIELD', 'Email khôi phục không hợp lệ.');
    }
    const existingList = await listUserRecoveryEmails(d, u.id);
    if (!existingList.some((r) => r.email === recoveryEmail) && existingList.length >= 3) {
        fail(422, 'LIMIT_REACHED', 'Tối đa 3 tài khoản khôi phục.');
    }
    await verifyEmailOtpRecord(d, {
        target: recoveryEmail,
        purpose: 'VERIFY_EMAIL',
        userId: u.id,
        otp: b.otp,
    });
    const verifiedAt = now();
    await d.run(
        'INSERT INTO user_recovery_emails(id,user_id,email,verified_at,created_at) VALUES(?,?,?,?,?) ON CONFLICT(user_id,email) DO UPDATE SET verified_at=excluded.verified_at',
        id(),
        u.id,
        recoveryEmail,
        verifiedAt,
        verifiedAt
    );
    const recoveryEmails = await listUserRecoveryEmails(d, u.id);
    await d.run(
        'UPDATE users SET recovery_email=?,recovery_email_verified_at=?,updated_at=? WHERE id=?',
        recoveryEmails[0]?.email || recoveryEmail,
        recoveryEmails[0]?.verified_at || verifiedAt,
        verifiedAt,
        u.id
    );
    return {
        ok: true,
        recoveryEmail,
        recoveryEmailVerified: true,
        recoveryEmails,
    };
}

export async function deleteRecoveryEmail({ d, u, p }) {
    const rid = uuid(p.rid);
    const row = requireRow(
        await d.get('SELECT * FROM user_recovery_emails WHERE id=? AND user_id=?', rid, u.id)
    );
    await d.run('DELETE FROM user_recovery_emails WHERE id=? AND user_id=?', row.id, u.id);
    const recoveryEmails = await listUserRecoveryEmails(d, u.id);
    await d.run(
        'UPDATE users SET recovery_email=?,recovery_email_verified_at=?,updated_at=? WHERE id=?',
        recoveryEmails[0]?.email || null,
        recoveryEmails[0]?.verified_at || null,
        now(),
        u.id
    );
    return { ok: true, recoveryEmails };
}

export async function requestRecoveryPasswordOtp({ d, u, b, ip }) {
    rate('recovery-pw-ip:' + ip, 10, 3600000);
    const email = String(b.recoveryEmail || b.email || u?.email || u?.recovery_email || '')
        .trim()
        .toLowerCase();
    if (!EMAIL_RE.test(email)) fail(422, 'INVALID_FIELD', 'Email nhận mã không hợp lệ.');
    if (!isEmailConfigured() && process.env.NODE_ENV !== 'test') {
        fail(503, 'EMAIL_UNAVAILABLE', 'Dịch vụ gửi email chưa khả dụng (chưa cấu hình trong .env).');
    }
    rate('recovery-pw:' + email, 5, 3600000);
    let targetUser = null;
    if (u) {
        if (u.email && u.email.toLowerCase() === email) {
            targetUser = u;
        } else {
            const matchRec = await d.get(
                'SELECT id FROM user_recovery_emails WHERE user_id=? AND email=?',
                u.id,
                email
            );
            if (matchRec) targetUser = u;
        }
    } else {
        targetUser =
            (await d.get("SELECT * FROM users WHERE email=? AND status='ACTIVE'", email)) ||
            (await d.get(
                "SELECT u.* FROM users u JOIN user_recovery_emails r ON r.user_id=u.id WHERE r.email=? AND u.status='ACTIVE'",
                email
            ));
    }
    if (!targetUser) return { ok: true, cooldownSeconds: 60, delivery: 'QUEUED' };
    const { code, status } = await createAndSendEmailOtp(d, {
        target: email,
        purpose: 'RESET_PASSWORD',
        userId: targetUser.id,
        subject: 'FindBack — Mã OTP đặt lại mật khẩu',
        bodyIntro: 'Bạn vừa yêu cầu đặt lại mật khẩu FindBack qua mã xác thực OTP.',
    });
    return {
        ok: true,
        cooldownSeconds: 60,
        delivery: status,
        ...(status === 'DEV_FALLBACK' && process.env.NODE_ENV !== 'production'
            ? { devCode: code }
            : {}),
    };
}

export async function verifyRecoveryPasswordOtp({ d, u, b, ip }) {
    rate('recovery-pw-verify:' + ip, 20, 3600000);
    const email = String(b.recoveryEmail || b.email || u?.email || u?.recovery_email || '')
        .trim()
        .toLowerCase();
    if (!EMAIL_RE.test(email)) fail(422, 'INVALID_FIELD', 'Email nhận mã không hợp lệ.');
    const otpRow = await verifyEmailOtpRecord(d, {
        target: email,
        purpose: 'RESET_PASSWORD',
        userId: u?.id || null,
        otp: b.otp,
    });
    const resetToken = randomBytes(32).toString('hex');
    const digest = hash(resetToken);
    const expiry = new Date(Date.now() + 10 * 60000).toISOString();
    await d.run(
        "UPDATE account_tokens SET used_at=? WHERE user_id=? AND purpose='RECOVERY_RESET' AND used_at IS NULL",
        now(),
        otpRow.user_id
    );
    await d.run(
        'INSERT INTO account_tokens(token_hash,user_id,purpose,expires_at) VALUES(?,?,?,?)',
        digest,
        otpRow.user_id,
        'RECOVERY_RESET',
        expiry
    );
    return { ok: true, resetToken };
}

export async function resetPasswordByRecoveryOtp({ d, u, b, ip }) {
    rate('recovery-pw-verify:' + ip, 20, 3600000);
    if (b.confirmPassword !== undefined && b.confirmPassword !== b.password) {
        fail(422, 'PASSWORD_MISMATCH', 'Mật khẩu xác nhận không khớp.');
    }
    const pw = text(b.password, 8, 128, 'Mật khẩu mới');
    let targetUserId;
    if (b.resetToken) {
        const t = text(b.resetToken, 64, 64, 'Mã phiên đặt lại mật khẩu');
        const row = requireRow(
            await d.get(
                "SELECT * FROM account_tokens WHERE token_hash=? AND purpose='RECOVERY_RESET' AND used_at IS NULL AND expires_at>?",
                hash(t),
                now()
            )
        );
        await d.run('UPDATE account_tokens SET used_at=? WHERE token_hash=?', now(), row.token_hash);
        targetUserId = row.user_id;
    } else {
        const email = String(b.recoveryEmail || b.email || u?.recovery_email || '')
            .trim()
            .toLowerCase();
        if (!EMAIL_RE.test(email)) fail(422, 'INVALID_FIELD', 'Email khôi phục không hợp lệ.');
        const otpRow = await verifyEmailOtpRecord(d, {
            target: email,
            purpose: 'RESET_PASSWORD',
            userId: u?.id || null,
            otp: b.otp,
        });
        targetUserId = otpRow.user_id;
    }
    await d.run(
        'UPDATE users SET password_hash=?,updated_at=?,has_password=1 WHERE id=?',
        passwordHash(pw),
        now(),
        targetUserId
    );
    if (u?.sid && u.id === targetUserId) {
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE user_id=? AND id<>? AND revoked_at IS NULL',
            now(),
            targetUserId,
            u.sid
        );
    } else {
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',
            now(),
            targetUserId
        );
    }
    invalidateAuthCache({ userId: targetUserId });
    return { ok: true };
}

export async function requestVerification({ d, u }) {
    rate('verify:' + u.id, 3, 3600000);
    if (!isEmailConfigured() && process.env.NODE_ENV !== 'test') {
        fail(503, 'EMAIL_UNAVAILABLE', 'Dịch vụ gửi email chưa khả dụng (chưa cấu hình trong .env).');
    }
    if ((await settings(d, u.id)).verified_at) conflict('Email đã được xác thực.');
    await tokenFor(d, u, 'VERIFY');
    return { ok: true };
}

export async function verifyEmail({ d, b, ip }) {
    rate('verify-token:' + ip, 20, 3600000);
    const t = await consume(d, b, 'VERIFY');
    await settings(d, t.user_id);
    await d.run('UPDATE account_settings SET verified_at=? WHERE user_id=?', now(), t.user_id);
    return { ok: true };
}

export async function requestPasswordReset({ d, b, ip }) {
    rate('reset:' + ip, 10, 3600000);
    const email = text(b.email, 5, 254, 'Email').toLowerCase();
    if (!isEmailConfigured() && process.env.NODE_ENV !== 'test') {
        fail(503, 'EMAIL_UNAVAILABLE', 'Dịch vụ gửi email chưa khả dụng (chưa cấu hình trong .env).');
    }
    rate('reset-email:' + email, 3, 3600000);
    const u = await d.get("SELECT * FROM users WHERE email=? AND status='ACTIVE'", email);
    if (u) await tokenFor(d, u, 'RESET');
    return { ok: true };
}

export async function resetPassword({ d, b, ip }) {
    rate('reset-token:' + ip, 20, 3600000);
    if (b.confirmPassword !== undefined && b.confirmPassword !== b.password)
        fail(422, 'PASSWORD_MISMATCH', 'Mật khẩu xác nhận không khớp.');
    const pw = text(b.password, 8, 128, 'Mật khẩu');
    const t = await consume(d, b, 'RESET');
    await d.run(
        'UPDATE users SET password_hash=?,updated_at=?,has_password=1 WHERE id=?',
        passwordHash(pw),
        now(),
        t.user_id
    );
    await d.run(
        'UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',
        now(),
        t.user_id
    );
    invalidateAuthCache({ userId: t.user_id });
    return { ok: true };
}

export async function changePassword({ d, u, b }) {
    rate('password:' + u.id, 5, 3600000);
    if (Number(u.has_password) !== 0) {
        if (!passwordOK(text(b.oldPassword, 1, 128, 'Mật khẩu'), u.password_hash))
            fail(403, 'WRONG_PASSWORD', 'Mật khẩu hiện tại không đúng.');
    }
    await d.run(
        'UPDATE users SET password_hash=?,updated_at=?,has_password=1 WHERE id=?',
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
    invalidateAuthCache({ userId: u.id });
    return { ok: true, hasPassword: true };
}

export const listSessions = async ({ d, u }) =>
    (
        await d.all(
            'SELECT id,expires_at,revoked_at FROM sessions WHERE user_id=? AND revoked_at IS NULL AND expires_at>?',
            u.id,
            now()
        )
    ).map((x) => ({ ...x, current: x.id === u.sid }));

export async function revokeSession({ d, u, p }) {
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
    invalidateAuthCache({ familyId: s.family_id });
    return { ok: true };
}

export const exportAccount = async ({ d, u }) => ({
    account: { email: u.email, displayName: u.display_name },
    posts: await d.all('SELECT * FROM posts WHERE author_id=?', u.id),
    claims: await d.all('SELECT * FROM claims WHERE claimant_id=? OR finder_id=?', u.id, u.id),
    messages: await d.all('SELECT id,body,created_at FROM chat_messages WHERE sender_id=?', u.id),
});

export async function requestDeletion({ d, u, b, res }) {
    if (Number(u.has_password) !== 0) {
        if (!passwordOK(text(b.password, 1, 128, 'Mật khẩu'), u.password_hash)) {
            fail(403, 'WRONG_PASSWORD', 'Mật khẩu không đúng.');
        }
    }
    const ts = now();
    await d.run(
        'INSERT INTO deletion_requests(user_id,status,reason,created_at) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET status=excluded.status,reason=excluded.reason,created_at=excluded.created_at',
        u.id,
        'COMPLETED',
        text(b.reason || 'Người dùng tự xóa tài khoản', 0, 500, 'Lý do'),
        ts
    );
    await d.run(
        "UPDATE users SET email=?,username=NULL,phone=NULL,address=NULL,birth_date=NULL,nationality=NULL,hometown=NULL,province_id=NULL,ward=NULL,address_detail=NULL,avatar_key=NULL,recovery_email=NULL,recovery_email_verified_at=NULL,display_name='Tài khoản đã xóa',status='LOCKED',updated_at=? WHERE id=?",
        `deleted-${u.id}@findback.invalid`,
        ts,
        u.id
    );
    await d.run('DELETE FROM user_recovery_emails WHERE user_id=?', u.id);
    await d.run('DELETE FROM user_usernames WHERE user_id=?', u.id);
    await d.run('DELETE FROM google_identities WHERE user_id=?', u.id);
    await d.run(
        'UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',
        ts,
        u.id
    );
    invalidateAuthCache({ userId: u.id });
    if (res) res.setHeader('Set-Cookie', cookie(''));
    return { ok: true, deleted: true };
}

export const listDeletionRequests = async ({ d }) =>
    d.all(
        'SELECT r.*,u.email FROM deletion_requests r JOIN users u ON u.id=r.user_id ORDER BY r.created_at DESC LIMIT 100'
    );

export const listEmailJobs = async ({ d }) =>
    d.all(
        'SELECT id,user_id,event_key,status,attempts,next_at,last_error FROM email_jobs ORDER BY next_at DESC LIMIT 100'
    );
