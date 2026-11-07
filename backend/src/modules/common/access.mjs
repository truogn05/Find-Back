import { id, now } from '../../database/connection.mjs';
import { fail, uuid } from '../../middlewares/security.mjs';
export const requireRow = (value) => {
    if (!value) fail(404, 'NOT_FOUND', 'Không tìm thấy tài nguyên.');
    return value;
};
export const conflict = (message = 'Thao tác không hợp lệ ở trạng thái hiện tại.') =>
    fail(409, 'CONFLICT', message);
export const other = (row, uid) => (row.user_a === uid ? row.user_b : row.user_a);
export const limit = (q, max = 100) => Math.min(max, Math.max(1, Number(q.get('limit')) || 50));
export async function notice(d, uid, key, type, payload) {
    await d.run(
        'INSERT INTO notifications(id,user_id,event_key,type,payload,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,event_key) DO NOTHING',
        id(),
        uid,
        key,
        type,
        JSON.stringify(payload),
        now()
    );
}
export async function claimFor(d, cid, uid) {
    return requireRow(
        await d.get(
            'SELECT * FROM claims WHERE id=? AND (claimant_id=? OR finder_id=?)',
            uuid(cid),
            uid,
            uid
        )
    );
}
export async function postFor(d, pid, uid) {
    return requireRow(
        await d.get(
            "SELECT * FROM posts WHERE id=? AND (author_id=? OR status IN ('OPEN','RESERVED'))",
            uuid(pid),
            uid || ''
        )
    );
}
export async function settings(d, uid) {
    await d.run(
        'INSERT INTO account_settings(user_id) VALUES(?) ON CONFLICT(user_id) DO NOTHING',
        uid
    );
    return d.get('SELECT * FROM account_settings WHERE user_id=?', uid);
}
