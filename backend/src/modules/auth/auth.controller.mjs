import { randomInt } from 'node:crypto';
import { id, now } from '../../database/connection.mjs';
import {
    fail,
    text,
    passwordHash,
    passwordOK,
    publicUser,
    session,
    refreshCookie,
    cookie,
    hash,
    rate,
    invalidateAuthCache,
    signRegistrationToken,
    verifyRegistrationToken,
} from '../../middlewares/security.mjs';
import { requireMfa } from './mfa.routes.mjs';
import { checkTurnstile } from './google.routes.mjs';
import { conflict } from '../common/errors.mjs';
import { settings } from '../common/access.mjs';
import { notice } from '../notifications/notification.service.mjs';
import { sendDirectEmail, sendToEmail, buildOtpEmailHtml } from '../../integrations/email/send-email.mjs';

export const health = async () => ({ status: 'ok' });

const EMAIL_RE = /^\S+@[^\s@]+\.[^\s@]+$/;
const BIRTH_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;
const PHONE_RE = /^\+?[0-9]{9,15}$/;
const GENDERS = ['', 'MALE', 'FEMALE', 'OTHER'];

function validateBirthDate(raw) {
    const val = String(raw || '').trim();
    if (!BIRTH_DATE_RE.test(val)) fail(422, 'INVALID_FIELD', 'Vui lòng nhập ngày sinh hợp lệ.');
    const dt = new Date(val + 'T00:00:00Z');
    if (Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== val) {
        fail(422, 'INVALID_FIELD', 'Ngày sinh không hợp lệ.');
    }
    const minAgeCutoff = new Date();
    minAgeCutoff.setUTCFullYear(minAgeCutoff.getUTCFullYear() - 13);
    if (dt > new Date() || dt > minAgeCutoff) {
        fail(422, 'INVALID_FIELD', 'Người dùng cần từ 13 tuổi trở lên.');
    }
    return val;
}

export async function sendRegisterOtp({ d, b, ip, sendRegistrationEmail }) {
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
    try {
        if (
            sendRegistrationEmail &&
            sendRegistrationEmail !== sendToEmail &&
            email.endsWith('.test')
        ) {
            const testResult = await sendRegistrationEmail(email, { id: otpId, subject, body });
            if (testResult !== 'SENT') {
                fail(
                    503,
                    'EMAIL_UNAVAILABLE',
                    'Không gửi được email xác thực. Vui lòng thử lại sau.'
                );
            }
            delivery = 'TEST_SENT';
        } else {
            delivery = await sendDirectEmail({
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
            });
        }
    } catch (err) {
        if (err?.code === 'EMAIL_UNAVAILABLE') throw err;
        if (process.env.NODE_ENV === 'production') {
            fail(
                502,
                'EMAIL_SEND_FAILED',
                'Không thể gửi email xác thực lúc này. Vui lòng thử lại sau.'
            );
        }
        console.warn('[auth] SMTP fallback on dev:', err?.message);
        delivery = 'DEV_FALLBACK';
    }

    return {
        ok: true,
        expiresInSeconds: 600,
        cooldownSeconds: 60,
        delivery,
        ...(process.env.NODE_ENV !== 'production' && delivery !== 'SENT' ? { devCode: otp } : {}),
    };
}

