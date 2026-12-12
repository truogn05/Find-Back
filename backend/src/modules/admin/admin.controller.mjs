import { id, now } from '../../database/connection.mjs';
import {
    fail,
    uuid,
    choice,
    text,
    passwordHash,
    invalidateAuthCache,
} from '../../middlewares/security.mjs';
import { notfound, conflict, need, reason } from '../common/errors.mjs';
import { settings } from '../common/access.mjs';
import { getPost } from '../posts/posts.repository.mjs';
import { visible, postView, statePost } from '../posts/posts.service.mjs';
import { audit } from './audit.service.mjs';
import { stateClaim, getClaim, claimView } from '../claims/claims.service.mjs';

export async function createReport({ d, u, b }) {
    if (!!b.postId === !!b.messageId)
        fail(422, 'INVALID_FIELD', 'Chọn đúng một đối tượng báo cáo.');
    if (b.postId) {
        const x = await getPost(d, b.postId);
        if (!visible(x, u)) notfound();
    } else {
        const m = need(await d.get('SELECT * FROM messages WHERE id=?', uuid(b.messageId)));
        await getClaim(d, m.claim_id, u);
    }
    const col = b.postId ? 'post_id' : 'message_id',
        val = b.postId || b.messageId;
    if (
        await d.get(
            `SELECT id FROM reports WHERE reporter_id=? AND ${col}=? AND status='OPEN'`,
            u.id,
            val
        )
    )
        conflict('Báo cáo đang được xử lý.');
    const rid = id();
    await d.run(
        'INSERT INTO reports(id,reporter_id,post_id,message_id,reason,created_at) VALUES(?,?,?,?,?,?)',
        rid,
        u.id,
        b.postId || null,
        b.messageId || null,
        reason(b),
        now()
    );
    return { id: rid };
}

export async function listCases({ d, q }, table) {
    const conds = [];
    const params = [];
    const status = q.get('status');
    if (status) {
        conds.push('status=?');
        params.push(status);
    }
    const baseWhere = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
    const total = Number(
        (await d.get(`SELECT COUNT(*) AS n FROM ${table}` + baseWhere, ...params)).n
    );
    const limit = Math.min(50, Math.max(1, Math.floor(Number(q.get('limit')) || 12)));
    const pageConds = [...conds];
    const pageParams = [...params];
    const cursorId = q.get('cursor');
    if (cursorId) {
        const cur = await d.get(`SELECT id,created_at FROM ${table} WHERE id=?`, cursorId);
        if (cur) {
            pageConds.push('(created_at<? OR (created_at=? AND id<?))');
            pageParams.push(cur.created_at, cur.created_at, cur.id);
        }
    }
    const pageWhere = pageConds.length ? ' WHERE ' + pageConds.join(' AND ') : '';
    const rows = await d.all(
        `SELECT * FROM ${table}${pageWhere} ORDER BY created_at DESC,id DESC LIMIT ?`,
        ...pageParams,
        limit + 1
    );
    const hasMore = rows.length > limit;
    const data = hasMore ? rows.slice(0, limit) : rows;
    return {
        __page: {
            data,
            meta: {
                nextCursor: hasMore ? data.at(-1)?.id || null : null,
                total,
            },
        },
    };
}

export async function getCase({ d, u, p, requestId }, table) {
    const x = need(await d.get(`SELECT * FROM ${table} WHERE id=?`, uuid(p.rid)));
    await audit(d, u, 'VIEW_CASE', table, x.id, 'Xem vụ việc', requestId);
    if (table === 'disputes') {
        const c = await d.get('SELECT * FROM claims WHERE id=?', x.claim_id);
        return {
            ...x,
            claim: await claimView(d, c),
            messages: await d.all(
                'SELECT * FROM messages WHERE claim_id=? ORDER BY created_at',
                c.id
            ),
        };
    }
    return {
        ...x,
        target: x.post_id
            ? await postView(d, await getPost(d, x.post_id), u)
            : await d.get('SELECT * FROM messages WHERE id=?', x.message_id),
    };
}

