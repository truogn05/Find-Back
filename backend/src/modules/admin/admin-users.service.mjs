import { id, now } from '../../database/connection.mjs';
import {
    fail,
    uuid,
    choice,
    text,
    passwordHash,
    invalidateAuthCache,
} from '../../middlewares/security.mjs';
import { conflict, need, reason } from '../common/errors.mjs';
import { settings } from '../common/access.mjs';
import { audit } from './audit.service.mjs';
import { paginateArray } from './admin-cases.service.mjs';

const EMAIL_RE = /^\S+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

function validateUserIdentity(b, defaults = {}) {
    const displayName = text(b.displayName ?? defaults.display_name, 2, 80, 'Họ và tên');
    const rawUsername = text(
        String(b.username ?? defaults.username ?? ''),
        3,
        30,
        'Tên đăng nhập'
    ).toLowerCase();
    if (!USERNAME_RE.test(rawUsername)) {
        fail(
            422,
            'INVALID_FIELD',
            'Tên đăng nhập 3–30 ký tự, chỉ gồm chữ thường a-z, số 0-9, ".", "_" hoặc "-".'
        );
    }
    const email = text(b.email ?? defaults.email, 5, 254, 'Email').toLowerCase();
    if (!EMAIL_RE.test(email)) fail(422, 'INVALID_FIELD', 'Email không hợp lệ.');
    const role = choice(b.role ?? defaults.role ?? 'USER', ['USER', 'ADMIN']);
    return { displayName, rawUsername, email, role };
}

async function assertUniqueIdentity(d, email, username, excludeId = null) {
    const emailRow = excludeId
        ? await d.get('SELECT id FROM users WHERE email=? AND id<>?', email, excludeId)
        : await d.get('SELECT id FROM users WHERE email=?', email);
    if (emailRow) conflict('Email đã được sử dụng.');
    const userRow = excludeId
        ? await d.get('SELECT id FROM users WHERE username=? AND id<>?', username, excludeId)
        : await d.get('SELECT id FROM users WHERE username=?', username);
    const mapRow = excludeId
        ? await d.get(
              'SELECT user_id FROM user_usernames WHERE username=? AND user_id<>?',
              username,
              excludeId
          )
        : await d.get('SELECT user_id FROM user_usernames WHERE username=?', username);
    if (userRow || mapRow) conflict('Tên đăng nhập đã được sử dụng.');
}

export async function listUsersService({ d, q }) {
    const statusFilter = q.get('status') || '';
    const roleFilter = q.get('role') || '';
    const term = (q.get('q') || '').trim().toLocaleLowerCase('vi');

    const [rows, mapRows, postCountRows, handoverRows] = await Promise.all([
        d.all(
            "SELECT id,email,username,phone,display_name,avatar_key,role,status,created_at FROM users WHERE email NOT LIKE 'deleted+%@deleted.local' ORDER BY created_at DESC,id DESC"
        ),
        d.all('SELECT user_id,username FROM user_usernames'),
        d.all('SELECT author_id,COUNT(*) AS n FROM posts GROUP BY author_id'),
        d.all("SELECT finder_id,claimant_id FROM claims WHERE status='COMPLETED'"),
    ]);

    const unameMap = new Map(mapRows.map((m) => [m.user_id, m.username]));
    const postCountMap = new Map(postCountRows.map((r) => [r.author_id, Number(r.n || 0)]));
    const handoverMap = new Map();
    for (const c of handoverRows) {
        handoverMap.set(c.finder_id, (handoverMap.get(c.finder_id) || 0) + 1);
        handoverMap.set(c.claimant_id, (handoverMap.get(c.claimant_id) || 0) + 1);
    }

    const enriched = rows
        .map((u) => ({
            ...u,
            username: u.username || unameMap.get(u.id) || null,
            posts_count: postCountMap.get(u.id) || 0,
            handovers_count: handoverMap.get(u.id) || 0,
        }))
        .filter((u) => {
            if (statusFilter && u.status !== statusFilter) return false;
            if (roleFilter && u.role !== roleFilter) return false;
            if (term) {
                const hay =
                    `${u.display_name || ''} ${u.email || ''} ${u.username || ''} ${u.phone || ''}`.toLocaleLowerCase(
                        'vi'
                    );
                if (!hay.includes(term)) return false;
            }
            return true;
        });

    return { __page: paginateArray(enriched, q, 20) };
}

