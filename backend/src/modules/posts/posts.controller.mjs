import { id, now } from '../../database/connection.mjs';
import { getWardsForProvince } from '../../database/vn-admin.mjs';
import { fail, uuid, choice, rate } from '../../middlewares/security.mjs';
import { load, loadThumb } from '../../integrations/storage/images.mjs';
import { setLocation } from '../geolocation/geolocation.service.mjs';
import { notfound, conflict, need, reason } from '../common/errors.mjs';
import { getPost, selectPost } from './posts.repository.mjs';
import {
    visible,
    publicStatuses,
    owner,
    version,
    active,
    postView,
    postViews,
    statePost,
    addImages,
    listPosts,
} from './posts.service.mjs';
import { notice } from '../notifications/notification.service.mjs';
import { audit } from '../admin/audit.service.mjs';
import { stateClaim } from '../claims/claims.service.mjs';
import { matches } from '../matching/matching.service.mjs';
import { fields } from './posts.validator.mjs';

const CATALOG_TTL_MS = 3600000;
let categoriesCache = null;
let areasCache = null;
const wardsCache = new Map();

export async function listCategories({ d, res }) {
    res?.setHeader('Cache-Control', 'public, max-age=3600');
    if (categoriesCache && categoriesCache.expiresAt > Date.now()) {
        return categoriesCache.data;
    }
    const data = await d.all('SELECT id,name FROM categories WHERE active=1 ORDER BY name');
    categoriesCache = { data, expiresAt: Date.now() + CATALOG_TTL_MS };
    return data;
}

export async function listAreas({ d, res }) {
    res?.setHeader('Cache-Control', 'public, max-age=3600');
    if (areasCache && areasCache.expiresAt > Date.now()) {
        return areasCache.data;
    }
    const data = await d.all('SELECT id,name,zone,code FROM areas WHERE active=1 ORDER BY zone,name');
    areasCache = { data, expiresAt: Date.now() + CATALOG_TTL_MS };
    return data;
}

export async function listAreaWards({ d, p, res }) {
    const aid = uuid(p.aid);
    const cached = wardsCache.get(aid);
    if (cached && cached.expiresAt > Date.now()) {
        res?.setHeader('Cache-Control', 'public, max-age=3600');
        return cached.data;
    }
    const area = need(await d.get('SELECT id,name,code FROM areas WHERE id=? AND active=1', aid));
    const data = getWardsForProvince({ code: area.code, name: area.name });
    wardsCache.set(aid, { data, expiresAt: Date.now() + CATALOG_TTL_MS });
    res?.setHeader('Cache-Control', 'public, max-age=3600');
    return data;
}

export const listPublicPosts = async ({ d, u, q }) => listPosts(d, u, q, 'public');

export const listOwnPosts = async ({ d, u, q }) => listPosts(d, u, q, 'own');

export const listModerationPosts = async ({ d, u, q }) => listPosts(d, u, q, 'admin');

export async function getPostDetail({ d, u, p }) {
    const post = await getPost(d, p.pid);
    if (!visible(post, u)) notfound();
    return postView(d, post, u, { detailed: true });
}

export async function incrementPostView({ d, u, p, ip }) {
    const post = await getPost(d, p.pid);
    if (!visible(post, u)) notfound();
    rate(`post-view:${ip || 'anon'}:${post.id}`, 10, 60000);
    await d.run('UPDATE posts SET view_count=view_count+1 WHERE id=?', post.id);
    return { ok: true };
}

export async function getRelatedPosts({ d, u, p }) {
    const post = await getPost(d, p.pid);
    if (!visible(post, u)) notfound();
    const rows = await d.all(
        `${selectPost} WHERE p.id<>? AND p.status IN ('OPEN','RESERVED') ORDER BY (CASE WHEN p.area_id=? AND p.category_id=? THEN 0 WHEN p.area_id=? THEN 1 WHEN p.category_id=? THEN 2 ELSE 3 END) ASC, p.created_at DESC LIMIT 4`,
        post.id,
        post.area_id,
        post.category_id,
        post.area_id,
        post.category_id
    );
    return postViews(d, rows, u);
}

