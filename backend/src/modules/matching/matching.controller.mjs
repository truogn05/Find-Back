import { id } from '../../database/connection.mjs';
import { fail, uuid, choice, rate } from '../../middlewares/security.mjs';
import { MODEL, vector, score, similarity } from './scoring.mjs';
import { conflict, need } from '../common/errors.mjs';
import { selectPost, getPost } from '../posts/posts.repository.mjs';
import { owner, active, postViews, filterPosts } from '../posts/posts.service.mjs';
import { vectors, matches } from './matching.service.mjs';

const MIN_IMAGE_SEARCH_SCORE = 0.75;

export async function updateEmbedding({ d, u, b, p }) {
    const x = await getPost(d, p.pid);
    owner(x, u);
    if (!['OPEN', 'PENDING', 'REJECTED'].includes(x.status) || (await active(d, x.id))) conflict();
    const img = need(
        await d.get('SELECT * FROM post_images WHERE id=? AND post_id=?', uuid(p.iid), x.id)
    );
    if (img.embedding) conflict('Ảnh đã có đặc trưng.');
    const v = vector(b);
    if (!v) fail(422, 'INVALID_EMBEDDING', 'Thiếu vector ảnh.');
    await d.run(
        'UPDATE post_images SET embedding=?,model_version=? WHERE id=?',
        JSON.stringify(v),
        MODEL,
        img.id
    );
    await matches(d, x, u, true);
    return { ok: true };
}

export async function getMatches({ d, u, p }) {
    const x = await getPost(d, p.pid);
    owner(x, u);
    return matches(d, x, u);
}

export async function searchImage({ d, u, b }) {
    rate('search:' + u.id, 20, 60000);
    const v = vector(b);
    if (!v) fail(422, 'INVALID_EMBEDDING', 'Thiếu vector ảnh.');
    const rawType = typeof b.type === 'string' ? b.type.trim().toUpperCase() : '';
    const type = !rawType || rawType === 'ALL' ? null : choice(rawType, ['LOST', 'FOUND']);
    const filters = new URLSearchParams(
        Object.entries(b.filters || {}).filter(
            ([k, val]) =>
                ['categoryId', 'areaId', 'ward', 'from', 'to', 'hasReward'].includes(k) &&
                typeof val === 'string'
        )
    );
    const typeClause = type ? ' AND p.type=?' : '';
    const queryParams = type ? [type, u.id] : [u.id];
    const rows = filterPosts(
        await d.all(
            selectPost +
                ` WHERE p.status='OPEN'${typeClause} AND p.author_id<>? ORDER BY p.created_at DESC,p.id ASC`,
            ...queryParams
        ),
        filters
    );
    const scored = [];
    for (const x of rows) {
        const vv = await vectors(d, x.id);
        if (!vv.length) continue;
        const best = Math.max(...vv.map((y) => similarity(v, y)));
        if (best > MIN_IMAGE_SEARCH_SCORE) {
            scored.push({ score: best, row: x });
        }
    }
    const top = scored.sort((a, b) => b.score - a.score).slice(0, 48);
    const views = await postViews(
        d,
        top.map((x) => x.row),
        u
    );
    return top.map((x, idx) => ({ score: x.score, post: views[idx] }));
}
