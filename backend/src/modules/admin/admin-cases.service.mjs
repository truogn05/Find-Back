import { id, now } from '../../database/connection.mjs';
import { fail, uuid, choice } from '../../middlewares/security.mjs';
import { notfound, conflict, need, reason } from '../common/errors.mjs';
import { getPost } from '../posts/posts.repository.mjs';
import { visible, postView, statePost } from '../posts/posts.service.mjs';
import { audit } from './audit.service.mjs';
import { stateClaim, getClaim, claimView } from '../claims/claims.service.mjs';

export function paginateArray(items, q, defaultLimit = 20) {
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

export async function createReportRecord({ d, u, b }) {
    if (!!b.postId === !!b.messageId)
        fail(422, 'INVALID_FIELD', 'Chọn đúng một đối tượng báo cáo.');
    if (b.postId) {
        const x = await getPost(d, b.postId);
        if (!visible(x, u)) notfound();
    } else {
        const m = need(await d.get('SELECT * FROM messages WHERE id=?', uuid(b.messageId)));
        await getClaim(d, m.claim_id, u);
    }
    const col = b.postId ? 'post_id' : 'message_id';
    const val = b.postId || b.messageId;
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

export async function listCasesPage({ d, q }, table) {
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

export async function getCaseDetail({ d, u, p, requestId }, table) {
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

export async function resolveCaseRecord({ d, u, b, p, requestId }, table) {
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
