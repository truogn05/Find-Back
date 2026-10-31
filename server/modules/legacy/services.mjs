import { id, now } from '../../db.mjs';
import { fail, text, uuid } from '../../security.mjs';
import { save, sanitize } from '../../storage.mjs';
import { MODEL, vector, score } from '../../ai.mjs';

const ACTIVE = "('SUBMITTED','ACCEPTED','DISPUTED')",
    publicStatuses = ['OPEN', 'RESERVED'];
const notfound = () => fail(404, 'NOT_FOUND', 'Không tìm thấy tài nguyên.');
const conflict = (m = 'Trạng thái đã thay đổi hoặc thao tác không hợp lệ.') =>
    fail(409, 'CONFLICT', m);
const need = (v) => {
    if (!v) notfound();
    return v;
};
const reason = (b) => text(b.reason, 10, 1000, 'Lý do');
const selectPost = `SELECT p.*,u.display_name AS author_name,c.name AS category_name,a.name AS area_name,a.zone FROM posts p JOIN users u ON u.id=p.author_id JOIN categories c ON c.id=p.category_id JOIN areas a ON a.id=p.area_id`;
async function getPost(d, pid) {
    return need(await d.get(selectPost + ' WHERE p.id=?', uuid(pid)));
}
function visible(p, u) {
    return publicStatuses.includes(p.status) || p.author_id === u?.id || u?.role === 'ADMIN';
}
function owner(p, u) {
    if (p.author_id !== u.id) notfound();
}
function version(p, b) {
    if (Number(b.version) !== p.version) conflict('Tin đã thay đổi. Hãy tải lại trang.');
}
async function active(d, pid) {
    return await d.get(
        `SELECT id FROM claims WHERE (found_post_id=? OR lost_post_id=?) AND status IN ${ACTIVE}`,
        pid,
        pid
    );
}
async function postView(d, p, u) {
    const imgs = await d.all(
        'SELECT id,sort_order,model_version FROM post_images WHERE post_id=? ORDER BY sort_order',
        p.id
    );
    const location = await d.get('SELECT * FROM post_locations WHERE post_id=?', p.id);
    return {
        location: location || null,
        id: p.id,
        authorId: p.author_id,
        authorName: p.author_name,
        type: p.type,
        status: p.status,
        title: p.title,
        description: p.description,
        categoryId: p.category_id,
        categoryName: p.category_name,
        areaId: p.area_id,
        areaName: p.area_name,
        eventAt: p.event_at,
        createdAt: p.created_at,
        version: p.version,
        images: imgs.map((i) => ({
            id: i.id,
            hasEmbedding: !!i.model_version,
            url: `/api/v1/posts/${p.id}/images/${i.id}`,
        })),
        ...(u?.id === p.author_id || u?.role === 'ADMIN'
            ? { moderationReason: p.moderation_reason, closeReason: p.close_reason }
            : {}),
    };
}
async function notice(d, user, key, type, payload) {
    await d.run(
        'INSERT INTO notifications(id,user_id,event_key,type,payload,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,event_key) DO NOTHING',
        id(),
        user,
        key,
        type,
        JSON.stringify(payload),
        now()
    );
}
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
async function statePost(d, pid, state) {
    await d.run(
        'UPDATE posts SET status=?,version=version+1,updated_at=? WHERE id=?',
        state,
        now(),
        pid
    );
}
async function stateClaim(d, c, state, r = null) {
    await d.run(
        'UPDATE claims SET status=?,decision_reason=?,updated_at=? WHERE id=?',
        state,
        r,
        now(),
        c.id
    );
    for (const uid of [c.claimant_id, c.finder_id])
        await notice(
            d,
            uid,
            `claim:${c.id}:${state}:${state === 'ACCEPTED' ? id() : ''}`,
            `CLAIM_${state}`,
            { claimId: c.id }
        );
}
async function cancelOthers(d, c) {
    const others = await d.all(
        "SELECT * FROM claims WHERE status='SUBMITTED' AND id<>? AND (found_post_id=? OR lost_post_id=?)",
        c.id,
        c.found_post_id,
        c.lost_post_id || ''
    );
    for (const x of others)
        await stateClaim(d, x, 'CANCELLED', 'Đồ vật liên quan đã được giữ chỗ.');
}
async function getClaim(d, cid, u) {
    const c = need(await d.get('SELECT * FROM claims WHERE id=?', uuid(cid)));
    if (![c.finder_id, c.claimant_id].includes(u.id)) notfound();
    return c;
}
const participantSide = (c, u) => (u.id === c.finder_id ? 'finder' : 'claimant');
async function claimView(d, c) {
    const found = await d.get('SELECT title FROM posts WHERE id=?', c.found_post_id);
    const lost = c.lost_post_id
        ? await d.get('SELECT title FROM posts WHERE id=?', c.lost_post_id)
        : null;
    const a = await d.get('SELECT display_name FROM users WHERE id=?', c.claimant_id);
    const f = await d.get('SELECT display_name FROM users WHERE id=?', c.finder_id);
    return {
        id: c.id,
        foundPostId: c.found_post_id,
        lostPostId: c.lost_post_id,
        foundTitle: found?.title,
        lostTitle: lost?.title,
        claimantId: c.claimant_id,
        finderId: c.finder_id,
        claimantName: a?.display_name,
        finderName: f?.display_name,
        evidence: c.evidence,
        status: c.status,
        decisionReason: c.decision_reason,
        finderConfirmedAt: c.finder_confirmed_at,
        claimantConfirmedAt: c.claimant_confirmed_at,
        finderCancelAt: c.finder_cancel_at,
        claimantCancelAt: c.claimant_cancel_at,
        createdAt: c.created_at,
    };
}
async function vectors(d, p) {
    return (
        await d.all(
            'SELECT embedding FROM post_images WHERE post_id=? AND model_version=?',
            p,
            MODEL
        )
    ).map((x) => JSON.parse(x.embedding));
}
async function matches(d, p, u, notify = false) {
    if (p.status !== 'OPEN') return { ai: [], metadata: [] };
    const va = await vectors(d, p.id);
    p.location = await d.get('SELECT * FROM post_locations WHERE post_id=?', p.id);
    const candidates = await d.all(
        selectPost +
            " WHERE p.status='OPEN' AND p.type<>? AND p.author_id<>? AND p.event_at BETWEEN ? AND ?",
        p.type,
        p.author_id,
        new Date(Date.parse(p.event_at) - 2592000000).toISOString(),
        new Date(Date.parse(p.event_at) + 2592000000).toISOString()
    );
    const all = [];
    for (const b of candidates) {
        b.location = await d.get('SELECT * FROM post_locations WHERE post_id=?', b.id);
        const s = score(p, b, va, await vectors(d, b.id));
        if (s) all.push({ b, ...s });
    }
    all.sort(
        (a, b) =>
            b.score - a.score ||
            b.b.created_at.localeCompare(a.b.created_at) ||
            a.b.id.localeCompare(b.b.id)
    );
    const result = { ai: [], metadata: [] };
    for (const method of ['AI', 'METADATA'])
        for (const x of all.filter((x) => x.method === method).slice(0, 10)) {
            const { b, ...s } = x;
            result[method === 'AI' ? 'ai' : 'metadata'].push({
                ...s,
                post: await postView(d, b, u),
            });
            if (
                notify &&
                method === 'AI' &&
                s.score >= 0.8 &&
                s.visual >= 0.8 &&
                process.env.ENABLE_AI_ALERTS === '1'
            ) {
                const lost = p.type === 'LOST' ? p : b,
                    found = p.type === 'FOUND' ? p : b;
                for (const x of [lost, found])
                    await notice(d, x.author_id, `match:${lost.id}:${found.id}:${MODEL}`, 'MATCH', {
                        postId: x.id,
                    });
            }
        }
    return result;
}
function page(items, q) {
    const limit = Math.min(50, Math.max(1, Math.floor(Number(q.get('limit')) || 12)));
    const index = q.get('cursor') ? items.findIndex((x) => x.id === q.get('cursor')) + 1 : 0;
    const data = items.slice(index, index + limit);
    return {
        data,
        meta: {
            nextCursor: index + limit < items.length ? data.at(-1)?.id : null,
            total: items.length,
        },
    };
}
function filterPosts(rows, q) {
    const keyword = (q.get('q') || '').trim().toLocaleLowerCase('vi');
    return rows.filter(
        (p) =>
            (!q.get('type') || p.type === q.get('type')) &&
            (!q.get('status') || p.status === q.get('status')) &&
            (!q.get('categoryId') || p.category_id === q.get('categoryId')) &&
            (!q.get('areaId') || p.area_id === q.get('areaId')) &&
            (!q.get('from') ||
                new Date(Date.parse(p.event_at) + 7 * 3600000).toISOString().slice(0, 10) >=
                    q.get('from')) &&
            (!q.get('to') ||
                new Date(Date.parse(p.event_at) + 7 * 3600000).toISOString().slice(0, 10) <=
                    q.get('to')) &&
            (!keyword || `${p.title} ${p.description}`.toLocaleLowerCase('vi').includes(keyword))
    );
}
async function fields(d, b) {
    const title = text(b.title, 5, 120, 'Tiêu đề'),
        description = text(b.description, 10, 2000, 'Mô tả'),
        category = uuid(b.categoryId),
        area = uuid(b.areaId);
    if (
        !(await d.get('SELECT id FROM categories WHERE id=? AND active=1', category)) ||
        !(await d.get('SELECT id FROM areas WHERE id=? AND active=1', area))
    )
        fail(422, 'INVALID_FIELD', 'Danh mục hoặc khu vực không tồn tại.');
    if (typeof b.eventAt !== 'string' || !b.eventAt) fail(422, 'INVALID_FIELD', 'Thiếu thời điểm.');
    const date = new Date(b.eventAt);
    if (!Number.isFinite(date.getTime()) || date.getTime() > Date.now() + 300000)
        fail(422, 'INVALID_FIELD', 'Thời điểm không hợp lệ.');
    return [title, description, category, area, date.toISOString()];
}
async function addImages(d, pid, files, features, offset, ctx) {
    if (!Array.isArray(features) || features.length !== files.length)
        fail(422, 'INVALID_FIELD', 'Dữ liệu đặc trưng ảnh không khớp.');
    for (let i = 0; i < files.length; i++) {
        const v = vector(features[i]);
        const clean = await sanitize(files[i]);
        const key = await save(clean);
        ctx.newKeys.push(key);
        await d.run(
            'INSERT INTO post_images(id,post_id,storage_key,mime,bytes,sort_order,embedding,model_version) VALUES(?,?,?,?,?,?,?,?)',
            id(),
            pid,
            key,
            'image/jpeg',
            clean.length,
            offset + i,
            v ? JSON.stringify(v) : null,
            v ? MODEL : null
        );
    }
}
async function listPosts(d, u, q, mode) {
    const where =
        mode === 'own'
            ? ' WHERE p.author_id=?'
            : mode === 'admin'
              ? ''
              : " WHERE p.status IN ('OPEN','RESERVED')";
    const rows = await d.all(
        selectPost + where + ' ORDER BY p.created_at DESC,p.id ASC',
        ...(mode === 'own' ? [u.id] : [])
    );
    const out = page(filterPosts(rows, q), q);
    out.data = await Promise.all(out.data.map((p) => postView(d, p, u)));
    return { __page: out };
}
export {
    ACTIVE,
    publicStatuses,
    notfound,
    conflict,
    need,
    reason,
    selectPost,
    getPost,
    visible,
    owner,
    version,
    active,
    postView,
    notice,
    audit,
    statePost,
    stateClaim,
    cancelOthers,
    getClaim,
    participantSide,
    claimView,
    vectors,
    matches,
    page,
    filterPosts,
    fields,
    addImages,
    listPosts,
};
