import { isEmailConfigured } from '../../integrations/email/send-email.mjs';
import { id, now } from '../../database/connection.mjs';
import { fail, text, rate, uuid } from '../../middlewares/security.mjs';
import { settings, requireRow, conflict } from '../common/access.mjs';
import {
    EMAIL_RE,
    createAndSendEmailOtp,
    verifyEmailOtpRecord,
} from './account-otp.service.mjs';

export function listUserRecoveryEmails(d, userId) {
    return d.all(
        'SELECT id,email,verified_at FROM user_recovery_emails WHERE user_id=? ORDER BY created_at ASC',
        userId
    );
}

export function formatSettings(row, userRow, weeklyDigest, recoveryEmails = []) {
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

export async function getSettingsService({ d, u }) {
    const [row, digest, recoveryEmails] = await Promise.all([
        settings(d, u.id),
        d.get('SELECT enabled FROM digest_preferences WHERE user_id=?', u.id),
        listUserRecoveryEmails(d, u.id),
    ]);
    return formatSettings(row, u, digest?.enabled, recoveryEmails);
}

export async function updateSettingsService({ d, u, b }) {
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

export async function requestRecoveryEmailOtpService({ d, u, b }) {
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

export async function verifyRecoveryEmailOtpService({ d, u, b }) {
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
    return { ok: true, recoveryEmail, recoveryEmailVerified: true, recoveryEmails };
}

export async function deleteRecoveryEmailService({ d, u, p }) {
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
