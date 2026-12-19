import { randomBytes, randomInt } from 'node:crypto';
import { id, now } from '../../database/connection.mjs';
import { enqueue } from '../notifications/email-queue.mjs';
import {
    isEmailConfigured,
    sendDirectEmail,
    buildOtpEmailHtml,
} from '../../integrations/email/send-email.mjs';
import { hash, text, fail } from '../../middlewares/security.mjs';
import { requireRow } from '../common/access.mjs';

export const EMAIL_RE = /^\S+@[^\s@]+\.[^\s@]+$/;
export const OTP_RE = /^\d{6}$/;

export async function issueAccountToken(d, u, purpose) {
    const token = randomBytes(32).toString('hex');
    const digest = hash(token);
    const expiry = new Date(Date.now() + 30 * 60000).toISOString();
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

export async function consumeAccountToken(d, b, purpose) {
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

export async function createAndSendEmailOtp(d, { target, purpose, userId, subject, bodyIntro }) {
    const hasEmailProvider = isEmailConfigured();
    if (!hasEmailProvider && process.env.NODE_ENV !== 'test') {
        fail(
            503,
            'EMAIL_UNAVAILABLE',
            'Dịch vụ gửi email chưa khả dụng (chưa cấu hình trong .env).'
        );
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

export async function verifyEmailOtpRecord(d, { target, purpose, userId, otp }) {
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