export async function createAdminUserService({ d, u, b, requestId }) {
    const { displayName, rawUsername, email, role } = validateUserIdentity(b);
    const password = text(b.password, 8, 128, 'Mật khẩu khởi tạo');
    await assertUniqueIdentity(d, email, rawUsername);

    const uid = id();
    const stamp = now();
    await d.run(
        'INSERT INTO users(id,email,username,password_hash,display_name,role,status,created_at,updated_at,profile_completed) VALUES(?,?,?,?,?,?,?,?,?,?)',
        uid,
        email,
        rawUsername,
        passwordHash(password),
        displayName,
        role,
        'ACTIVE',
        stamp,
        stamp,
        1
    );
    await d.run('INSERT INTO user_usernames(user_id,username) VALUES(?,?)', uid, rawUsername);
    await settings(d, uid);
    await d.run('UPDATE account_settings SET verified_at=? WHERE user_id=?', stamp, uid);
    await audit(d, u, 'CREATE_USER', 'USER', uid, `Tạo tài khoản @${rawUsername} (${role})`, requestId);

    return d.get(
        'SELECT id,email,username,phone,display_name,avatar_key,role,status,created_at FROM users WHERE id=?',
        uid
    );
}

export async function updateAdminUserService({ d, u, b, p, requestId }) {
    const target = need(await d.get('SELECT * FROM users WHERE id=?', uuid(p.uid)));
    const { displayName, rawUsername, email, role } = validateUserIdentity(b, target);
    if (target.id === u.id && role !== 'ADMIN') {
        conflict('Không thể tự hạ quyền quản trị viên của chính mình.');
    }
    await assertUniqueIdentity(d, email, rawUsername, target.id);

    const stamp = now();
    await d.run(
        'UPDATE users SET display_name=?,username=?,email=?,role=?,updated_at=? WHERE id=?',
        displayName,
        rawUsername,
        email,
        role,
        stamp,
        target.id
    );
    await d.run(
        'INSERT INTO user_usernames(user_id,username) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET username=excluded.username',
        target.id,
        rawUsername
    );
    invalidateAuthCache({ userId: target.id });
    await audit(
        d,
        u,
        'UPDATE_USER',
        'USER',
        target.id,
        `Cập nhật thông tin & vai trò ${role} cho @${rawUsername}`,
        requestId
    );
    return { ok: true };
}

export async function deleteAdminUserService({ d, u, p, requestId }) {
    const target = need(await d.get('SELECT * FROM users WHERE id=?', uuid(p.uid)));
    if (target.id === u.id || target.role === 'ADMIN') {
        conflict('Không thể xóa tài khoản quản trị viên.');
    }
    const stamp = now();
    const deletedEmail = `deleted+${target.id}@deleted.local`;
    await d.run(
        "UPDATE users SET status='LOCKED',role='USER',display_name=?,email=?,username=NULL,phone=NULL,avatar_key=NULL,bio=NULL,updated_at=? WHERE id=?",
        'Tài khoản đã xóa',
        deletedEmail,
        stamp,
        target.id
    );
    await d.run('DELETE FROM user_usernames WHERE user_id=?', target.id);
    await d.run(
        'UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',
        stamp,
        target.id
    );
    await d.run(
        "UPDATE posts SET status='HIDDEN',updated_at=? WHERE author_id=? AND status IN ('OPEN','PENDING')",
        stamp,
        target.id
    );
    invalidateAuthCache({ userId: target.id });
    await audit(
        d,
        u,
        'DELETE_USER',
        'USER',
        target.id,
        `Vô hiệu hóa & xóa thông tin tài khoản ${target.email || target.id}`,
        requestId
    );
    return { ok: true };
}

export async function setUserStatusService({ d, u, b, p, requestId }) {
    const x = need(await d.get('SELECT * FROM users WHERE id=?', uuid(p.uid)));
    if (x.role === 'ADMIN') conflict('Không thể khóa quản trị viên.');
    const s = choice(b.status, ['ACTIVE', 'LOCKED']);
    const r = reason(b);
    await d.run('UPDATE users SET status=?,updated_at=? WHERE id=?', s, now(), x.id);
    if (s === 'LOCKED')
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',
            now(),
            x.id
        );
    invalidateAuthCache({ userId: x.id });
    await audit(d, u, s, 'USER', x.id, r, requestId);
    return { ok: true };
}
