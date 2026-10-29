import { id, now } from './db.mjs';
import {
    fail,
    text,
    uuid,
    choice,
    passwordHash,
    passwordOK,
    publicUser,
    session,
    refreshCookie,
    cookie,
    hash,
    authenticate,
    rate,
} from './security.mjs';
import { save, load, remove, sanitize } from './storage.mjs';
import { MODEL, vector, score, similarity } from './ai.mjs';
const routes = [];
const route = (method, path, auth, fn) => {
    const keys = [];
    const re = new RegExp(
        '^' + path.replace(/:([a-zA-Z]+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$'
    );
    routes.push({ method, re, keys, auth, fn });
};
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
    return {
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
route('GET', '/health', 'public', async () => ({ status: 'ok' }));
route('POST', '/auth/register', 'public', async ({ d, b, ip }) => {
    rate('register:' + ip, 5, 3600000);
    const email = text(b.email, 5, 254, 'Email').toLowerCase();
    if (!/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) fail(422, 'INVALID_FIELD', 'Email không hợp lệ.');
    const password = text(b.password, 8, 128, 'Mật khẩu'),
        name = text(b.displayName, 2, 80, 'Tên hiển thị');
    if (await d.get('SELECT id FROM users WHERE email=?', email))
        conflict('Email đã được sử dụng.');
    const uid = id();
    await d.run(
        'INSERT INTO users VALUES(?,?,?,?,?,?,?,?)',
        uid,
        email,
        passwordHash(password),
        name,
        'USER',
        'ACTIVE',
        now(),
        now()
    );
    return publicUser(await d.get('SELECT * FROM users WHERE id=?', uid));
});
route('POST', '/auth/login', 'public', async ({ d, b, req, ip, res }) => {
    const email = text(b.email, 1, 254, 'Email').toLowerCase(),
        pw = text(b.password, 1, 128, 'Mật khẩu');
    rate('login:' + ip + ':' + email, 5, 900000);
    const u = await d.get('SELECT * FROM users WHERE email=?', email);
    if (!u || !passwordOK(pw, u.password_hash) || u.status !== 'ACTIVE')
        fail(401, 'AUTH_FAILED', 'Email hoặc mật khẩu không đúng.');
    const s = await session(d, u);
    res.setHeader('Set-Cookie', cookie(s.token));
    return s.data;
});
route('POST', '/auth/refresh', 'public', async ({ d, req, res }) => {
    const s = await d.get('SELECT * FROM sessions WHERE token_hash=?', hash(refreshCookie(req)));
    if (!s || s.expires_at <= now()) fail(401, 'SESSION_EXPIRED', 'Phiên đăng nhập đã hết hạn.');
    if (s.revoked_at) {
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE family_id=? AND revoked_at IS NULL',
            now(),
            s.family_id
        );
        res.setHeader('Set-Cookie', cookie(''));
        return {
            __error: {
                status: 401,
                code: 'SESSION_REUSED',
                message: 'Phiên đã được sử dụng lại. Đăng nhập lại.',
            },
        };
    }
    const u = await d.get('SELECT * FROM users WHERE id=?', s.user_id);
    if (u.status !== 'ACTIVE') fail(401, 'SESSION_EXPIRED', 'Phiên đăng nhập không hợp lệ.');
    const n = await session(d, u, s.family_id);
    await d.run('UPDATE sessions SET revoked_at=?,replaced_by=? WHERE id=?', now(), n.sid, s.id);
    res.setHeader('Set-Cookie', cookie(n.token));
    return n.data;
});
route('POST', '/auth/logout', 'public', async ({ d, u, req, res }) => {
    const s = await d.get(
        'SELECT family_id FROM sessions WHERE token_hash=?',
        hash(refreshCookie(req))
    );
    const family = s?.family_id || u?.family_id;
    if (family)
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE family_id=? AND revoked_at IS NULL',
            now(),
            family
        );
    res.setHeader('Set-Cookie', cookie(''));
    return null;
});
route('GET', '/me', 'user', async ({ u }) => publicUser(u));
route('PATCH', '/me', 'user', async ({ d, u, b }) => {
    const n = text(b.displayName, 2, 80, 'Tên');
    await d.run('UPDATE users SET display_name=?,updated_at=? WHERE id=?', n, now(), u.id);
    return publicUser({ ...u, display_name: n });
});
route('GET', '/categories', 'public', async ({ d }) =>
    d.all('SELECT id,name FROM categories WHERE active=1 ORDER BY name')
);
route('GET', '/areas', 'public', async ({ d }) =>
    d.all('SELECT id,name,zone FROM areas WHERE active=1 ORDER BY name')
);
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
    return postView(d, await getPost(d, old.id), u);
});
route('POST', '/posts/:pid/close', 'user', async ({ d, u, b, p }) => {
    const x = await getPost(d, p.pid);
    owner(x, u);
    version(x, b);
    if (!['OPEN', 'PENDING', 'REJECTED'].includes(x.status) || (await active(d, x.id))) conflict();
    await d.run('UPDATE posts SET close_reason=? WHERE id=?', reason(b), x.id);
    await statePost(d, x.id, 'CLOSED');
    return postView(d, await getPost(d, x.id), u);
});
route('PUT', '/posts/:pid/images/:iid/embedding', 'user', async ({ d, u, b, p }) => {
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
            ([k, v]) => ['categoryId', 'areaId', 'from', 'to'].includes(k) && typeof v === 'string'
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
});
route('POST', '/claims', 'user', async ({ d, u, b }) => {
    rate('claim:' + u.id, 20, 3600000);
    const f = await getPost(d, b.foundPostId);
    if (f.type !== 'FOUND' || f.status !== 'OPEN' || f.author_id === u.id) conflict();
    let l = null;
    if (b.lostPostId) {
        l = await getPost(d, b.lostPostId);
        owner(l, u);
        if (l.type !== 'LOST' || l.status !== 'OPEN') conflict();
    }
    if (
        await d.get(
            `SELECT id FROM claims WHERE found_post_id=? AND claimant_id=? AND status IN ${ACTIVE}`,
            f.id,
            u.id
        )
    )
        conflict('Bạn đã gửi yêu cầu.');
    const cid = id();
    await d.run(
        'INSERT INTO claims(id,found_post_id,lost_post_id,claimant_id,finder_id,evidence,status,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)',
        cid,
        f.id,
        l?.id || null,
        u.id,
        f.author_id,
        text(b.evidence, 10, 2000, 'Dấu hiệu nhận biết'),
        'SUBMITTED',
        now(),
        now()
    );
    await notice(d, f.author_id, `claim:${cid}:new`, 'CLAIM_SUBMITTED', { claimId: cid });
    return claimView(d, await getClaim(d, cid, u));
});
route('GET', '/me/claims', 'user', async ({ d, u, q }) => {
    const rows = await d.all(
        'SELECT * FROM claims WHERE claimant_id=? OR finder_id=? ORDER BY created_at DESC,id ASC',
        u.id,
        u.id
    );
    const r = page(
        rows.filter(
            (c) =>
                (!q.get('status') || q.get('status') === c.status) &&
                (q.get('role') === 'finder'
                    ? c.finder_id === u.id
                    : q.get('role') === 'claimant'
                      ? c.claimant_id === u.id
                      : true)
        ),
        q
    );
    r.data = await Promise.all(r.data.map((c) => claimView(d, c)));
    return { __page: r };
});
route('GET', '/claims/:cid', 'user', async ({ d, u, p }) =>
    claimView(d, await getClaim(d, p.cid, u))
);
for (const action of ['accept', 'reject', 'withdraw', 'cancel-intent', 'confirm', 'dispute'])
    route('POST', '/claims/:cid/' + action, 'user', async ({ d, u, b, p }) => {
        const c = await getClaim(d, p.cid, u),
            side = participantSide(c, u);
        if (action === 'confirm' && c[side + '_confirmed_at']) return claimView(d, c);
        if (['accept', 'reject', 'withdraw'].includes(action)) {
            if (
                c.status !== 'SUBMITTED' ||
                (action === 'withdraw' ? side !== 'claimant' : side !== 'finder')
            )
                conflict();
            if (action === 'accept') {
                for (const pid of [c.found_post_id, c.lost_post_id].filter(Boolean)) {
                    const x = await getPost(d, pid);
                    if (x.status !== 'OPEN') conflict();
                    await statePost(d, pid, 'RESERVED');
                }
                await stateClaim(d, c, 'ACCEPTED');
                await cancelOthers(d, c);
            } else
                await stateClaim(
                    d,
                    c,
                    action === 'reject' ? 'REJECTED' : 'CANCELLED',
                    action === 'reject' ? reason(b) : 'Người yêu cầu đã rút.'
                );
        } else {
            if (c.status !== 'ACCEPTED') conflict();
            if (action === 'cancel-intent') {
                if (
                    typeof b.agree !== 'boolean' ||
                    c.finder_confirmed_at ||
                    c.claimant_confirmed_at
                )
                    conflict();
                if (!!c[side + '_cancel_at'] === b.agree) return claimView(d, c);
                await d.run(
                    `UPDATE claims SET ${side}_cancel_at=?,updated_at=? WHERE id=?`,
                    b.agree ? now() : null,
                    now(),
                    c.id
                );
                const n = await getClaim(d, c.id, u);
                if (n.finder_cancel_at && n.claimant_cancel_at) {
                    await stateClaim(d, n, 'CANCELLED', 'Hai bên đồng ý hủy.');
                    for (const pid of [c.found_post_id, c.lost_post_id].filter(Boolean))
                        await statePost(d, pid, 'OPEN');
                } else
                    await notice(
                        d,
                        side === 'finder' ? c.claimant_id : c.finder_id,
                        `cancel:${c.id}:${id()}`,
                        'CANCEL_INTENT',
                        { claimId: c.id }
                    );
            }
            if (action === 'confirm') {
                if (c.finder_cancel_at || c.claimant_cancel_at) conflict('Đang có ý định hủy.');
                await d.run(
                    `UPDATE claims SET ${side}_confirmed_at=?,updated_at=? WHERE id=?`,
                    now(),
                    now(),
                    c.id
                );
                await notice(
                    d,
                    side === 'finder' ? c.claimant_id : c.finder_id,
                    `confirm:${c.id}:${side}`,
                    'CONFIRMED',
                    { claimId: c.id }
                );
                const n = await getClaim(d, c.id, u);
                if (n.finder_confirmed_at && n.claimant_confirmed_at) {
                    await stateClaim(d, n, 'COMPLETED');
                    for (const pid of [c.found_post_id, c.lost_post_id].filter(Boolean))
                        await statePost(d, pid, 'RESOLVED');
                }
            }
            if (action === 'dispute') {
                const r = reason(b);
                await d.run(
                    'INSERT INTO disputes(id,claim_id,opened_by,reason,created_at) VALUES(?,?,?,?,?)',
                    id(),
                    c.id,
                    u.id,
                    r,
                    now()
                );
                await stateClaim(d, c, 'DISPUTED', r);
            }
        }
        return claimView(d, await getClaim(d, c.id, u));
    });
