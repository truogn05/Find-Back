import { isEmailConfigured } from '../../integrations/email/send-email.mjs';
import { now } from '../../database/connection.mjs';
import {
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
import { consumeAccountToken, issueAccountToken } from './account-otp.service.mjs';
import {
    deleteRecoveryEmailService,
    getSettingsService,
    requestRecoveryEmailOtpService,
    updateSettingsService,
    verifyRecoveryEmailOtpService,
} from './account-settings.service.mjs';
import {
    requestRecoveryPasswordOtpService,
    resetPasswordByRecoveryOtpService,
    verifyRecoveryPasswordOtpService,
} from './account-password.service.mjs';

export const getSettings = (ctx) => getSettingsService(ctx);
export const updateSettings = (ctx) => updateSettingsService(ctx);
export const requestRecoveryEmailOtp = (ctx) => requestRecoveryEmailOtpService(ctx);
export const verifyRecoveryEmailOtp = (ctx) => verifyRecoveryEmailOtpService(ctx);
export const deleteRecoveryEmail = (ctx) => deleteRecoveryEmailService(ctx);
export const requestRecoveryPasswordOtp = (ctx) => requestRecoveryPasswordOtpService(ctx);
export const verifyRecoveryPasswordOtp = (ctx) => verifyRecoveryPasswordOtpService(ctx);
export const resetPasswordByRecoveryOtp = (ctx) => resetPasswordByRecoveryOtpService(ctx);

export async function requestVerification({ d, u }) {
    rate('verify:' + u.id, 3, 3600000);
    if (!isEmailConfigured() && process.env.NODE_ENV !== 'test') {
        fail(503, 'EMAIL_UNAVAILABLE', 'Dịch vụ gửi email chưa khả dụng (chưa cấu hình trong .env).');
    }
    if ((await settings(d, u.id)).verified_at) conflict('Email đã được xác thực.');
    await issueAccountToken(d, u, 'VERIFY');
    return { ok: true };
}

export async function verifyEmail({ d, b, ip }) {
    rate('verify-token:' + ip, 20, 3600000);
    const t = await consumeAccountToken(d, b, 'VERIFY');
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
    if (u) await issueAccountToken(d, u, 'RESET');
    return { ok: true };
}

export async function resetPassword({ d, b, ip }) {
    rate('reset-token:' + ip, 20, 3600000);
    if (b.confirmPassword !== undefined && b.confirmPassword !== b.password)
        fail(422, 'PASSWORD_MISMATCH', 'Mật khẩu xác nhận không khớp.');
    const pw = text(b.password, 8, 128, 'Mật khẩu');
    const t = await consumeAccountToken(d, b, 'RESET');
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
