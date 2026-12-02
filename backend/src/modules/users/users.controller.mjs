import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PUBLIC_DIR } from '../../../../shared/paths.mjs';
import { now } from '../../database/connection.mjs';
import { fail, text, publicUser } from '../../middlewares/security.mjs';
import { save, load, remove, sanitize } from '../../integrations/storage/images.mjs';
import { conflict, notfound } from '../common/errors.mjs';

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;
const PHONE_RE = /^\+?[0-9]{9,15}$/;
const AVATAR_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const PRESET_AVATARS = JSON.parse(
    readFileSync(resolve(PUBLIC_DIR, 'avatars', 'avatars.json'), 'utf8')
);
const PRESET_AVATAR_URL_RE = /^\/avatars\/avatar-(0[1-9]|[1-3][0-9]|40)\.svg$/;
const CUSTOM_AVATAR_URL_RE = /^\/api\/v1\/avatars\/u\/([\w-]+\.jpg)$/;
const GENDERS = ['', 'MALE', 'FEMALE', 'OTHER'];

async function profileData(d, u) {
    const row = await d.get('SELECT username FROM user_usernames WHERE user_id=?', u.id);
    const resolvedUsername = u.username || row?.username || null;
    return { ...publicUser(u), username: resolvedUsername };
}

export const getProfile = async ({ d, u }) => profileData(d, u);

export const listPresetAvatars = () => ({
    items: PRESET_AVATARS,
});

export async function getUserAvatar({ p }) {
    if (!/^[\w-]+\.jpg$/.test(p.key || '')) notfound();
    try {
        const bytes = await load(p.key);
        return {
            __image: bytes,
            __contentType: 'image/jpeg',
            __cacheControl: 'public, max-age=86400',
        };
    } catch {
        notfound();
    }
}