export async function toggleSavePost({ d, u, p }) {
    const post = await getPost(d, p.pid);
    if (!visible(post, u)) notfound();
    const existing = await d.get(
        'SELECT post_id FROM saved_posts WHERE user_id=? AND post_id=?',
        u.id,
        post.id
    );
    if (existing) {
        await d.run('DELETE FROM saved_posts WHERE user_id=? AND post_id=?', u.id, post.id);
        return { saved: false };
    }
    await d.run(
        'INSERT INTO saved_posts(user_id,post_id,created_at) VALUES(?,?,?)',
        u.id,
        post.id,
        now()
    );
    return { saved: true };
}

export async function getPostImage({ d, u, p, q, req }) {
    const pid = uuid(p.pid);
    const iid = uuid(p.iid);
    const row = need(
        await d.get(
            'SELECT p.status, p.author_id, i.storage_key FROM posts p JOIN post_images i ON i.post_id=p.id WHERE p.id=? AND i.id=?',
            pid,
            iid
        )
    );
    if (!visible(row, u)) notfound();
    const isThumb = q.get('size') === 'thumb';
    const isPublic = publicStatuses.includes(row.status);
    const etag = `"${iid}-${isThumb ? 't' : 'f'}"`;
    const cacheControl = isPublic
        ? 'public, max-age=31536000, immutable'
        : 'private, max-age=600';
    const inm = req.headers['if-none-match'];
    if (inm && inm.split(',').some((t) => t.trim() === etag || t.trim() === `W/${etag}`)) {
        return { __notModified: true, __etag: etag, __cacheControl: cacheControl };
    }
    const bytes = isThumb ? await loadThumb(row.storage_key) : await load(row.storage_key);
    return {
        __image: bytes,
        __contentType: 'image/jpeg',
        __etag: etag,
        __cacheControl: cacheControl,
    };
}

export async function createPost(ctx) {
    const { d, u, b, files } = ctx;
    rate('post:' + u.id, 10, 3600000);
    const type = choice(b.type, ['LOST', 'FOUND']);
    if (files.length > 3 || (type === 'FOUND' && !files.length))
        fail(422, 'INVALID_FIELD', 'Tin nhặt được cần 1–3 ảnh, tin mất đồ tối đa 3 ảnh.');
    const vals = await fields(d, b, type),
        pid = id();
    await d.run(
        'INSERT INTO posts(id,author_id,type,status,title,description,category_id,area_id,event_at,ward,location_detail,has_reward,contact_name,contact_phone,contact_note,hide_contact,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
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
}

export async function updatePost(ctx) {
    const { d, u, b, p, files } = ctx;
    const old = await getPost(d, p.pid);
    owner(old, u);
    version(old, b);
    if (!['OPEN', 'PENDING', 'REJECTED'].includes(old.status) || (await active(d, old.id)))
        conflict();
    const vals = await fields(d, b, old.type);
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
        "UPDATE posts SET title=?,description=?,category_id=?,area_id=?,event_at=?,ward=?,location_detail=?,has_reward=?,contact_name=?,contact_phone=?,contact_note=?,hide_contact=?,status='PENDING',moderation_reason=NULL,version=version+1,updated_at=? WHERE id=?",
        ...vals,
        now(),
        old.id
    );
    await setLocation(d, old.id, b.location);
    return postView(d, await getPost(d, old.id), u);
}

export async function closePost({ d, u, b, p }) {
    const x = await getPost(d, p.pid);
    owner(x, u);
    version(x, b);
    if (!['OPEN', 'PENDING', 'REJECTED'].includes(x.status) || (await active(d, x.id))) conflict();
    await d.run('UPDATE posts SET close_reason=? WHERE id=?', reason(b), x.id);
    await statePost(d, x.id, 'CLOSED');
    return postView(d, await getPost(d, x.id), u);
}

export async function moderatePost({ d, u, b, p, requestId }) {
    const x = await getPost(d, p.pid);
    version(x, b);
    const action = choice(b.action, ['APPROVE', 'REJECT', 'HIDE']);
    const r = action === 'APPROVE' ? null : reason(b);
    if (action === 'HIDE') {
        if (!['OPEN', 'PENDING', 'REJECTED', 'CLOSED', 'RESOLVED'].includes(x.status)) conflict();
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
}