route('GET', '/claims/:cid/messages', 'user', async ({ d, u, p, q }) => {
    await getClaim(d, p.cid, u);
    const rows = await d.all(
        'SELECT m.*,u.display_name AS sender_name FROM messages m JOIN users u ON u.id=m.sender_id WHERE claim_id=? ORDER BY m.created_at DESC,m.id DESC',
        p.cid
    );
    const r = page(rows, q);
    return { __page: r };
});
route('POST', '/claims/:cid/messages', 'user', async ({ d, u, b, p }) => {
    rate('message:' + u.id, 30, 60000);
    const c = await getClaim(d, p.cid, u),
        mid = uuid(b.clientMsgId);
    const prev = await d.get(
        'SELECT * FROM messages WHERE claim_id=? AND sender_id=? AND client_msg_id=?',
        c.id,
        u.id,
        mid
    );
    if (prev) return prev;
    if (!['SUBMITTED', 'ACCEPTED', 'DISPUTED'].includes(c.status)) conflict();
    const msg = id();
    await d.run(
        'INSERT INTO messages VALUES(?,?,?,?,?,?)',
        msg,
        c.id,
        u.id,
        text(b.body, 1, 2000, 'Tin nhắn'),
        mid,
        now()
    );
    await notice(
        d,
        u.id === c.finder_id ? c.claimant_id : c.finder_id,
        `message:${msg}`,
        'MESSAGE',
        { claimId: c.id }
    );
    return await d.get('SELECT * FROM messages WHERE id=?', msg);
});
route('GET', '/notifications', 'user', async ({ d, u, q }) => {
    const r = page(
        (
            await d.all(
                'SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC,id DESC',
                u.id
            )
        )
            .filter((x) => q.get('unread') !== 'true' || !x.read_at)
            .map((x) => ({ ...x, payload: JSON.parse(x.payload) })),
        q
    );
    return { __page: r };
});
route('PATCH', '/notifications/:nid/read', 'user', async ({ d, u, p }) => {
    need(await d.get('SELECT id FROM notifications WHERE id=? AND user_id=?', uuid(p.nid), u.id));
    await d.run('UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE id=?', now(), p.nid);
    return { ok: true };
});
route('POST', '/notifications/read-all', 'user', async ({ d, u }) => {
    await d.run(
        'UPDATE notifications SET read_at=COALESCE(read_at,?) WHERE user_id=?',
        now(),
        u.id
    );
    return { ok: true };
});
route('POST', '/reports', 'user', async ({ d, u, b }) => {
    if (!!b.postId === !!b.messageId)
        fail(422, 'INVALID_FIELD', 'Chọn đúng một đối tượng báo cáo.');
    if (b.postId) {
        const x = await getPost(d, b.postId);
        if (!visible(x, u)) notfound();
    } else {
        const m = need(await d.get('SELECT * FROM messages WHERE id=?', uuid(b.messageId)));
        await getClaim(d, m.claim_id, u);
    }
    const col = b.postId ? 'post_id' : 'message_id',
        val = b.postId || b.messageId;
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
});
for (const table of ['reports', 'disputes']) {
    route('GET', '/admin/' + table, 'admin', async ({ d, q }) => ({
        __page: page(
            (await d.all(`SELECT * FROM ${table} ORDER BY created_at DESC,id DESC`)).filter(
                (x) => !q.get('status') || x.status === q.get('status')
            ),
            q
        ),
    }));
    route('GET', '/admin/' + table + '/:rid', 'admin', async ({ d, u, p, requestId }) => {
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
    });
    route(
        'POST',
        '/admin/' + table + '/:rid/resolve',
        'admin',
        async ({ d, u, b, p, requestId }) => {
            const x = need(await d.get(`SELECT * FROM ${table} WHERE id=?`, uuid(p.rid)));
            if (x.status !== 'OPEN') conflict();
            const r = reason(b);
            let s;
            if (table === 'reports') {
                s =
                    choice(b.action, ['DISMISS', 'ACTION']) === 'DISMISS'
                        ? 'DISMISSED'
                        : 'ACTIONED';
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
    );
}
route('GET', '/admin/users', 'admin', async ({ d, q }) => ({
    __page: page(
        (
            await d.all(
                'SELECT id,email,display_name,role,status,created_at FROM users ORDER BY created_at DESC,id DESC'
            )
        ).filter(
            (x) =>
                (!q.get('q') ||
                    x.email.includes(q.get('q')) ||
                    x.display_name.includes(q.get('q'))) &&
                (!q.get('status') || x.status === q.get('status'))
        ),
        q
    ),
}));
route('PATCH', '/admin/users/:uid/status', 'admin', async ({ d, u, b, p, requestId }) => {
    const x = need(await d.get('SELECT * FROM users WHERE id=?', uuid(p.uid)));
    if (x.role === 'ADMIN') conflict('Không thể khóa quản trị viên.');
    const s = choice(b.status, ['ACTIVE', 'LOCKED']),
        r = reason(b);
    await d.run('UPDATE users SET status=?,updated_at=? WHERE id=?', s, now(), x.id);
    if (s === 'LOCKED')
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',
            now(),
            x.id
        );
    await audit(d, u, s, 'USER', x.id, r, requestId);
    return { ok: true };
});
route('GET', '/admin/stats', 'admin', async ({ d }) => ({
    posts: await d.all('SELECT status,COUNT(*) AS count FROM posts GROUP BY status'),
    claims: await d.all('SELECT status,COUNT(*) AS count FROM claims GROUP BY status'),
    daily: await d.all(
        'SELECT substr(created_at,1,10) AS day,COUNT(*) AS count FROM posts GROUP BY substr(created_at,1,10) ORDER BY day DESC LIMIT 30'
    ),
    users: Number((await d.get('SELECT COUNT(*) AS count FROM users')).count),
}));
route('GET', '/admin/audit', 'admin', async ({ d, q }) => ({
    __page: page(await d.all('SELECT * FROM audit_logs ORDER BY created_at DESC,id DESC'), q),
}));
export async function dispatch(ctx, path) {
    const r = routes.find((r) => r.method === ctx.req.method && r.re.test(path));
    if (!r) notfound();
    ctx.p = Object.fromEntries(r.keys.map((k, i) => [k, r.re.exec(path)[i + 1]]));
    ctx.u = await authenticate(ctx.d, ctx.req);
    if (r.auth !== 'public' && !ctx.u) fail(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập.');
    if (r.auth === 'admin' && ctx.u.role !== 'ADMIN')
        fail(403, 'FORBIDDEN', 'Bạn không có quyền quản trị.');
    return r.fn(ctx);
}
