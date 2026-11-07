import { id, now } from '../../database/connection.mjs';
import { text, publicUser } from '../../middlewares/security.mjs';

export const getProfile = async ({ u }) => publicUser(u);

export async function updateProfile({ d, u, b }) {
    const n = text(b.displayName, 2, 80, 'Tên');
    await d.run('UPDATE users SET display_name=?,updated_at=? WHERE id=?', n, now(), u.id);
    return publicUser({ ...u, display_name: n });
}