async function consumeRegisterOtp(d, email, otpCode) {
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

export async function verifyRegisterOtp({ d, b, ip }) {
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

export async function registerUser({ d, b, ip, res }) {
    rate('register:' + ip, 30, 3600000);
    const email = text(b.email, 5, 254, 'Email').toLowerCase();
    if (!EMAIL_RE.test(email)) fail(422, 'INVALID_FIELD', 'Email không hợp lệ.');

    if (b.registrationToken) {
        const verified = verifyRegistrationToken(b.registrationToken);
        if (!verified || verified.email !== email) {
            fail(
                400,
                'INVALID_REGISTRATION_TOKEN',
                'Phiên xác thực email đã hết hạn hoặc không hợp lệ. Vui lòng xác thực lại mã OTP.'
            );
        }
    } else {
        await checkTurnstile(b);
        const otpCode = text(b.otpCode, 6, 6, 'Mã xác nhận OTP');
        if (!/^\d{6}$/.test(otpCode)) fail(422, 'OTP_INVALID', 'Mã OTP phải gồm đúng 6 chữ số.');
        if (await d.get('SELECT id FROM users WHERE email=?', email))
            conflict('Email đã được sử dụng.');
        const otpErr = await consumeRegisterOtp(d, email, otpCode);
        if (otpErr) return otpErr;
    }

    if (await d.get('SELECT id FROM users WHERE email=?', email))
        conflict('Email đã được sử dụng.');

    const password = text(b.password, 8, 128, 'Mật khẩu');
    if (b.confirmPassword !== undefined && b.confirmPassword !== password)
        fail(422, 'PASSWORD_MISMATCH', 'Mật khẩu xác nhận không khớp.');

    const displayName = text(b.displayName, 2, 80, 'Tên hiển thị');
    const username = text(String(b.username ?? ''), 3, 30, 'Tên đăng nhập').toLowerCase();
    if (!USERNAME_RE.test(username)) {
        fail(
            422,
            'INVALID_FIELD',
            'Tên đăng nhập 3–30 ký tự, chỉ gồm chữ thường a-z, số 0-9, ".", "_" hoặc "-".'
        );
    }
    if (
        (await d.get('SELECT id FROM users WHERE username=?', username)) ||
        (await d.get('SELECT user_id FROM user_usernames WHERE username=?', username))
    ) {
        conflict('Tên đăng nhập đã được sử dụng.');
    }

    const birthDate = validateBirthDate(b.birthDate);
    const provinceId = text(b.provinceId, 1, 64, 'Tỉnh / Thành phố');
    const areaRow = await d.get('SELECT id,name FROM areas WHERE id=?', provinceId);
    if (!areaRow) fail(422, 'INVALID_FIELD', 'Tỉnh / Thành phố không hợp lệ.');
    const ward = text(b.ward, 1, 120, 'Phường / Xã');
    const rawDetail = String(b.addressDetail || '').trim();
    if (rawDetail.length > 200) fail(422, 'INVALID_FIELD', 'Địa chỉ chi tiết tối đa 200 ký tự.');
    const addressDetail = rawDetail || null;
    const address = [addressDetail, ward, areaRow.name].filter(Boolean).join(', ').slice(0, 200);

    const g = String(b.gender || '')
        .trim()
        .toUpperCase();
    if (!GENDERS.includes(g)) fail(422, 'INVALID_FIELD', 'Giới tính không hợp lệ.');
    const gender = g || null;

    let phone = null;
    const cleanedPhone = String(b.phone || '')
        .replace(/[\s.-]+/g, '')
        .trim();
    if (cleanedPhone) {
        if (!PHONE_RE.test(cleanedPhone)) {
            fail(422, 'INVALID_FIELD', 'Số điện thoại cần 9–15 chữ số.');
        }
        if (await d.get('SELECT id FROM users WHERE phone=?', cleanedPhone)) {
            conflict('Số điện thoại đã được sử dụng.');
        }
        phone = cleanedPhone;
    }

    const stamp = now();
    const uid = id();
    await d.run(
        'INSERT INTO users(id,email,username,password_hash,display_name,gender,phone,birth_date,province_id,ward,address_detail,address,role,status,created_at,updated_at,profile_completed) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        uid,
        email,
        username,
        passwordHash(password),
        displayName,
        gender,
        phone,
        birthDate,
        provinceId,
        ward,
        addressDetail,
        address,
        'USER',
        'ACTIVE',
        stamp,
        stamp,
        1
    );
    await d.run('INSERT INTO user_usernames(user_id,username) VALUES(?,?)', uid, username);
    await settings(d, uid);
    await d.run('UPDATE account_settings SET verified_at=? WHERE user_id=?', stamp, uid);

    const createdUser = await d.get('SELECT * FROM users WHERE id=?', uid);
    const s = await session(d, createdUser);
    res.setHeader('Set-Cookie', cookie(s.token, true));
    return { ...s.data, needsProfileSetup: false };
}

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
        const mapped = await d.get(
            'SELECT u.* FROM users u JOIN user_usernames un ON un.user_id=u.id WHERE un.username=?',
            identifier
        );
        u = mapped;
    }
    if (!u || !passwordOK(pw, u.password_hash) || u.status !== 'ACTIVE')
        fail(401, 'AUTH_FAILED', 'Tài khoản hoặc mật khẩu không đúng.');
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
    if (u.status !== 'ACTIVE') fail(401, 'SESSION_EXPIRED', 'Phiên đăng nhập không hợp lệ.');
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
