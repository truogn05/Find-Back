import { init, transaction, id, now, close } from '../backend/src/database/connection.mjs';
import { passwordHash } from '../backend/src/middlewares/security.mjs';
import { save, sanitize } from '../backend/src/integrations/storage/images.mjs';
import { setLocation } from '../backend/src/modules/geolocation/geolocation.service.mjs';
import { readFile } from 'node:fs/promises';
import { COMMUNITY_POSTS_24, LEGACY_DEMO_TITLES } from '../seed/posts-24.mjs';

await init();
const onlyAdmin = process.argv.includes('--admin-only');
const accountsOnly = process.argv.includes('--accounts-only');
if (process.env.NODE_ENV === 'production' && !onlyAdmin)
    throw Error('Do not seed demo data in production. Use --admin-only.');

await transaction(async (d) => {
    const users = {};
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@findback.test').toLowerCase(),
        adminPassword = process.env.ADMIN_PASSWORD || 'FindBack123!';
    if (
        process.env.NODE_ENV === 'production' &&
        (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD || adminPassword.length < 12)
    )
        throw Error('Set ADMIN_EMAIL and strong ADMIN_PASSWORD.');
    for (const [key, email, name, role, pw] of [
        ['admin', adminEmail, 'Quản trị viên', 'ADMIN', adminPassword],
        ...(!onlyAdmin
            ? [
                  ['an', 'an@findback.test', 'Minh An', 'USER', 'FindBack123!'],
                  ['binh', 'binh@findback.test', 'Gia Bình', 'USER', 'FindBack123!'],
                  ['chi', 'chi@findback.test', 'Phương Chi', 'USER', 'FindBack123!'],
              ]
            : []),
    ]) {
        let u = await d.get('SELECT * FROM users WHERE email=?', email);
        if (!u) {
            const uid = id();
            await d.run(
                'INSERT INTO users(id,email,password_hash,display_name,role,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?)',
                uid,
                email,
                passwordHash(pw),
                name,
                role,
                'ACTIVE',
                now(),
                now()
            );
            u = await d.get('SELECT * FROM users WHERE id=?', uid);
        }
        if (u.role !== role) throw Error('Existing seed email has wrong role');
        users[key] = u.id;
    }
    if (onlyAdmin || accountsOnly) return;

    // Remove legacy campus demo posts cleanly if present.
    for (const legacyTitle of LEGACY_DEMO_TITLES) {
        const legacyRows = await d.all('SELECT id FROM posts WHERE title=?', legacyTitle);
        for (const row of legacyRows) {
            const hasClaims = await d.get(
                'SELECT id FROM claims WHERE found_post_id=? OR lost_post_id=?',
                row.id,
                row.id
            );
            if (hasClaims) continue;
            await d.run('DELETE FROM post_locations WHERE post_id=?', row.id);
            await d.run('DELETE FROM post_images WHERE post_id=?', row.id);
            await d.run('DELETE FROM reports WHERE post_id=?', row.id);
            await d.run('DELETE FROM posts WHERE id=?', row.id);
        }
    }

    const cats = await d.all('SELECT * FROM categories WHERE active=1');
    const areas = await d.all('SELECT * FROM areas WHERE active=1');
    const baseTime = Date.now();
    const demoPwHash = passwordHash('FindBack123!');

    for (let idx = 0; idx < COMMUNITY_POSTS_24.length; idx++) {
        const item = COMMUNITY_POSTS_24[idx];
        const catRow = cats.find((x) => x.name === item.category);
        const areaRow = areas.find((x) => x.name === item.province);
        if (!catRow) throw Error(`Missing category: ${item.category}`);
        if (!areaRow) throw Error(`Missing province area: ${item.province}`);

        // Upsert the real poster account in users table
        const poster = item.poster;
        const email = poster.email.toLowerCase();
        const ts = now();
        let posterUser = await d.get('SELECT * FROM users WHERE email=?', email);
        if (!posterUser) {
            const uid = id();
            await d.run(
                'INSERT INTO users(id,email,password_hash,display_name,role,status,phone,phone_verified_at,has_password,username,address,profile_completed,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                uid,
                email,
                demoPwHash,
                poster.name,
                'USER',
                'ACTIVE',
                poster.phone,
                ts,
                1,
                poster.username,
                item.province,
                1,
                ts,
                ts
            );
            posterUser = await d.get('SELECT * FROM users WHERE id=?', uid);
        } else {
            await d.run(
                'UPDATE users SET display_name=?,phone=?,phone_verified_at=?,username=?,address=?,profile_completed=1,updated_at=? WHERE id=?',
                poster.name,
                poster.phone,
                posterUser.phone_verified_at || ts,
                poster.username,
                item.province,
                ts,
                posterUser.id
            );
        }

        const existing = await d.get('SELECT id FROM posts WHERE title=?', item.title);
        if (existing) {
            await d.run(
                'UPDATE posts SET author_id=?,category_id=?,area_id=?,ward=?,location_detail=?,has_reward=? WHERE id=?',
                posterUser.id,
                catRow.id,
                areaRow.id,
                item.ward,
                item.locationDetail,
                item.hasReward ? 1 : 0,
                existing.id
            );
            if (
                item.loc &&
                !(await d.get('SELECT post_id FROM post_locations WHERE post_id=?', existing.id))
            ) {
                await setLocation(d, existing.id, item.loc);
            }
            continue;
        }

        const pid = id();
        const createdIso = new Date(baseTime - idx * 60000).toISOString();
        const eventIso = new Date(baseTime - item.hoursAgo * 3600000).toISOString();

        await d.run(
            'INSERT INTO posts(id,author_id,type,status,title,description,category_id,area_id,event_at,ward,location_detail,has_reward,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            pid,
            posterUser.id,
            item.type,
            item.status,
            item.title,
            item.description,
            catRow.id,
            areaRow.id,
            eventIso,
            item.ward,
            item.locationDetail,
            item.hasReward ? 1 : 0,
            createdIso,
            createdIso
        );
        if (item.loc) await setLocation(d, pid, item.loc);

        const rawBytes = await readFile(new URL('../seed/' + item.file, import.meta.url));
        const cleanBytes = await sanitize(rawBytes);
        const key = await save(cleanBytes);
        await d.run(
            'INSERT INTO post_images(id,post_id,storage_key,mime,bytes,sort_order) VALUES(?,?,?,?,?,?)',
            id(),
            pid,
            key,
            'image/jpeg',
            cleanBytes.length,
            0
        );
    }
});

await close();
console.log(
    onlyAdmin
        ? 'Admin ready.'
        : accountsOnly
          ? 'Tài khoản thử nghiệm đã sẵn sàng (không tạo tin mẫu).'
          : '24 tài khoản người đăng + 24 tin mẫu cộng đồng + ảnh trên storage đã sẵn sàng. Mật khẩu demo: FindBack123!'
);
