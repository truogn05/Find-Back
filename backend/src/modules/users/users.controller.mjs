import { id, now } from '../../database/connection.mjs';
import { text, publicUser, rate, invalidateAuthCache } from '../../middlewares/security.mjs';
import { remove } from '../../integrations/storage/images.mjs';
import { conflict, notfound } from '../common/errors.mjs';
import {
    CUSTOM_AVATAR_URL_RE,
    listPresetAvatarItems,
    loadUserAvatarImage,
    resolveAvatarUpdate,
} from './users-avatar.service.mjs';
import { buildPublicProfile, parseProfileFields } from './users-profile.service.mjs';

async function profileData(d, u) {
    const row = await d.get('SELECT username FROM user_usernames WHERE user_id=?', u.id);
    return { ...publicUser(u), username: u.username || row?.username || null };
}

export const getProfile = async ({ d, u }) => profileData(d, u);
export const listPresetAvatars = () => listPresetAvatarItems();
export const getUserAvatar = async ({ p }) => loadUserAvatarImage(p.key);
export const getPublicProfile = ({ d, u, p }) =>
    buildPublicProfile({ d, u, rawKey: String(p.uid || '').trim() });
export const getOwnProfile = ({ d, u }) => getPublicProfile({ d, u, p: { uid: u.id } });

export async function updateProfile({ d, u, b, newKeys }) {
    const fields = await parseProfileFields(d, u, b);
    let avatarKey = u.avatar_key || null;
    const oldCustomKey = CUSTOM_AVATAR_URL_RE.exec(u.avatar_key || '')?.[1] || null;
    let avatarChanged = false;
    if (b.avatarDataUrl !== undefined) {
        const res = await resolveAvatarUpdate(u, b.avatarDataUrl, newKeys);
        avatarKey = res.avatarKey;
        avatarChanged = res.avatarChanged;
    }

    const completed = fields.username ? 1 : Number(u.profile_completed || 0);
    await d.run(
        'UPDATE users SET display_name=?,username=?,gender=?,phone=?,address=?,birth_date=?,show_birth_date=?,nationality=?,hometown=?,province_id=?,ward=?,address_detail=?,avatar_key=?,bio=?,profile_completed=?,updated_at=? WHERE id=?',
        fields.displayName,
        fields.username,
        fields.gender,
        fields.phone,
        fields.address,
        fields.birthDate,
        fields.showBirthDate,
        fields.nationality,
        fields.hometown,
        fields.provinceId,
        fields.ward,
        fields.addressDetail,
        avatarKey,
        fields.bio,
        completed,
        now(),
        u.id
    );
    if (fields.username) {
        await d.run(
            'INSERT INTO user_usernames(user_id,username) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET username=excluded.username',
            u.id,
            fields.username
        );
    }
    if (avatarChanged && oldCustomKey) {
        await remove(oldCustomKey).catch(() => {});
    }
    invalidateAuthCache({ userId: u.id });
    return profileData(d, await d.get('SELECT * FROM users WHERE id=?', u.id));
}

export async function reportUser({ d, u, p, b }) {
    rate('user-report:' + u.id, 10, 3600000);
    const targetId = String(p.uid || '').trim();
    const target = await d.get(
        "SELECT id FROM users WHERE (id=? OR username=?) AND status='ACTIVE'",
        targetId,
        targetId.toLowerCase()
    );
    if (!target) notfound();
    if (target.id === u.id) conflict('Bạn không thể tự báo cáo chính mình.');
    const existing = await d.get(
        "SELECT id FROM user_reports WHERE reporter_id=? AND target_user_id=? AND status='OPEN'",
        u.id,
        target.id
    );
    if (existing) conflict('Bạn đã gửi báo cáo về người dùng này và đang chờ quản trị viên xử lý.');
    const category = text(b.category || 'Hành vi tiêu cực', 1, 100, 'Loại báo cáo');
    const reason = text(b.reason || '', 10, 1000, 'Nội dung báo cáo');
    const rid = id();
    await d.run(
        'INSERT INTO user_reports(id,reporter_id,target_user_id,category,reason,status,created_at) VALUES(?,?,?,?,?,?,?)',
        rid,
        u.id,
        target.id,
        category,
        reason,
        'OPEN',
        now()
    );
    return { id: rid };
}
