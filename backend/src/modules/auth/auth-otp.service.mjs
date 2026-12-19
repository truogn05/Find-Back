import { randomInt } from 'node:crypto';
import { id, now } from '../../database/connection.mjs';
import { fail, text, hash, rate, signRegistrationToken } from '../../middlewares/security.mjs';
import { checkTurnstile } from './google.routes.mjs';
import { conflict } from '../common/errors.mjs';
import {
    isEmailConfigured,
    sendDirectEmail,
    sendToEmail,
    buildOtpEmailHtml,
} from '../../integrations/email/send-email.mjs';

export const EMAIL_RE = /^\S+@[^\s@]+\.[^\s@]+$/;

export async function consumeRegisterOtp(d, email, otpCode) {
    const otpRow = await d.get(
        "SELECT * FROM otp_codes WHERE target=? AND channel='EMAIL' AND purpose='REGISTER' AND used_at IS NULL AND expires_at>? ORDER BY created_at DESC LIMIT 1",
        email,
        now()
    );
    if (!otpRow)
        fail(400, 'OTP_INVALID', 'Mã OTP không hợp lệ hoặc đã hết hạn. Vui lòng gửi mã mới.');
    if (Number(otpRow.attempts) >= Number(otpRow.max_attempts))
        fail(429, 'OTP_LOCKED', 'Bạn đã nhập sai OTP quá nhiều lần. Vui lòng gửi lại mã mới.');

    if (hash(otpCode) !== otpRow.code_hash) {
        await d.run('UPDATE otp_codes SET attempts=attempts+1 WHERE id=?', otpRow.id);
        return {
            __error: {
                status: 400,
                code: 'OTP_INVALID',
                message: 'Mã OTP chưa chính xác. Vui lòng kiểm tra lại email.',
            },
        };
    }

    await d.run('UPDATE otp_codes SET used_at=? WHERE id=?', now(), otpRow.id);
    return null;
}

export async function sendRegisterOtpService({ d, b, ip, sendRegistrationEmail }) {
    rate('reg-otp-ip:' + ip, 15, 900000);
    const email = text(b.email, 5, 254, 'Email').toLowerCase();
    if (!EMAIL_RE.test(email)) fail(422, 'INVALID_FIELD', 'Email không hợp lệ.');
    rate('reg-otp-email:' + email, 5, 900000);

    if (await d.get('SELECT id FROM users WHERE email=?', email))
        conflict('Email đã được sử dụng.');

    const latest = await d.get(
        "SELECT created_at FROM otp_codes WHERE target=? AND channel='EMAIL' AND purpose='REGISTER' ORDER BY created_at DESC LIMIT 1",
        email
    );
    if (latest && Date.now() - Date.parse(latest.created_at) < 55000) {
        const wait = Math.max(
            1,
            Math.ceil((55000 - (Date.now() - Date.parse(latest.created_at))) / 1000)
        );
        fail(429, 'OTP_COOLDOWN', `Vui lòng chờ ${wait} giây trước khi gửi lại mã OTP.`);
    }

    const hasEmailProvider = isEmailConfigured();
    const isTestMock = Boolean(
        sendRegistrationEmail && sendRegistrationEmail !== sendToEmail && email.endsWith('.test')
    );
    if (!hasEmailProvider && !isTestMock && process.env.NODE_ENV !== 'test') {
        fail(503, 'EMAIL_UNAVAILABLE', 'Dịch vụ gửi email chưa khả dụng (chưa cấu hình trong .env).');
    }

    const stamp = now();
    await d.run(
        "UPDATE otp_codes SET used_at=? WHERE target=? AND channel='EMAIL' AND purpose='REGISTER' AND used_at IS NULL",
        stamp,
        email
    );
    const otp = String(randomInt(100000, 1000000));
    const expiresAt = new Date(Date.now() + 10 * 60000).toISOString();
    const otpId = id();
    await d.run(
        'INSERT INTO otp_codes(id,target,channel,purpose,user_id,code_hash,attempts,max_attempts,expires_at,used_at,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        otpId,
        email,
        'EMAIL',
        'REGISTER',
        null,
        hash(otp),
        0,
        5,
        expiresAt,
        null,
        stamp
    );

    const subject = '[FindBack] Mã xác nhận đăng ký tài khoản';
    const body = `Mã OTP xác nhận đăng ký tài khoản FindBack của bạn là: ${otp}\n\nMã có hiệu lực trong 10 phút. Không chia sẻ mã này cho bất kỳ ai.`;
    let delivery = 'DEV_FALLBACK';
    if (isTestMock) {
        const testResult = await sendRegistrationEmail(email, { id: otpId, subject, body });
        if (testResult !== 'SENT') {
            fail(503, 'EMAIL_UNAVAILABLE', 'Không gửi được email xác thực. Vui lòng thử lại sau.');
        }
        delivery = 'TEST_SENT';
    } else if (hasEmailProvider && !email.endsWith('.test')) {
        delivery = 'QUEUED';
        void sendDirectEmail({
            to: email,
            subject,
            text: body,
            html: buildOtpEmailHtml({
                title: 'Mã xác nhận đăng ký tài khoản',
                intro: 'Cảm ơn bạn đã đăng ký tham gia cộng đồng FindBack. Hãy nhập mã OTP bên dưới để hoàn tất xác thực email.',
                code: otp,
                targetEmail: email,
                expiryMinutes: 10,
            }),
            idempotencyKey: 'reg-otp-' + otpId,
        }).catch((err) => {
            console.warn('[auth] background register OTP email failed:', err?.message || err);
        });
    }

    return {
        ok: true,
        expiresInSeconds: 600,
        cooldownSeconds: 60,
        delivery,
        ...(process.env.NODE_ENV !== 'production' && delivery === 'DEV_FALLBACK'
            ? { devCode: otp }
            : {}),
    };
}

export async function verifyRegisterOtpService({ d, b, ip }) {
    rate('register-verify:' + ip, 30, 3600000);
    await checkTurnstile(b);
    const email = text(b.email, 5, 254, 'Email').toLowerCase();
    if (!EMAIL_RE.test(email)) fail(422, 'INVALID_FIELD', 'Email không hợp lệ.');

    const otpCode = text(b.otpCode, 6, 6, 'Mã xác nhận OTP');
    if (!/^\d{6}$/.test(otpCode)) fail(422, 'OTP_INVALID', 'Mã OTP phải gồm đúng 6 chữ số.');
    if (await d.get('SELECT id FROM users WHERE email=?', email))
        conflict('Email đã được sử dụng.');

    const otpErr = await consumeRegisterOtp(d, email, otpCode);
    if (otpErr) return otpErr;

    return {
        ok: true,
        email,
        registrationToken: signRegistrationToken(email),
        expiresInSeconds: 1200,
    };
}
