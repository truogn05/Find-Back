import { id, now } from '../../database/connection.mjs';
import {
    fail,
    text,
    passwordHash,
    session,
    cookie,
    rate,
    verifyRegistrationToken,
} from '../../middlewares/security.mjs';
import { checkTurnstile } from './google.routes.mjs';
import { conflict } from '../common/errors.mjs';
import { settings } from '../common/access.mjs';
import { EMAIL_RE, consumeRegisterOtp } from './auth-otp.service.mjs';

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

async function validateRegistrationProfile(d, b) {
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
    const g = String(b.gender || '').trim().toUpperCase();
    if (!GENDERS.includes(g)) fail(422, 'INVALID_FIELD', 'Giới tính không hợp lệ.');
    let phone = null;
    const cleanedPhone = String(b.phone || '').replace(/[\s.-]+/g, '').trim();
    if (cleanedPhone) {
        if (!PHONE_RE.test(cleanedPhone)) {
            fail(422, 'INVALID_FIELD', 'Số điện thoại cần 9–15 chữ số.');
        }
        if (await d.get('SELECT id FROM users WHERE phone=?', cleanedPhone)) {
            conflict('Số điện thoại đã được sử dụng.');
        }
        phone = cleanedPhone;
    }
    return { password, displayName, username, birthDate, provinceId, ward, addressDetail, address, gender: g || null, phone };
}

export async function registerUserService({ d, b, ip, res }) {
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

    const prof = await validateRegistrationProfile(d, b);
    const stamp = now();
    const uid = id();
    await d.run(
        'INSERT INTO users(id,email,username,password_hash,display_name,gender,phone,birth_date,province_id,ward,address_detail,address,role,status,created_at,updated_at,profile_completed) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
        uid,
        email,
        prof.username,
        passwordHash(prof.password),
        prof.displayName,
        prof.gender,
        prof.phone,
        prof.birthDate,
        prof.provinceId,
        prof.ward,
        prof.addressDetail,
        prof.address,
        'USER',
        'ACTIVE',
        stamp,
        stamp,
        1
    );
    await d.run('INSERT INTO user_usernames(user_id,username) VALUES(?,?)', uid, prof.username);
    await settings(d, uid);
    await d.run('UPDATE account_settings SET verified_at=? WHERE user_id=?', stamp, uid);

    const createdUser = await d.get('SELECT * FROM users WHERE id=?', uid);
    const s = await session(d, createdUser);
    res.setHeader('Set-Cookie', cookie(s.token, true));
    return { ...s.data, needsProfileSetup: false };
}