export async function updateProfile({ d, u, b, newKeys }) {
    const displayName =
        b.displayName === undefined && b.avatarDataUrl !== undefined
            ? u.display_name
            : text(b.displayName, 2, 80, 'Tên hiển thị');

    let username = u.username || null;
    if (b.onboarding || b.username !== undefined) {
        const rawUsername = text(String(b.username ?? ''), 3, 30, 'Tên đăng nhập').toLowerCase();
        if (!USERNAME_RE.test(rawUsername)) {
            fail(
                422,
                'INVALID_FIELD',
                'Tên đăng nhập 3–30 ký tự, chỉ gồm chữ thường a-z, số 0-9, ".", "_" hoặc "-".'
            );
        }
        const existingInUsers = await d.get(
            'SELECT id FROM users WHERE username=? AND id<>?',
            rawUsername,
            u.id
        );
        const existingInMap = await d.get(
            'SELECT user_id FROM user_usernames WHERE username=? AND user_id<>?',
            rawUsername,
            u.id
        );
        if (existingInUsers || existingInMap) conflict('Tên đăng nhập đã được sử dụng.');
        username = rawUsername;
    }

    let gender = u.gender || null;
    if (b.gender !== undefined) {
        const g = String(b.gender || '')
            .trim()
            .toUpperCase();
        if (!GENDERS.includes(g)) fail(422, 'INVALID_FIELD', 'Giới tính không hợp lệ.');
        gender = g || null;
    }

    let phone = u.phone || null;
    if (b.phone !== undefined) {
        const cleaned = String(b.phone || '')
            .replace(/[\s.-]+/g, '')
            .trim();
        if (!cleaned) {
            phone = null;
        } else {
            if (!PHONE_RE.test(cleaned)) {
                fail(422, 'INVALID_FIELD', 'Số điện thoại cần 9–15 chữ số.');
            }
            const existingPhone = await d.get(
                'SELECT id FROM users WHERE phone=? AND id<>?',
                cleaned,
                u.id
            );
            if (existingPhone) conflict('Số điện thoại đã được sử dụng.');
            phone = cleaned;
        }
    }

    let address = u.address || null;
    if (b.address !== undefined) {
        const rawAddr = String(b.address || '').trim();
        if (rawAddr.length > 200) fail(422, 'INVALID_FIELD', 'Địa chỉ tối đa 200 ký tự.');
        address = rawAddr || null;
    }

    let birthDate = u.birth_date || null;
    if (b.birthDate !== undefined) {
        const rawDob = String(b.birthDate || '').trim();
        if (!rawDob) {
            birthDate = null;
        } else {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDob)) {
                fail(422, 'INVALID_FIELD', 'Ngày sinh không hợp lệ.');
            }
            const dt = new Date(rawDob + 'T00:00:00Z');
            if (Number.isNaN(dt.getTime()) || dt.toISOString().slice(0, 10) !== rawDob || dt > new Date()) {
                fail(422, 'INVALID_FIELD', 'Ngày sinh không hợp lệ.');
            }
            birthDate = rawDob;
        }
    }

    let showBirthDate = Number(u.show_birth_date) !== 0 ? 1 : 0;
    if (b.showBirthDate !== undefined) {
        showBirthDate = b.showBirthDate === true || b.showBirthDate === 'true' || b.showBirthDate === 1 ? 1 : 0;
    }

    let nationality = u.nationality || null;
    if (b.nationality !== undefined) {
        const rawNat = String(b.nationality || '').trim();
        if (rawNat.length > 80) fail(422, 'INVALID_FIELD', 'Quốc tịch tối đa 80 ký tự.');
        nationality = rawNat || null;
    }

    let hometown = u.hometown || null;
    if (b.hometown !== undefined) {
        const rawHome = String(b.hometown || '').trim();
        if (rawHome.length > 120) fail(422, 'INVALID_FIELD', 'Quê quán tối đa 120 ký tự.');
        hometown = rawHome || null;
    }

    let provinceId = u.province_id || null;
    let areaName = '';
    if (b.provinceId !== undefined) {
        const rawProv = String(b.provinceId || '').trim();
        if (!rawProv) {
            provinceId = null;
        } else {
            if (rawProv.length > 64) fail(422, 'INVALID_FIELD', 'Tỉnh/Thành phố không hợp lệ.');
            const areaRow = await d.get('SELECT id,name FROM areas WHERE id=?', rawProv);
            if (!areaRow) fail(422, 'INVALID_FIELD', 'Tỉnh/Thành phố không hợp lệ.');
            provinceId = areaRow.id;
            areaName = areaRow.name;
        }
    } else if (provinceId) {
        const areaRow = await d.get('SELECT name FROM areas WHERE id=?', provinceId);
        areaName = areaRow?.name || '';
    }

    let ward = u.ward || null;
    if (b.ward !== undefined) {
        const rawWard = String(b.ward || '').trim();
        if (rawWard.length > 120) fail(422, 'INVALID_FIELD', 'Phường/Xã tối đa 120 ký tự.');
        ward = rawWard || null;
    }

    let addressDetail = u.address_detail || null;
    if (b.addressDetail !== undefined) {
        const rawDet = String(b.addressDetail || '').trim();
        if (rawDet.length > 200) fail(422, 'INVALID_FIELD', 'Địa chỉ chi tiết tối đa 200 ký tự.');
        addressDetail = rawDet || null;
    }

    if (b.provinceId !== undefined || b.ward !== undefined || b.addressDetail !== undefined) {
        const composed = [addressDetail, ward, areaName].filter(Boolean).join(', ');
        address = composed ? composed.slice(0, 200) : null;
    }

    let avatarKey = u.avatar_key || null;
    const oldCustomKey = CUSTOM_AVATAR_URL_RE.exec(u.avatar_key || '')?.[1] || null;
    let avatarChanged = false;
    if (b.avatarDataUrl !== undefined) {
        const rawAvatar = String(b.avatarDataUrl || '').trim();
        if (!rawAvatar) {
            avatarKey = null;
            avatarChanged = true;
        } else if (PRESET_AVATAR_URL_RE.test(rawAvatar) || CUSTOM_AVATAR_URL_RE.test(rawAvatar)) {
            avatarKey = rawAvatar;
            avatarChanged = rawAvatar !== (u.avatar_key || '');
        } else if (AVATAR_DATA_URL_RE.test(rawAvatar) && rawAvatar.length <= 3_000_000) {
            const rawBuf = Buffer.from(rawAvatar.slice(rawAvatar.indexOf(',') + 1), 'base64');
            const clean = await sanitize(rawBuf);
            const key = await save(clean);
            if (Array.isArray(newKeys)) newKeys.push(key);
            avatarKey = `/api/v1/avatars/u/${key}`;
            avatarChanged = true;
        } else {
            fail(
                422,
                'INVALID_FIELD',
                'Ảnh đại diện phải là ảnh mẫu hợp lệ hoặc JPEG/PNG/WebP tối đa 2MB.'
            );
        }
    }

    const completed = username ? 1 : Number(u.profile_completed || 0);
    await d.run(
        'UPDATE users SET display_name=?,username=?,gender=?,phone=?,address=?,birth_date=?,show_birth_date=?,nationality=?,hometown=?,province_id=?,ward=?,address_detail=?,avatar_key=?,profile_completed=?,updated_at=? WHERE id=?',
        displayName,
        username,
        gender,
        phone,
        address,
        birthDate,
        showBirthDate,
        nationality,
        hometown,
        provinceId,
        ward,
        addressDetail,
        avatarKey,
        completed,
        now(),
        u.id
    );
    if (username) {
        await d.run(
            'INSERT INTO user_usernames(user_id,username) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET username=excluded.username',
            u.id,
            username
        );
    }
    if (avatarChanged && oldCustomKey) {
        await remove(oldCustomKey).catch(() => {});
    }
    return profileData(d, await d.get('SELECT * FROM users WHERE id=?', u.id));
}