export async function resolveCase({ d, u, b, p, requestId }, table) {
    const x = need(await d.get(`SELECT * FROM ${table} WHERE id=?`, uuid(p.rid)));
    if (x.status !== 'OPEN') conflict();
    const r = reason(b);
    let s;
    if (table === 'reports') {
        s = choice(b.action, ['DISMISS', 'ACTION']) === 'DISMISS' ? 'DISMISSED' : 'ACTIONED';
    } else {
        const c = need(await d.get('SELECT * FROM claims WHERE id=?', x.claim_id));
        if (c.status !== 'DISPUTED') conflict();
        const action = choice(b.action, ['RESUME', 'CANCEL']);
        if (action === 'RESUME') {
            await d.run(
                'UPDATE claims SET finder_cancel_at=NULL,claimant_cancel_at=NULL WHERE id=?',
                c.id
            );
            await stateClaim(d, c, 'ACCEPTED', r);
        } else {
            await stateClaim(d, c, 'CANCELLED', r);
            for (const pid of [c.found_post_id, c.lost_post_id].filter(Boolean))
                await statePost(d, pid, 'OPEN');
        }
        s = 'RESOLVED';
    }
    await d.run(
        `UPDATE ${table} SET status=?,resolution=?,resolved_by=?,resolved_at=? WHERE id=?`,
        s,
        r,
        u.id,
        now(),
        x.id
    );
    await audit(d, u, b.action, table, x.id, r, requestId);
    return { ok: true };
}

const EMAIL_RE = /^\S+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z0-9._-]{3,30}$/;

function paginateArray(items, q, defaultLimit = 20) {
    const limit = Math.min(50, Math.max(1, Math.floor(Number(q.get('limit')) || defaultLimit)));
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const cursor = q.get('cursor');
    if (cursor) {
        const index = items.findIndex((x) => x.id === cursor) + 1;
        const data = items.slice(index, index + limit);
        return {
            data,
            meta: {
                page: 1,
                limit,
                total,
                totalPages,
                nextCursor: index + limit < total ? data.at(-1)?.id || null : null,
            },
        };
    }
    const pageNum = Math.min(totalPages, Math.max(1, Math.floor(Number(q.get('page')) || 1)));
    const start = (pageNum - 1) * limit;
    const data = items.slice(start, start + limit);
    return {
        data,
        meta: {
            page: pageNum,
            limit,
            total,
            totalPages,
            nextCursor: start + limit < total ? data.at(-1)?.id || null : null,
        },
    };
}

export async function listUsers({ d, q }) {
    const statusFilter = q.get('status') || '';
    const roleFilter = q.get('role') || '';
    const term = (q.get('q') || '').trim().toLocaleLowerCase('vi');

    const [rows, mapRows, postCountRows, handoverRows] = await Promise.all([
        d.all(
            "SELECT id,email,username,phone,display_name,avatar_key,role,status,created_at FROM users WHERE email NOT LIKE 'deleted+%@deleted.local' ORDER BY created_at DESC,id DESC"
        ),
        d.all('SELECT user_id,username FROM user_usernames'),
        d.all('SELECT author_id,COUNT(*) AS n FROM posts GROUP BY author_id'),
        d.all(
            "SELECT finder_id,claimant_id FROM claims WHERE status='COMPLETED'"
        ),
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
                const hay = `${u.display_name || ''} ${u.email || ''} ${u.username || ''} ${u.phone || ''}`.toLocaleLowerCase('vi');
                if (!hay.includes(term)) return false;
            }
            return true;
        });

    return { __page: paginateArray(enriched, q, 20) };
}

