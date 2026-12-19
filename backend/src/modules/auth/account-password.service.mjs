import { randomBytes } from 'node:crypto';
import { isEmailConfigured } from '../../integrations/email/send-email.mjs';
import { now } from '../../database/connection.mjs';
import {
    hash,
    passwordHash,
    text,
    rate,
    fail,
    invalidateAuthCache,
} from '../../middlewares/security.mjs';
import { requireRow } from '../common/access.mjs';
import {
    EMAIL_RE,
    createAndSendEmailOtp,
    verifyEmailOtpRecord,
} from './account-otp.service.mjs';

export async function requestRecoveryPasswordOtpService({ d, u, b, ip }) {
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
        if (u.email && u.email.toLowerCase() === email) targetUser = u;
        else if (
            await d.get(
                'SELECT id FROM user_recovery_emails WHERE user_id=? AND email=?',
                u.id,
                email
            )
        ) {
            targetUser = u;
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

export async function verifyRecoveryPasswordOtpService({ d, u, b, ip }) {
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
    const expiry = new Date(Date.now() + 10 * 60000).toISOString();
    await d.run(
        "UPDATE account_tokens SET used_at=? WHERE user_id=? AND purpose='RECOVERY_RESET' AND used_at IS NULL",
        now(),
        otpRow.user_id
    );
    await d.run(
        'INSERT INTO account_tokens(token_hash,user_id,purpose,expires_at) VALUES(?,?,?,?)',
        hash(resetToken),
        otpRow.user_id,
        'RECOVERY_RESET',
        expiry
    );
    return { ok: true, resetToken };
}

export async function resetPasswordByRecoveryOtpService({ d, u, b, ip }) {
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
