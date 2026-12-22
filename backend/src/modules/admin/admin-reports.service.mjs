import { now } from '../../database/connection.mjs';
import { uuid, choice } from '../../middlewares/security.mjs';
import { conflict, need, reason } from '../common/errors.mjs';
import { audit } from './audit.service.mjs';
import { paginateArray } from './admin-cases.service.mjs';
import { mapAccountAppeal } from './admin-appeals.service.mjs';

function mapUserReport(r) {
    return {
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
    };
}

function mapPostReport(r) {
    const isPost = Boolean(r.post_id);
    return {
        id: r.id,
        kind: 'POST_REPORT',
        title: isPost ? `Bài đăng: ${r.post_title || 'Tin đăng'}` : 'Tin nhắn trong yêu cầu nhận đồ',
        category: isPost ? 'Báo cáo bài đăng' : 'Báo cáo tin nhắn claim',
        reason: r.reason,
        reporterName: r.reporter_name,
        targetUserId: (isPost ? r.post_author_id : r.msg_sender_id) || null,
        targetUserName: (isPost ? r.post_author_name : r.msg_sender_name) || null,
        targetUserHandle: (isPost ? r.post_author_username : r.msg_sender_username) || null,
        targetUserStatus: (isPost ? r.post_author_status : r.msg_sender_status) || 'ACTIVE',
        targetUserRole: (isPost ? r.post_author_role : r.msg_sender_role) || 'USER',
        postId: r.post_id || null,
        postTitle: r.post_title || null,
        claimId: null,
        messageBody: r.msg_body || null,
        status: r.status,
        resolution: r.resolution || null,
        createdAt: r.created_at,
    };
}

function mapDispute(dp) {
    const f = dp.opened_by === dp.finder_id;
    return {
        id: dp.id,
        kind: 'DISPUTE',
        title: dp.post_title ? `Tranh chấp: ${dp.post_title}` : 'Tranh chấp bàn giao',
        category: 'Tranh chấp bàn giao',
        reason: dp.reason,
        reporterName: dp.reporter_name,
        targetUserId: (f ? dp.claimant_id : dp.finder_id) || null,
        targetUserName: (f ? dp.claimant_name : dp.finder_name) || null,
        targetUserHandle: (f ? dp.claimant_username : dp.finder_username) || null,
        targetUserStatus: (f ? dp.claimant_status : dp.finder_status) || 'ACTIVE',
        targetUserRole: (f ? dp.claimant_role : dp.finder_role) || 'USER',
        postId: dp.found_post_id || null,
        postTitle: dp.post_title || null,
        claimId: dp.claim_id,
        messageBody: null,
        status: dp.status,
        resolution: dp.resolution || null,
        createdAt: dp.created_at,
    };
}

function mapChatReport(cr) {
    return {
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
    };
}

export async function listAuditService({ d, q }) {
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
            if (a.created_at < new Date(`${from}T00:00:00.000+07:00`).toISOString()) return false;
        }
        if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
            if (a.created_at > new Date(`${to}T23:59:59.999+07:00`).toISOString()) return false;
        }
        if (term) {
            const hay =
                `${a.action || ''} ${a.reason || ''} ${a.target_type || ''} ${a.target_id || ''} ${a.actor_name || ''} ${a.actor_email || ''}`.toLocaleLowerCase(
                    'vi'
                );
            if (!hay.includes(term)) return false;
        }
        return true;
    });

    return { __page: paginateArray(filtered, q, 24) };
}

