import { id, now } from '../../database/connection.mjs';

async function audit(d, u, action, target, tid, r, requestId) {
    await d.run(
        'INSERT INTO audit_logs(id,actor_id,action,target_type,target_id,reason,metadata,request_id,created_at) VALUES(?,?,?,?,?,?,?,?,?)',
        id(),
        u.id,
        action,
        target,
        tid,
        r || null,
        '{}',
        requestId,
        now()
    );
}

export { audit };
