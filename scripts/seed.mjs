import { init, transaction, id, now, close } from '../backend/src/database/connection.mjs';
import { passwordHash } from '../backend/src/middlewares/security.mjs';

await init();

const adminEmail = (process.env.ADMIN_EMAIL || 'admin@findback.test').toLowerCase();
const adminPassword = process.env.ADMIN_PASSWORD || 'FindBack123!';
if (
    process.env.NODE_ENV === 'production' &&
    (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || adminPassword.length < 12)
) {
    throw Error('Set ADMIN_EMAIL and strong ADMIN_PASSWORD.');
}

await transaction(async (d) => {
    let u = await d.get('SELECT * FROM users WHERE email=?', adminEmail);
    if (!u) {
        const uid = id();
        await d.run(
            'INSERT INTO users(id,email,password_hash,display_name,role,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
            uid,
            adminEmail,
            passwordHash(adminPassword),
            'Quản trị viên',
            'ADMIN',
            'ACTIVE',
            now(),
            now()
        );
        u = await d.get('SELECT * FROM users WHERE id=?', uid);
    }
    if (u.role !== 'ADMIN') throw Error('Existing admin email has wrong role');
});

await close();
