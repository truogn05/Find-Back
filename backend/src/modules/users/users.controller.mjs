import { id, now } from '../../database/connection.mjs';
import { text, publicUser } from '../../middlewares/security.mjs';

async function profileData(d, u) {
    const row = await d.get('SELECT username FROM user_usernames WHERE user_id=?', u.id);
    return { ...publicUser(u), ...(row ? { username: row.username } : {}) };
}

export const getProfile = async ({ d, u }) => profileData(d, u);

export async function updateProfile({ d, u, b }) {
    const n = text(b.displayName, 2, 80, 'Tên');
    await d.run('UPDATE users SET display_name=?,updated_at=? WHERE id=?', n, now(), u.id);
    return profileData(d, { ...u, display_name: n });
}
