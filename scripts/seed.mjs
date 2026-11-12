import { init, transaction, id, now, close } from '../backend/src/database/connection.mjs';
import { passwordHash } from '../backend/src/middlewares/security.mjs';
import { save } from '../backend/src/integrations/storage/images.mjs';
import { setLocation } from '../backend/src/modules/geolocation/geolocation.service.mjs';
import { readFile } from 'node:fs/promises';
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
    const cats = await d.all('SELECT * FROM categories'),
        areas = await d.all('SELECT * FROM areas');
    for (const [user, type, status, title, description, cat, area, file, days, loc] of [
        [
            'an',
            'LOST',
            'OPEN',
            'Tai nghe không dây màu đen',
            'Mình làm rơi hộp tai nghe màu đen khi học tại thư viện. Có một dấu hiệu riêng để xác minh.',
            'Điện tử',
            'Thư viện',
            'headphones.jpg',
            1,
            { lat: 21.0047, lng: 105.8443, precision: 150 },
        ],
        [
            'binh',
            'FOUND',
            'OPEN',
            'Hộp tai nghe nhặt tại thư viện',
            'Nhặt được hộp tai nghe gần bàn đọc. Bạn nào mất vui lòng mô tả dấu hiệu riêng.',
            'Điện tử',
            'Thư viện',
            'headphones2.jpg',
            0,
            { lat: 21.0047, lng: 105.8443, precision: 150 },
        ],
        [
            'chi',
            'FOUND',
            'OPEN',
            'Bình nước xanh nhạt',
            'Nhặt được bình nước tại sân thể thao, đã giữ ở nơi an toàn.',
            'Đồ dùng cá nhân',
            'Sân thể thao',
            'bottle.jpg',
            1,
            { lat: 21.0031, lng: 105.8468, precision: 200 },
        ],
        [
            'an',
            'LOST',
            'OPEN',
            'Sổ tay bìa màu be',
            'Mất sổ tay gần khu giảng đường. Bên trong có ghi chú học tập.',
            'Sách và văn phòng phẩm',
            'Khu giảng đường',
            'book.jpg',
            2,
            { lat: 21.0063, lng: 105.8431, precision: 150 },
        ],
        [
            'binh',
            'FOUND',
            'PENDING',
            'Ví đựng thẻ màu nâu',
            'Nhặt được ví tại căn tin. Không đăng ảnh thông tin cá nhân.',
            'Phụ kiện',
            'Căn tin',
            'wallet.jpg',
            0,
            { lat: 21.0054, lng: 105.8456, precision: 150 },
        ],
    ]) {
        const existing = await d.get(
            'SELECT id FROM posts WHERE title=? AND author_id=?',
            title,
            users[user]
        );
        if (existing) {
            if (
                loc &&
                !(await d.get('SELECT post_id FROM post_locations WHERE post_id=?', existing.id))
            )
                await setLocation(d, existing.id, loc);
            continue;
        }
        const pid = id();
        await d.run(
            'INSERT INTO posts(id,author_id,type,status,title,description,category_id,area_id,event_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
            pid,
            users[user],
            type,
            status,
            title,
            description,
            cats.find((x) => x.name === cat).id,
            areas.find((x) => x.name === area).id,
            new Date(Date.now() - days * 86400000).toISOString(),
            now(),
            now()
        );
        if (loc) await setLocation(d, pid, loc);
        const bytes = await readFile(new URL('../seed/' + file, import.meta.url)),
            key = await save(bytes);
        await d.run(
            'INSERT INTO post_images(id,post_id,storage_key,mime,bytes,sort_order) VALUES(?,?,?,?,?,?)',
            id(),
            pid,
            key,
            'image/jpeg',
            bytes.length,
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
          : 'Dữ liệu mẫu đã sẵn sàng. Tất cả mật khẩu demo: FindBack123!'
);