export async function listAllReportsService({ d, q }) {
    const kindFilter = q.get('kind') || '';
    const statusFilter = q.get('status') || '';
    const term = (q.get('q') || '').trim().toLocaleLowerCase('vi');

    const [userReports, postReports, disputes, chatReports, appeals] = await Promise.all([
        d.all(
            'SELECT r.*,ru.display_name AS reporter_name,tu.display_name AS target_name,tu.username AS target_username,tu.status AS target_status,tu.role AS target_role FROM user_reports r JOIN users ru ON ru.id=r.reporter_id JOIN users tu ON tu.id=r.target_user_id ORDER BY r.created_at DESC LIMIT 200'
        ),
        d.all(
            'SELECT r.*,ru.display_name AS reporter_name,p.title AS post_title,p.author_id AS post_author_id,pu.display_name AS post_author_name,pu.username AS post_author_username,pu.status AS post_author_status,pu.role AS post_author_role,m.sender_id AS msg_sender_id,m.body AS msg_body,mu.display_name AS msg_sender_name,mu.username AS msg_sender_username,mu.status AS msg_sender_status,mu.role AS msg_sender_role FROM reports r JOIN users ru ON ru.id=r.reporter_id LEFT JOIN posts p ON p.id=r.post_id LEFT JOIN users pu ON pu.id=p.author_id LEFT JOIN messages m ON m.id=r.message_id LEFT JOIN users mu ON mu.id=m.sender_id ORDER BY r.created_at DESC LIMIT 200'
        ),
        d.all(
            'SELECT dp.*,ou.display_name AS reporter_name,c.found_post_id,c.finder_id,c.claimant_id,p.title AS post_title,fu.display_name AS finder_name,fu.username AS finder_username,fu.status AS finder_status,fu.role AS finder_role,cu.display_name AS claimant_name,cu.username AS claimant_username,cu.status AS claimant_status,cu.role AS claimant_role FROM disputes dp JOIN users ou ON ou.id=dp.opened_by JOIN claims c ON c.id=dp.claim_id LEFT JOIN posts p ON p.id=c.found_post_id LEFT JOIN users fu ON fu.id=c.finder_id LEFT JOIN users cu ON cu.id=c.claimant_id ORDER BY dp.created_at DESC LIMIT 200'
        ),
        d.all(
            'SELECT cr.*,ru.display_name AS reporter_name,m.body AS message_body,m.sender_id AS target_user_id,tu.display_name AS target_name,tu.username AS target_username,tu.status AS target_status,tu.role AS target_role FROM chat_reports cr JOIN users ru ON ru.id=cr.reporter_id JOIN chat_messages m ON m.id=cr.message_id LEFT JOIN users tu ON tu.id=m.sender_id ORDER BY cr.created_at DESC LIMIT 200'
        ),
        d.all(
            'SELECT a.*,u.display_name AS user_name,u.username AS user_username,u.email AS user_email,u.status AS user_status,u.role AS user_role FROM account_appeals a JOIN users u ON u.id=a.user_id ORDER BY a.created_at DESC LIMIT 200'
        ),
    ]);

    const unified = [
        ...userReports.map(mapUserReport),
        ...postReports.map(mapPostReport),
        ...disputes.map(mapDispute),
        ...chatReports.map(mapChatReport),
        ...appeals.map(mapAccountAppeal),
    ].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));

    const openCount = unified.filter((x) => x.status === 'OPEN').length;
    const filtered = unified.filter((x) => {
        if (kindFilter && x.kind !== kindFilter) return false;
        if (statusFilter === 'OPEN' && x.status !== 'OPEN') return false;
        if (statusFilter === 'CLOSED' && x.status === 'OPEN') return false;
        if (term) {
            const hay =
                `${x.title || ''} ${x.category || ''} ${x.reason || ''} ${x.reporterName || ''} ${x.targetUserName || ''} ${x.targetUserHandle || ''} ${x.messageBody || ''}`.toLocaleLowerCase(
                    'vi'
                );
            if (!hay.includes(term)) return false;
        }
        return true;
    });

    const paged = paginateArray(filtered, q, 20);
    paged.meta.openCount = openCount;
    return { __page: paged };
}

export async function listUserReportsService({ d, q }) {
    const status = q.get('status');
    const conds = [];
    const params = [];
    if (status) {
        conds.push('r.status=?');
        params.push(status);
    }
    const where = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
    return d.all(
        `SELECT r.*,ru.display_name AS reporter_name,tu.display_name AS target_name,tu.username AS target_username FROM user_reports r JOIN users ru ON ru.id=r.reporter_id JOIN users tu ON tu.id=r.target_user_id${where} ORDER BY r.created_at DESC LIMIT 100`,
        ...params
    );
}

export async function resolveUserReportService({ d, u, b, p, requestId }) {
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
