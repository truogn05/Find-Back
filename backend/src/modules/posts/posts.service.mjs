import { id, now, dbInfo } from '../../database/connection.mjs';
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
function formatPostView(p, u, imgs, location, extra = {}) {
    const hideContact = Boolean(p.hide_contact);
    const canSeeContact = !hideContact || u?.id === p.author_id || u?.role === 'ADMIN';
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
        zone: p.zone || null,
        ward: p.ward || null,
        locationDetail: p.location_detail || null,
        hasReward: p.type === 'LOST' ? Boolean(p.has_reward) : false,
        hideContact,
        contactName: canSeeContact ? p.contact_name || null : null,
        contactPhone: canSeeContact ? p.contact_phone || null : null,
        contactNote: canSeeContact ? p.contact_note || null : null,
        viewCount: Number(p.view_count || 0),
        eventAt: p.event_at,
        createdAt: p.created_at,
        version: p.version,
        images: imgs.map((i) => ({
            id: i.id,
            hasEmbedding: !!i.model_version,
            url: `/api/v1/posts/${p.id}/images/${i.id}`,
            thumbUrl: `/api/v1/posts/${p.id}/images/${i.id}?size=thumb`,
        })),
        ...extra,
        ...(u?.id === p.author_id || u?.role === 'ADMIN'
            ? { moderationReason: p.moderation_reason, closeReason: p.close_reason }
            : {}),
    };
}
async function postView(d, p, u, { detailed = false } = {}) {
    const [imgs, location] = await Promise.all([
        d.all(
            'SELECT id,sort_order,model_version FROM post_images WHERE post_id=? ORDER BY sort_order',
            p.id
        ),
        d.get('SELECT * FROM post_locations WHERE post_id=?', p.id),
    ]);
    let extra = {};
    if (detailed) {
        const [unameRow, presence, postCountRow, handoverCountRow, savedRow] = await Promise.all([
            !p.author_username
                ? d.get('SELECT username FROM user_usernames WHERE user_id=?', p.author_id)
                : null,
            d.get('SELECT seen_at FROM presence WHERE user_id=?', p.author_id),
            d.get(
                "SELECT COUNT(*) AS n FROM posts WHERE author_id=? AND status IN ('OPEN','RESERVED','RESOLVED')",
                p.author_id
            ),
            d.get(
                "SELECT COUNT(*) AS n FROM claims WHERE status='COMPLETED' AND (finder_id=? OR claimant_id=?)",
                p.author_id,
                p.author_id
            ),
            u
                ? d.get(
                      'SELECT post_id FROM saved_posts WHERE user_id=? AND post_id=?',
                      u.id,
                      p.id
                  )
                : null,
        ]);
        extra = {
            authorUsername: p.author_username || unameRow?.username || null,
            authorPhone: p.hide_contact ? null : p.author_phone || null,
            authorAvatar: p.author_avatar || '',
            authorCreatedAt: p.author_created_at || null,
            authorVerified: Boolean(p.author_verified || p.author_phone_verified),
            authorOnline: !!presence && Date.now() - Date.parse(presence.seen_at) < 35000,
            authorStats: {
                postsCount: Number(postCountRow?.n || 0),
                completedHandovers: Number(handoverCountRow?.n || 0),
            },
            isSaved: Boolean(savedRow),
        };
    }
    return formatPostView(p, u, imgs, location, extra);
}
async function postViews(d, rows, u) {
    if (!rows.length) return [];
    const ids = rows.map((r) => r.id);
    const ph = ids.map(() => '?').join(',');
    const [allImgs, allLocations] = await Promise.all([
        d.all(
            `SELECT post_id,id,sort_order,model_version FROM post_images WHERE post_id IN (${ph}) ORDER BY sort_order`,
            ...ids
        ),
        d.all(`SELECT * FROM post_locations WHERE post_id IN (${ph})`, ...ids),
    ]);
    const imgsByPost = new Map();
    for (const img of allImgs) {
        let list = imgsByPost.get(img.post_id);
        if (!list) {
            list = [];
            imgsByPost.set(img.post_id, list);
        }
        list.push(img);
    }
    const locByPost = new Map();
    for (const loc of allLocations) {
        locByPost.set(loc.post_id, loc);
    }
    return rows.map((p) =>
        formatPostView(p, u, imgsByPost.get(p.id) || [], locByPost.get(p.id) || null)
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
function filterPosts(rows, q) {
    const keyword = (q.get('q') || '').trim().toLocaleLowerCase('vi');
    return rows.filter(
        (p) =>
            (!q.get('type') || p.type === q.get('type')) &&
            (!q.get('status') || p.status === q.get('status')) &&
            (!q.get('categoryId') || p.category_id === q.get('categoryId')) &&
            (!q.get('areaId') || p.area_id === q.get('areaId')) &&
            (!q.get('ward') || p.ward === q.get('ward')) &&
            (q.get('hasReward') !== '1' || Boolean(p.has_reward)) &&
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
function postFiltersSql(q, mode, u) {
    const conds = [];
    const params = [];
    if (mode === 'own') {
        conds.push('p.author_id=?');
        params.push(u.id);
    } else if (mode !== 'admin') {
        conds.push("p.status IN ('OPEN','RESERVED')");
    }
    const type = q.get('type');
    if (type) {
        conds.push('p.type=?');
        params.push(type);
    }
    const status = q.get('status');
    if (status) {
        conds.push('p.status=?');
        params.push(status);
    }
    const categoryId = q.get('categoryId');
    if (categoryId) {
        conds.push('p.category_id=?');
        params.push(categoryId);
    }
    const categoryIdsRaw = q.get('categoryIds');
    if (categoryIdsRaw) {
        const ids = categoryIdsRaw
            .split(',')
            .map((x) => x.trim())
            .filter(Boolean);
        if (ids.length) {
            conds.push(`p.category_id IN (${ids.map(() => '?').join(',')})`);
            params.push(...ids);
        }
    }
    if (q.get('hasReward') === '1' || q.get('reward') === '1') {
        conds.push('p.has_reward=1');
    }
    const areaId = q.get('areaId');
    if (areaId) {
        conds.push('p.area_id=?');
        params.push(areaId);
    }
    const zone = q.get('zone');
    if (zone) {
        conds.push('a.zone=?');
        params.push(zone);
    }
    const ward = q.get('ward');
    if (ward) {
        conds.push('p.ward=?');
        params.push(ward);
    }
    const from = q.get('from');
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) {
        conds.push('p.event_at>=?');
        params.push(new Date(`${from}T00:00:00.000+07:00`).toISOString());
    }
    const to = q.get('to');
    if (to && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
        conds.push('p.event_at<=?');
        params.push(new Date(`${to}T23:59:59.999+07:00`).toISOString());
    }
    return { conds, params };
}
async function listPosts(d, u, q, mode) {
    const { conds, params } = postFiltersSql(q, mode, u);
    const keyword = (q.get('q') || '').trim().toLocaleLowerCase('vi');
    const locationQuery = (q.get('location') || '').trim().toLocaleLowerCase('vi');
    const sortParam = q.get('sort');
    const orderBy =
        sortParam === 'reward'
            ? ' ORDER BY p.has_reward DESC, p.created_at DESC, p.id ASC'
            : sortParam === 'oldest'
              ? ' ORDER BY p.created_at ASC, p.id ASC'
              : ' ORDER BY p.created_at DESC, p.id ASC';
    const limit = Math.min(50, Math.max(1, Math.floor(Number(q.get('limit')) || 24)));
    const pageNum = Math.max(1, Math.floor(Number(q.get('page')) || 1));
    const isPg = dbInfo().isPg;

    if ((keyword || locationQuery) && !isPg) {
        const where = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
        const rows = await d.all(selectPost + where + orderBy, ...params);
        const filtered = rows.filter((p) => {
            if (
                keyword &&
                !`${p.title} ${p.description} ${p.category_name || ''} ${p.area_name || ''} ${p.ward || ''} ${p.location_detail || ''}`
                    .toLocaleLowerCase('vi')
                    .includes(keyword)
            )
                return false;
            if (
                locationQuery &&
                !`${p.area_name || ''} ${p.ward || ''} ${p.location_detail || ''}`
                    .toLocaleLowerCase('vi')
                    .includes(locationQuery)
            )
                return false;
            return true;
        });
        const total = filtered.length;
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const safePage = Math.min(pageNum, totalPages);
        let out;
        if (q.get('cursor')) {
            out = page(filtered, q);
            out.meta = {
                ...out.meta,
                page: 1,
                limit,
                total,
                totalPages,
            };
        } else {
            const start = (safePage - 1) * limit;
            const slice = filtered.slice(start, start + limit);
            out = {
                data: slice,
                meta: {
                    page: safePage,
                    limit,
                    total,
                    totalPages,
                    nextCursor: start + limit < total ? slice.at(-1)?.id || null : null,
                },
            };
        }
        out.data = await postViews(d, out.data, u);
        return { __page: out };
    }

    if (keyword && isPg) {
        conds.push(
            "(LOWER(p.title) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(c.name) LIKE ? OR LOWER(a.name) LIKE ? OR LOWER(COALESCE(p.ward, '')) LIKE ? OR LOWER(COALESCE(p.location_detail, '')) LIKE ?)"
        );
        const pat = `%${keyword}%`;
        params.push(pat, pat, pat, pat, pat, pat);
    }
    if (locationQuery && isPg) {
        conds.push(
            "(LOWER(a.name) LIKE ? OR LOWER(COALESCE(p.ward, '')) LIKE ? OR LOWER(COALESCE(p.location_detail, '')) LIKE ?)"
        );
        const pat = `%${locationQuery}%`;
        params.push(pat, pat, pat);
    }

    const baseWhere = conds.length ? ' WHERE ' + conds.join(' AND ') : '';
    const countQuery =
        'SELECT COUNT(*) AS n FROM posts p JOIN categories c ON c.id=p.category_id JOIN areas a ON a.id=p.area_id' +
        baseWhere;
    const pageConds = [...conds];
    const pageParams = [...params];
    const cursorId = q.get('cursor');
    let totalRow;
    let rows;
    if (cursorId) {
        const [cnt, cur] = await Promise.all([
            d.get(countQuery, ...params),
            d.get('SELECT id,created_at FROM posts WHERE id=?', cursorId),
        ]);
        totalRow = cnt;
        if (cur) {
            pageConds.push('(p.created_at<? OR (p.created_at=? AND p.id>?))');
            pageParams.push(cur.created_at, cur.created_at, cur.id);
        }
        const pageWhere = pageConds.length ? ' WHERE ' + pageConds.join(' AND ') : '';
        rows = await d.all(
            selectPost + pageWhere + orderBy + ' LIMIT ?',
            ...pageParams,
            limit + 1
        );
        const total = Number(totalRow.n);
        const totalPages = Math.max(1, Math.ceil(total / limit));
        const hasMore = rows.length > limit;
        const slice = hasMore ? rows.slice(0, limit) : rows;
        const data = await postViews(d, slice, u);
        return {
            __page: {
                data,
                meta: {
                    page: 1,
                    limit,
                    total,
                    totalPages,
                    nextCursor: hasMore ? slice.at(-1)?.id || null : null,
                },
            },
        };
    }

    totalRow = await d.get(countQuery, ...params);
    const total = Number(totalRow.n);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const safePage = Math.min(pageNum, totalPages);
    const offset = (safePage - 1) * limit;
    const pageWhere = pageConds.length ? ' WHERE ' + pageConds.join(' AND ') : '';
    rows = await d.all(
        selectPost + pageWhere + orderBy + ' LIMIT ? OFFSET ?',
        ...pageParams,
        limit,
        offset
    );
    const data = await postViews(d, rows, u);
    return {
        __page: {
            data,
            meta: {
                page: safePage,
                limit,
                total,
                totalPages,
                nextCursor: offset + rows.length < total ? rows.at(-1)?.id || null : null,
            },
        },
    };
}

async function queueCleanupKey(d, storageKey) {
    if (!storageKey) return;
    await d.run(
        'INSERT INTO cleanup_jobs(id,storage_key,next_attempt_at) VALUES(?,?,?) ON CONFLICT(storage_key) DO NOTHING',
        id(),
        storageKey,
        now()
    );
}

async function deletePostCascade(d, pid) {
    const imgs = await d.all('SELECT storage_key FROM post_images WHERE post_id=?', pid);
    for (const img of imgs) await queueCleanupKey(d, img.storage_key);
    await d.run('DELETE FROM post_images WHERE post_id=?', pid);

    const convs = await d.all('SELECT id FROM conversations WHERE post_id=?', pid);
    for (const c of convs) {
        const msgs = await d.all(
            'SELECT id, storage_key FROM chat_messages WHERE conversation_id=?',
            c.id
        );
        for (const m of msgs) {
            await d.run('DELETE FROM chat_reports WHERE message_id=?', m.id);
            await queueCleanupKey(d, m.storage_key);
        }
        await d.run('UPDATE chat_messages SET reply_id=NULL WHERE conversation_id=?', c.id);
        await d.run('DELETE FROM chat_messages WHERE conversation_id=?', c.id);
        await d.run('DELETE FROM conversation_members WHERE conversation_id=?', c.id);
        await d.run('DELETE FROM conversations WHERE id=?', c.id);
    }

    const foundClaims = await d.all('SELECT id, status FROM claims WHERE found_post_id=?', pid);
    if (foundClaims.some((c) => c.status === 'COMPLETED')) {
        conflict('Không thể xóa tin đã hoàn tất bàn giao.');
    }
    for (const cl of foundClaims) {
        await d.run(
            'DELETE FROM reports WHERE message_id IN (SELECT id FROM messages WHERE claim_id=?)',
            cl.id
        );
        await d.run('DELETE FROM messages WHERE claim_id=?', cl.id);
        await d.run('DELETE FROM disputes WHERE claim_id=?', cl.id);
        await d.run('DELETE FROM appointments WHERE claim_id=?', cl.id);
        await d.run('DELETE FROM handover_codes WHERE claim_id=?', cl.id);
        await d.run('DELETE FROM reviews WHERE claim_id=?', cl.id);
    }
    await d.run('DELETE FROM claims WHERE found_post_id=?', pid);
    await d.run('UPDATE claims SET lost_post_id=NULL WHERE lost_post_id=?', pid);

    await d.run('DELETE FROM saved_posts WHERE post_id=?', pid);
    await d.run('DELETE FROM post_locations WHERE post_id=?', pid);
    await d.run('DELETE FROM center_items WHERE post_id=?', pid);
    await d.run('DELETE FROM reports WHERE post_id=?', pid);
    await d.run('DELETE FROM posts WHERE id=?', pid);
}

export {
    ACTIVE,
    publicStatuses,
    visible,
    owner,
    version,
    active,
    postView,
    postViews,
    statePost,
    filterPosts,
    addImages,
    listPosts,
    deletePostCascade,
};
