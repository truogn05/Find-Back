import { id, now } from '../../db.mjs';
import { fail, uuid, choice, rate } from '../../security.mjs';
import { load } from '../../storage.mjs';
import { MODEL, vector, score, similarity } from '../../ai.mjs';
import { setLocation } from '../geo/service.mjs';

import {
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
    vectors,
    matches,
    filterPosts,
    fields,
    addImages,
    listPosts,
} from './services.mjs';
export function register(route) {
    route('GET', '/categories', 'public', async ({ d }) =>
        d.all('SELECT id,name FROM categories WHERE active=1 ORDER BY name')
    );
    route('GET', '/areas', 'public', async ({ d }) =>
        d.all('SELECT id,name,zone FROM areas WHERE active=1 ORDER BY name')
    );
    route('GET', '/posts', 'public', async ({ d, u, q }) => listPosts(d, u, q, 'public'));
    route('GET', '/me/posts', 'user', async ({ d, u, q }) => listPosts(d, u, q, 'own'));
    route('GET', '/admin/posts', 'admin', async ({ d, u, q }) => listPosts(d, u, q, 'admin'));
    route('GET', '/posts/:pid', 'public', async ({ d, u, p }) => {
        const post = await getPost(d, p.pid);
        if (!visible(post, u)) notfound();
        return postView(d, post, u);
    });
    route('GET', '/posts/:pid/images/:iid', 'public', async ({ d, u, p }) => {
        const post = await getPost(d, p.pid);
        if (!visible(post, u)) notfound();
        const img = need(
            await d.get(
                'SELECT storage_key FROM post_images WHERE id=? AND post_id=?',
                uuid(p.iid),
                post.id
            )
        );
        return { __image: await load(img.storage_key) };
    });
    route('POST', '/posts', 'user', async (ctx) => {
        const { d, u, b, files } = ctx;
        rate('post:' + u.id, 10, 3600000);
        const type = choice(b.type, ['LOST', 'FOUND']);
        if (files.length > 3 || (type === 'FOUND' && !files.length))
            fail(422, 'INVALID_FIELD', 'Tin nhặt được cần 1–3 ảnh, tin mất đồ tối đa 3 ảnh.');
        const vals = await fields(d, b),
            pid = id();
        await d.run(
            'INSERT INTO posts(id,author_id,type,status,title,description,category_id,area_id,event_at,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
            pid,
            u.id,
            type,
            'PENDING',
            ...vals,
            now(),
            now()
        );
        await addImages(d, pid, files, b.imageFeatures || [], 0, ctx);
        await setLocation(d, pid, b.location);
        return postView(d, await getPost(d, pid), u);
    });
    route('PATCH', '/posts/:pid', 'user', async (ctx) => {
        const { d, u, b, p, files } = ctx;
        const old = await getPost(d, p.pid);
        owner(old, u);
        version(old, b);
        if (!['OPEN', 'PENDING', 'REJECTED'].includes(old.status) || (await active(d, old.id)))
            conflict();
        const vals = await fields(d, b);
        const imgs = await d.all(
            'SELECT * FROM post_images WHERE post_id=? ORDER BY sort_order',
            old.id
        );
        const keep = b.keepImageIds || [];
        if (
            !Array.isArray(keep) ||
            new Set(keep).size !== keep.length ||
            keep.some((x) => !imgs.some((i) => i.id === x)) ||
            keep.length + files.length > 3 ||
            (old.type === 'FOUND' && !keep.length && !files.length)
        )
            fail(422, 'INVALID_FIELD', 'Danh sách ảnh không hợp lệ.');
        for (const img of imgs) {
            if (!keep.includes(img.id)) {
                await d.run('DELETE FROM post_images WHERE id=?', img.id);
                await d.run(
                    'INSERT INTO cleanup_jobs(id,storage_key,next_attempt_at) VALUES(?,?,?) ON CONFLICT(storage_key) DO NOTHING',
                    id(),
                    img.storage_key,
                    now()
                );
            }
        }
        const retained = imgs.filter((i) => keep.includes(i.id));
        for (let i = 0; i < retained.length; i++)
            await d.run('UPDATE post_images SET sort_order=? WHERE id=?', i, retained[i].id);
        await addImages(d, old.id, files, b.imageFeatures || [], retained.length, ctx);
        await d.run(
            "UPDATE posts SET title=?,description=?,category_id=?,area_id=?,event_at=?,status='PENDING',moderation_reason=NULL,version=version+1,updated_at=? WHERE id=?",
            ...vals,
            now(),
            old.id
        );
        await setLocation(d, old.id, b.location);
        return postView(d, await getPost(d, old.id), u);
    });
    route('POST', '/posts/:pid/close', 'user', async ({ d, u, b, p }) => {
        const x = await getPost(d, p.pid);
        owner(x, u);
        version(x, b);
        if (!['OPEN', 'PENDING', 'REJECTED'].includes(x.status) || (await active(d, x.id)))
            conflict();
        await d.run('UPDATE posts SET close_reason=? WHERE id=?', reason(b), x.id);
        await statePost(d, x.id, 'CLOSED');
        return postView(d, await getPost(d, x.id), u);
    });
    route('PUT', '/posts/:pid/images/:iid/embedding', 'user', async ({ d, u, b, p }) => {
        const x = await getPost(d, p.pid);
        owner(x, u);
        if (!['OPEN', 'PENDING', 'REJECTED'].includes(x.status) || (await active(d, x.id)))
            conflict();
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
    });
    route('GET', '/posts/:pid/matches', 'user', async ({ d, u, p }) => {
        const x = await getPost(d, p.pid);
        owner(x, u);
        return matches(d, x, u);
    });
    route('POST', '/search/image', 'user', async ({ d, u, b }) => {
        rate('search:' + u.id, 20, 60000);
        const v = vector(b);
        if (!v) fail(422, 'INVALID_EMBEDDING', 'Thiếu vector ảnh.');
        const type = choice(b.type, ['LOST', 'FOUND']);
        const filters = new URLSearchParams(
            Object.entries(b.filters || {}).filter(
                ([k, v]) =>
                    ['categoryId', 'areaId', 'from', 'to'].includes(k) && typeof v === 'string'
            )
        );
        const rows = filterPosts(
            await d.all(
                selectPost +
                    " WHERE p.status='OPEN' AND p.type=? AND p.author_id<>? ORDER BY p.created_at DESC,p.id ASC",
                type,
                u.id
            ),
            filters
        );
        const out = [];
        for (const x of rows) {
            const vv = await vectors(d, x.id);
            if (vv.length)
                out.push({
                    score: Math.max(...vv.map((y) => similarity(v, y))),
                    post: await postView(d, x, u),
                });
        }
        return out.sort((a, b) => b.score - a.score).slice(0, 20);
    });
    route('POST', '/admin/posts/:pid/moderate', 'admin', async ({ d, u, b, p, requestId }) => {
        const x = await getPost(d, p.pid);
        version(x, b);
        const action = choice(b.action, ['APPROVE', 'REJECT', 'HIDE']);
        const r = action === 'APPROVE' ? null : reason(b);
        if (action === 'HIDE') {
            if (!['OPEN', 'PENDING', 'REJECTED', 'CLOSED', 'RESOLVED'].includes(x.status))
                conflict();
            for (const c of await d.all(
                "SELECT * FROM claims WHERE status='SUBMITTED' AND (found_post_id=? OR lost_post_id=?)",
                x.id,
                x.id
            ))
                await stateClaim(d, c, 'CANCELLED', 'Tin liên quan bị ẩn.');
        } else if (x.status !== 'PENDING') conflict();
        const s = action === 'APPROVE' ? 'OPEN' : action === 'REJECT' ? 'REJECTED' : 'HIDDEN';
        await d.run('UPDATE posts SET moderation_reason=? WHERE id=?', r, x.id);
        await statePost(d, x.id, s);
        await audit(d, u, action, 'POST', x.id, r, requestId);
        await notice(d, x.author_id, `moderate:${x.id}:${x.version + 1}`, 'MODERATED', {
            postId: x.id,
        });
        const y = await getPost(d, x.id);
        if (s === 'OPEN') await matches(d, y, u, true);
        return postView(d, y, u);
    });
}
