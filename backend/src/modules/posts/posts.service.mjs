import { id, now } from '../../database/connection.mjs';
import { fail } from '../../middlewares/security.mjs';
import { notfound, conflict } from '../common/errors.mjs';
import { save, sanitize } from '../../integrations/storage/images.mjs';
import { MODEL, vector } from '../matching/scoring.mjs';
import { selectPost } from './posts.repository.mjs';
import { page } from '../common/pagination.mjs';

const ACTIVE = "('SUBMITTED','ACCEPTED','DISPUTED')",
    publicStatuses = ['OPEN', 'RESERVED'];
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
async function statePost(d, pid, state) {
    await d.run(
        'UPDATE posts SET status=?,version=version+1,updated_at=? WHERE id=?',
        state,
        now(),
        pid
    );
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
    visible,
    owner,
    version,
    active,
    postView,
    statePost,
    filterPosts,
    addImages,
    listPosts,
};