export async function createAdminUser({ d, u, b, requestId }) {
    const displayName = text(b.displayName, 2, 80, 'Họ và tên');
    const rawUsername = text(String(b.username ?? ''), 3, 30, 'Tên đăng nhập').toLowerCase();
    if (!USERNAME_RE.test(rawUsername)) {
        fail(
            422,
            'INVALID_FIELD',
            'Tên đăng nhập 3–30 ký tự, chỉ gồm chữ thường a-z, số 0-9, ".", "_" hoặc "-".'
        );
    }
    const email = text(b.email, 5, 254, 'Email').toLowerCase();
    if (!EMAIL_RE.test(email)) fail(422, 'INVALID_FIELD', 'Email không hợp lệ.');
    const password = text(b.password, 8, 128, 'Mật khẩu khởi tạo');
    const role = choice(b.role || 'USER', ['USER', 'ADMIN']);

    if (await d.get('SELECT id FROM users WHERE email=?', email)) {
        conflict('Email đã được sử dụng.');
    }
    if (
        (await d.get('SELECT id FROM users WHERE username=?', rawUsername)) ||
        (await d.get('SELECT user_id FROM user_usernames WHERE username=?', rawUsername))
    ) {
        conflict('Tên đăng nhập đã được sử dụng.');
    }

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

export async function updateAdminUser({ d, u, b, p, requestId }) {
    const target = need(await d.get('SELECT * FROM users WHERE id=?', uuid(p.uid)));
    const displayName = text(b.displayName ?? target.display_name, 2, 80, 'Họ và tên');
    const rawUsername = text(
        String(b.username ?? target.username ?? ''),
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
    const email = text(b.email ?? target.email, 5, 254, 'Email').toLowerCase();
    if (!EMAIL_RE.test(email)) fail(422, 'INVALID_FIELD', 'Email không hợp lệ.');
    const role = choice(b.role ?? target.role, ['USER', 'ADMIN']);

    if (target.id === u.id && role !== 'ADMIN') {
        conflict('Không thể tự hạ quyền quản trị viên của chính mình.');
    }
    if (await d.get('SELECT id FROM users WHERE email=? AND id<>?', email, target.id)) {
        conflict('Email đã được sử dụng.');
    }
    if (
        (await d.get('SELECT id FROM users WHERE username=? AND id<>?', rawUsername, target.id)) ||
        (await d.get(
            'SELECT user_id FROM user_usernames WHERE username=? AND user_id<>?',
            rawUsername,
            target.id
        ))
    ) {
        conflict('Tên đăng nhập đã được sử dụng.');
    }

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

export async function deleteAdminUser({ d, u, p, requestId }) {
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

export async function setUserStatus({ d, u, b, p, requestId }) {
    const x = need(await d.get('SELECT * FROM users WHERE id=?', uuid(p.uid)));
    if (x.role === 'ADMIN') conflict('Không thể khóa quản trị viên.');
    const s = choice(b.status, ['ACTIVE', 'LOCKED']),
        r = reason(b);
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

export const getStats = async ({ d }) => ({
    posts: await d.all('SELECT status,COUNT(*) AS count FROM posts GROUP BY status'),
    claims: await d.all('SELECT status,COUNT(*) AS count FROM claims GROUP BY status'),
    daily: await d.all(
        'SELECT substr(created_at,1,10) AS day,COUNT(*) AS count FROM posts GROUP BY substr(created_at,1,10) ORDER BY day DESC LIMIT 30'
    ),
    users: Number((await d.get('SELECT COUNT(*) AS count FROM users')).count),
});

export async function listAudit({ d, q }) {
    const term = (q.get('q') || '').trim().toLocaleLowerCase('vi');
    const targetType = q.get('targetType') || '';
    const from = q.get('from') || '';
    const to = q.get('to') || '';

    const rows = await d.all(
        'SELECT a.*,u.display_name AS actor_name,u.email AS actor_email FROM audit_logs a LEFT JOIN users u ON u.id=a.actor_id ORDER BY a.created_at DESC,a.id DESC LIMIT 500'
    );

    const filtered = rows.filter((a) => {
        if (targetType && a.target_type !== targetType) return false;
        if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
            const fromIso = new Date(`${from}T00:00:00.000+07:00`).toISOString();
            if (a.created_at < fromIso) return false;
        }
        if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
            const toIso = new Date(`${to}T23:59:59.999+07:00`).toISOString();
            if (a.created_at > toIso) return false;
        }
        if (term) {
            const hay = `${a.action || ''} ${a.reason || ''} ${a.target_type || ''} ${a.target_id || ''} ${a.actor_name || ''} ${a.actor_email || ''}`.toLocaleLowerCase('vi');
            if (!hay.includes(term)) return false;
        }
        return true;
    });

    return { __page: paginateArray(filtered, q, 24) };
}

export async function listAllReports({ d, q }) {
    const kindFilter = q.get('kind') || '';
    const statusFilter = q.get('status') || '';
    const term = (q.get('q') || '').trim().toLocaleLowerCase('vi');

    const [userReports, postReports, disputes, chatReports] = await Promise.all([
        d.all(
            "SELECT r.*,ru.display_name AS reporter_name,tu.display_name AS target_name,tu.username AS target_username,tu.status AS target_status,tu.role AS target_role FROM user_reports r JOIN users ru ON ru.id=r.reporter_id JOIN users tu ON tu.id=r.target_user_id ORDER BY r.created_at DESC LIMIT 200"
        ),
        d.all(
            "SELECT r.*,ru.display_name AS reporter_name,p.title AS post_title,p.author_id AS post_author_id,pu.display_name AS post_author_name,pu.username AS post_author_username,pu.status AS post_author_status,pu.role AS post_author_role,m.sender_id AS msg_sender_id,m.body AS msg_body,mu.display_name AS msg_sender_name,mu.username AS msg_sender_username,mu.status AS msg_sender_status,mu.role AS msg_sender_role FROM reports r JOIN users ru ON ru.id=r.reporter_id LEFT JOIN posts p ON p.id=r.post_id LEFT JOIN users pu ON pu.id=p.author_id LEFT JOIN messages m ON m.id=r.message_id LEFT JOIN users mu ON mu.id=m.sender_id ORDER BY r.created_at DESC LIMIT 200"
        ),
        d.all(
            "SELECT dp.*,ou.display_name AS reporter_name,c.found_post_id,c.finder_id,c.claimant_id,p.title AS post_title,fu.display_name AS finder_name,fu.username AS finder_username,fu.status AS finder_status,fu.role AS finder_role,cu.display_name AS claimant_name,cu.username AS claimant_username,cu.status AS claimant_status,cu.role AS claimant_role FROM disputes dp JOIN users ou ON ou.id=dp.opened_by JOIN claims c ON c.id=dp.claim_id LEFT JOIN posts p ON p.id=c.found_post_id LEFT JOIN users fu ON fu.id=c.finder_id LEFT JOIN users cu ON cu.id=c.claimant_id ORDER BY dp.created_at DESC LIMIT 200"
        ),
        d.all(
            "SELECT cr.*,ru.display_name AS reporter_name,m.body AS message_body,m.sender_id AS target_user_id,tu.display_name AS target_name,tu.username AS target_username,tu.status AS target_status,tu.role AS target_role FROM chat_reports cr JOIN users ru ON ru.id=cr.reporter_id JOIN chat_messages m ON m.id=cr.message_id LEFT JOIN users tu ON tu.id=m.sender_id ORDER BY cr.created_at DESC LIMIT 200"
        ),
    ]);

    const unified = [
        ...userReports.map((r) => ({
            id: r.id,
            kind: 'USER_REPORT',
            title: r.target_name
                ? `Tài khoản ${r.target_name}${r.target_username ? ` (@${r.target_username})` : ''}`
                : 'Báo cáo tài khoản',
            category: r.category || 'Báo cáo tài khoản',
            reason: r.reason,
            reporterName: r.reporter_name,
            targetUserId: r.target_user_id,
            targetUserName: r.target_name,
            targetUserHandle: r.target_username || null,
            targetUserStatus: r.target_status || 'ACTIVE',
            targetUserRole: r.target_role || 'USER',
            postId: null,
            postTitle: null,
            claimId: null,
            messageBody: null,
            status: r.status,
            resolution: r.resolution || null,
            createdAt: r.created_at,
        })),
        ...postReports.map((r) => {
            const isPost = Boolean(r.post_id);
            const targetUserId = isPost ? r.post_author_id : r.msg_sender_id;
            const targetUserName = isPost ? r.post_author_name : r.msg_sender_name;
            const targetUserHandle = isPost ? r.post_author_username : r.msg_sender_username;
            const targetUserStatus = isPost ? r.post_author_status : r.msg_sender_status;
            const targetUserRole = isPost ? r.post_author_role : r.msg_sender_role;
            return {
                id: r.id,
                kind: 'POST_REPORT',
                title: isPost
                    ? `Bài đăng: ${r.post_title || 'Tin đăng'}`
                    : 'Tin nhắn trong yêu cầu nhận đồ',
                category: isPost ? 'Báo cáo bài đăng' : 'Báo cáo tin nhắn claim',
                reason: r.reason,
                reporterName: r.reporter_name,
                targetUserId: targetUserId || null,
                targetUserName: targetUserName || null,
                targetUserHandle: targetUserHandle || null,
                targetUserStatus: targetUserStatus || 'ACTIVE',
                targetUserRole: targetUserRole || 'USER',
                postId: r.post_id || null,
                postTitle: r.post_title || null,
                claimId: null,
                messageBody: r.msg_body || null,
                status: r.status,
                resolution: r.resolution || null,
                createdAt: r.created_at,
            };
        }),
        ...disputes.map((dp) => {
            const openerIsFinder = dp.opened_by === dp.finder_id;
            const targetUserId = openerIsFinder ? dp.claimant_id : dp.finder_id;
            const targetUserName = openerIsFinder ? dp.claimant_name : dp.finder_name;
            const targetUserHandle = openerIsFinder ? dp.claimant_username : dp.finder_username;
            const targetUserStatus = openerIsFinder ? dp.claimant_status : dp.finder_status;
            const targetUserRole = openerIsFinder ? dp.claimant_role : dp.finder_role;
            return {
                id: dp.id,
                kind: 'DISPUTE',
                title: dp.post_title ? `Tranh chấp: ${dp.post_title}` : 'Tranh chấp bàn giao',
                category: 'Tranh chấp bàn giao',
                reason: dp.reason,
                reporterName: dp.reporter_name,
                targetUserId: targetUserId || null,
                targetUserName: targetUserName || null,
                targetUserHandle: targetUserHandle || null,
                targetUserStatus: targetUserStatus || 'ACTIVE',
                targetUserRole: targetUserRole || 'USER',
                postId: dp.found_post_id || null,
                postTitle: dp.post_title || null,
                claimId: dp.claim_id,
                messageBody: null,
                status: dp.status,
                resolution: dp.resolution || null,
                createdAt: dp.created_at,
            };
        }),
        ...chatReports.map((cr) => ({
            id: cr.id,
            kind: 'CHAT_REPORT',
            title: cr.target_name
                ? `Tin nhắn từ ${cr.target_name}${cr.target_username ? ` (@${cr.target_username})` : ''}`
                : 'Báo cáo tin nhắn chat',
            category: 'Báo cáo tin nhắn chat',
            reason: cr.reason,
            reporterName: cr.reporter_name,
            targetUserId: cr.target_user_id || null,
            targetUserName: cr.target_name || null,
            targetUserHandle: cr.target_username || null,
            targetUserStatus: cr.target_status || 'ACTIVE',
            targetUserRole: cr.target_role || 'USER',
            postId: null,
            postTitle: null,
            claimId: null,
            messageBody: cr.message_body || null,
            status: cr.status,
            resolution: cr.resolution || null,
            createdAt: cr.created_at,
        })),
    ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    const openCount = unified.filter((x) => x.status === 'OPEN').length;
    const filtered = unified.filter((x) => {
        if (kindFilter && x.kind !== kindFilter) return false;
        if (statusFilter === 'OPEN' && x.status !== 'OPEN') return false;
        if (statusFilter === 'CLOSED' && x.status === 'OPEN') return false;
        if (term) {
            const hay = `${x.title || ''} ${x.category || ''} ${x.reason || ''} ${x.reporterName || ''} ${x.targetUserName || ''} ${x.targetUserHandle || ''} ${x.messageBody || ''}`.toLocaleLowerCase('vi');
            if (!hay.includes(term)) return false;
        }
        return true;
    });

    const paged = paginateArray(filtered, q, 20);
    paged.meta.openCount = openCount;
    return { __page: paged };
}

export async function listUserReports({ d, q }) {
    const status = q.get('status');
    const conds = [];
    const params = [];
    if (status) {
        conds.push('r.status=?');
        params.push(status);
    }
    const where = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
    const rows = await d.all(
        `SELECT r.*,ru.display_name AS reporter_name,tu.display_name AS target_name,tu.username AS target_username FROM user_reports r JOIN users ru ON ru.id=r.reporter_id JOIN users tu ON tu.id=r.target_user_id${where} ORDER BY r.created_at DESC LIMIT 100`,
        ...params
    );
    return rows;
}

export async function resolveUserReport({ d, u, b, p, requestId }) {
    const x = need(await d.get('SELECT * FROM user_reports WHERE id=?', uuid(p.rid)));
    if (x.status !== 'OPEN') conflict();
    const action = choice(b.action, ['VERIFY', 'DISMISS']);
    const nextStatus = action === 'VERIFY' ? 'VERIFIED' : 'DISMISSED';
    const r = reason(b);
    await d.run(
        'UPDATE user_reports SET status=?,resolution=?,resolved_by=?,resolved_at=? WHERE id=?',
        nextStatus,
        r,
        u.id,
        now(),
        x.id
    );
    await audit(d, u, action, 'USER_REPORT', x.id, r, requestId);
    return { ok: true, status: nextStatus };
}
