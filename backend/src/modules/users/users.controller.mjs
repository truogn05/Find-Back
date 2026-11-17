import { now } from '../../database/connection.mjs';
import { fail, text, publicUser } from '../../middlewares/security.mjs';
import { conflict } from '../common/errors.mjs';

const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;
const PHONE_RE = /^\+?[0-9]{9,15}$/;
const AVATAR_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const GENDERS = ['', 'MALE', 'FEMALE', 'OTHER'];

async function profileData(d, u) {
    const row = await d.get('SELECT username FROM user_usernames WHERE user_id=?', u.id);
    const resolvedUsername = u.username || row?.username || null;
    return { ...publicUser(u), username: resolvedUsername };
}

export const getProfile = async ({ d, u }) => profileData(d, u);

export async function updateProfile({ d, u, b }) {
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

    let avatarKey = u.avatar_key || null;
    if (b.avatarDataUrl !== undefined) {
        const rawAvatar = String(b.avatarDataUrl || '').trim();
        if (!rawAvatar) {
            avatarKey = null;
        } else {
            if (rawAvatar.length > 500000 || !AVATAR_DATA_URL_RE.test(rawAvatar)) {
                fail(
                    422,
                    'INVALID_FIELD',
                    'Ảnh đại diện phải là JPEG/PNG/WebP hợp lệ và nhỏ hơn 500KB.'
                );
            }
            avatarKey = rawAvatar;
        }
    }

    const completed = username ? 1 : Number(u.profile_completed || 0);
    await d.run(
        'UPDATE users SET display_name=?,username=?,gender=?,phone=?,address=?,avatar_key=?,profile_completed=?,updated_at=? WHERE id=?',
        displayName,
        username,
        gender,
        phone,
        address,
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
    return profileData(d, await d.get('SELECT * FROM users WHERE id=?', u.id));
}
