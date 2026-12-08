import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
const sampleJpeg = (r = 21, g = 77, b = 72) =>
    sharp({ create: { width: 32, height: 32, channels: 3, background: { r, g, b } } })
        .jpeg()
        .toBuffer();
let proc, dir;
const origin = 'http://localhost:3200';
const clients = {};
const env = {
    ...process.env,
    DATA_DIR: '',
    PORT: '3200',
    FRONTEND_ORIGIN: origin,
    NODE_ENV: 'test',
    DATABASE_URL: '',
    SUPABASE_URL: '',
    SUPABASE_SECRET_KEY: '',
    SUPABASE_SERVICE_ROLE_KEY: '',
    SUPABASE_PUBLISHABLE_KEY: '',
    STORAGE_DRIVER: 'local',
    PROXY_SECRET: '',
    RESEND_API_KEY: '',
    GMAIL_USER: '',
    GMAIL_APP_PASSWORD: '',
    TURNSTILE_SECRET_KEY: '',
    VAPID_PRIVATE_KEY: '',
    IMAGE_MAGICK: process.env.IMAGE_MAGICK || '',
};
async function req(path, method = 'GET', b, client = '', expected = 200, headers = {}) {
    const c = clients[client] || {};
    const r = await fetch(origin + '/api/v1' + path, {
        method,
        headers: {
            Origin: origin,
            ...(c.token ? { Authorization: 'Bearer ' + c.token } : {}),
            ...(c.cookie ? { Cookie: c.cookie } : {}),
            ...(b !== undefined && !(b instanceof FormData)
                ? { 'Content-Type': 'application/json' }
                : {}),
            ...headers,
        },
        body: b === undefined || b instanceof FormData ? b : JSON.stringify(b),
    });
    const ct = r.headers.get('content-type') || '';
    const out = ct.includes('json') ? await r.json() : await r.arrayBuffer();
    assert.equal(r.status, expected, `${method} ${path}: ${JSON.stringify(out).slice(0, 500)}`);
    if (r.headers.get('set-cookie')) {
        clients[client] ??= {};
        clients[client].cookie = r.headers.get('set-cookie').split(';')[0];
    }
    if (out?.data?.accessToken) {
        clients[client] ??= {};
        clients[client].token = out.data.accessToken;
        clients[client].user = out.data.user;
    }
    return out.data ?? out;
}
const login = (key, email = key + '@findback.test') =>
    req('/auth/login', 'POST', { email, password: 'FindBack123!' }, key);
let lost, found, claim, other, cat, area;
const embedding = Array.from({ length: 1024 }, (_, i) => (i === 0 ? 1 : 0));
const feat = { modelVersion: 'mobilenet-v3-small-f32-v1', embedding };
before(async () => {
    dir = await mkdtemp(join(tmpdir(), 'fb-test-'));
    env.DATA_DIR = dir;
    execFileSync(process.execPath, ['scripts/seed.mjs'], { env, stdio: 'ignore' });
    proc = spawn(process.execPath, ['backend/src/server.mjs'], {
        env,
        stdio: ['ignore', 'ignore', 'inherit'],
    });
    for (let i = 0; i < 80; i++) {
        try {
            if ((await fetch(origin + '/api/v1/health')).ok) return;
        } catch {}
        await new Promise((r) => setTimeout(r, 100));
    }
    throw Error('server failed');
});
after(async () => {
    if (proc) {
        proc.kill();
        await new Promise((r) => proc.once('exit', r));
    }
    await rm(dir, { recursive: true, force: true });
});
import { DatabaseSync } from 'node:sqlite';
import { createHmac } from 'node:crypto';
// This suite uses a separate temporary DB, not the user's data.
let foundPost, lostPost, conversation, claimId, centerId;
test('V2-01: map privacy, moderation, radius, owner-only changes', async () => {
    await login('an');
    await login('binh');
    await login('chi');
    await login('admin');
    const [cats, areas] = await Promise.all([req('/categories'), req('/areas')]);
    const hanoi = areas.find((a) => a.name === 'Thành phố Hà Nội');
    const catId = cats[0].id;
    const foundForm = new FormData();
    foundForm.append(
        'payload',
        JSON.stringify({
            type: 'FOUND',
            title: 'Tin nhặt được kiểm thử V2',
            description: 'Mô tả kiểm thử cho tính năng bản đồ và hội thoại.',
            categoryId: catId,
            areaId: hanoi.id,
            eventAt: new Date().toISOString(),
            imageFeatures: [{ embedding: null }],
            location: { lat: 21.005, lng: 105.843, precision: 150 },
        })
    );
    foundForm.append(
        'images',
        new Blob([await sampleJpeg(21, 77, 72)], { type: 'image/jpeg' }),
        'post-20.jpg'
    );
    const createdFound = await req('/posts', 'POST', foundForm, 'binh', 201);
    await req(
        '/admin/posts/' + createdFound.id + '/moderate',
        'POST',
        { action: 'APPROVE', version: createdFound.version },
        'admin'
    );
    foundPost = await req('/posts/' + createdFound.id, 'GET', undefined, 'binh');

    const createdLost = await req(
        '/posts',
        'POST',
        {
            type: 'LOST',
            title: 'Tin thất lạc kiểm thử V2',
            description: 'Mô tả kiểm thử cho tin thất lạc trong bài kiểm tra V2.',
            categoryId: catId,
            areaId: hanoi.id,
            eventAt: new Date().toISOString(),
            imageFeatures: [],
        },
        'an',
        201
    );
    await req(
        '/admin/posts/' + createdLost.id + '/moderate',
        'POST',
        { action: 'APPROVE', version: createdLost.version },
        'admin'
    );
    lostPost = await req('/posts/' + createdLost.id, 'GET', undefined, 'an');
    await req(
        '/posts/' + foundPost.id + '/location',
        'PUT',
        { location: { lat: 21.005123, lng: 105.843123 } },
        'an',
        404
    );
    await req(
        '/posts/' + foundPost.id + '/location',
        'PUT',
        { location: { lat: 200, lng: 0 } },
        'binh',
        422
    );
    const initialMap = await req('/map/posts');
    assert.ok(initialMap.length >= 4);
    assert.ok(initialMap.every((x) => x.area_name && x.category_name && x.thumb_url));
    assert.equal((await fetch(origin + '/vendor/leaflet/leaflet.js')).status, 200);
    assert.equal((await fetch(origin + '/vendor/leaflet/leaflet.css')).status, 200);
    await req('/geo/search?q=a', 'GET', undefined, '', 422);
    const result = await req(
        '/posts/' + foundPost.id + '/location',
        'PUT',
        { location: { lat: 21.005123, lng: 105.843123, precision: 150 } },
        'binh'
    );
    assert.notEqual(result.location.lat, 21.005123);
    assert.equal(
        (await req('/map/posts')).some((x) => x.id === foundPost.id),
        false
    );
    const p = await req('/posts/' + foundPost.id, 'GET', undefined, 'binh');
    await req(
        '/admin/posts/' + p.id + '/moderate',
        'POST',
        { action: 'APPROVE', version: p.version },
        'admin'
    );
    assert.ok(
        (await req('/map/posts?lat=21.005&lng=105.843&radius=1000')).some(
            (x) => x.id === foundPost.id
        )
    );
    assert.equal((await req('/map/posts?lat=0&lng=0&radius=1000')).length, 0);
});
test('V2-02: messenger request, authorization, replay, receipt, recall and block', async () => {
    const c = await req('/messenger/conversations', 'POST', { postId: foundPost.id }, 'an');
    conversation = c.id;
    const base = '/messenger/conversations/' + conversation;
    await req(base, 'GET', undefined, 'chi', 404);
    await req(base + '/decision', 'POST', { status: 'ACTIVE' }, 'an', 409);
    await req(base + '/messages', 'POST', { body: 'Xin chào', clientId: randomUUID() }, 'an', 409);
    await req(base + '/decision', 'POST', { status: 'ACTIVE' }, 'binh');
    const body = { body: 'Xin chào, đây là tin thử.', clientId: randomUUID() };
    const msg = await req(base + '/messages', 'POST', body, 'an');
    assert.equal((await req(base + '/messages', 'POST', body, 'an')).id, msg.id);
    assert.equal((await req('/messenger/conversations', 'GET', undefined, 'binh'))[0].unread, 1);
    const messages = await req(base + '/messages', 'GET', undefined, 'binh');
    assert.equal(messages.length, 1);
    await req(base + '/read', 'POST', { messageId: msg.id }, 'binh');
    assert.equal((await req('/messenger/conversations', 'GET', undefined, 'binh'))[0].unread, 0);
    await req(
        '/messenger/messages/' + msg.id + '/report',
        'POST',
        { reason: 'Nội dung cần được kiểm tra.' },
        'binh'
    );
    assert.equal((await req('/admin/chat-reports', 'GET', undefined, 'admin')).length, 1);
    await req('/messenger/messages/' + msg.id + '/recall', 'POST', {}, 'binh', 404);
    await req('/messenger/messages/' + msg.id + '/recall', 'POST', {}, 'an');
    assert.equal(
        (await req(base + '/messages', 'GET', undefined, 'binh'))[0].body,
        'Tin nhắn đã thu hồi'
    );
    await req('/messenger/blocks/' + clients.an.user.id, 'PUT', { blocked: true }, 'binh');
    await req(base + '/messages', 'POST', { body: 'Thử chặn', clientId: randomUUID() }, 'an', 409);
    await req('/messenger/blocks/' + clients.an.user.id, 'PUT', { blocked: false }, 'binh');
    const stream = await fetch(origin + '/api/v1/messenger/events', {
        headers: { Authorization: 'Bearer ' + clients.an.token },
    });
    assert.equal(stream.status, 200);
    const reader = stream.body.getReader(),
        r = await reader.read();
    assert.match(Buffer.from(r.value).toString(), /event: ready/);
    await reader.cancel();
});
test('V2-03: center membership, appointment, one-time code and both confirmations', async () => {
    const center = await req(
        '/centers',
        'POST',
        { name: 'Thư viện thử nghiệm', address: 'Khu học tập công cộng' },
        'admin'
    );
    centerId = center.id;
    await req('/centers/' + centerId + '/items', 'GET', undefined, 'binh', 404);
    await req(
        '/centers/' + centerId + '/members',
        'POST',
        { email: 'binh@findback.test' },
        'admin'
    );
    const item = await req(
        '/centers/' + centerId + '/items',
        'POST',
        { postId: foundPost.id, shelf: 'A-01' },
        'binh'
    );
    await req('/centers/' + centerId + '/items/' + item.id + '/release', 'POST', {}, 'binh', 409);
    const c = await req(
        '/claims',
        'POST',
        {
            foundPostId: foundPost.id,
            lostPostId: lostPost.id,
            evidence: 'Dấu hiệu riêng để xác minh.',
        },
        'an',
        201
    );
    claimId = c.id;
    await req('/claims/' + claimId + '/accept', 'POST', {}, 'binh');
    const a = await req(
        '/claims/' + claimId + '/appointments',
        'POST',
        { place: 'Sảnh thư viện', startsAt: new Date(Date.now() + 3600000).toISOString() },
        'an'
    );
    await req(
        '/claims/' + claimId + '/appointments/' + a.id + '/decision',
        'POST',
        { status: 'ACCEPTED' },
        'an',
        409
    );
    await req(
        '/claims/' + claimId + '/appointments/' + a.id + '/decision',
        'POST',
        { status: 'ACCEPTED' },
        'binh'
    );
    await req('/claims/' + claimId + '/qr', 'POST', {}, 'an', 409);
    const qr = await req('/claims/' + claimId + '/qr', 'POST', {}, 'binh');
    await req('/claims/' + claimId + '/qr/redeem', 'POST', { code: qr.code }, 'chi', 404);
    await req('/claims/' + claimId + '/qr/redeem', 'POST', { code: qr.code }, 'an');
    await req('/claims/' + claimId + '/qr/redeem', 'POST', { code: qr.code }, 'an', 404);
    assert.equal((await req('/claims/' + claimId, 'GET', undefined, 'an')).status, 'ACCEPTED');
    await req('/claims/' + claimId + '/confirm', 'POST', {}, 'an');
    await req('/claims/' + claimId + '/confirm', 'POST', {}, 'binh');
    await req('/claims/' + claimId + '/review', 'POST', { rating: 5, comment: 'Cảm ơn bạn' }, 'an');
    assert.equal((await req('/reputation/' + clients.binh.user.id)).average, 5);
    await req('/centers/' + centerId + '/items/' + item.id + '/release', 'POST', {}, 'binh');
});
test('V2-04: verification token, single-use reset, password update and outbox', async () => {
    await req('/account/verify/request', 'POST', {}, 'an');
    const db = new DatabaseSync(join(dir, 'findback.sqlite'));
    const job = db
        .prepare("SELECT body FROM email_jobs WHERE user_id=? AND event_key LIKE 'VERIFY:%'")
        .get(clients.an.user.id);
    const token = job.body.match(/#([a-f0-9]{64})/)[1];
    await req('/account/verify', 'POST', { token });
    await req('/account/verify', 'POST', { token }, '', 404);
    assert.ok((await req('/account/settings', 'GET', undefined, 'an')).verified_at);
    await req('/account/password/request', 'POST', { email: 'chi@findback.test' });
    const reset = db
        .prepare("SELECT body FROM email_jobs WHERE user_id=? AND event_key LIKE 'RESET:%'")
        .get(clients.chi.user.id)
        .body.match(/#([a-f0-9]{64})/)[1];
    await req(
        '/account/password/reset',
        'POST',
        { token: reset, password: 'NewPassword123!', confirmPassword: 'incorrect' },
        '',
        422
    );
    await req('/account/password/reset', 'POST', { token: reset, password: 'NewPassword123!' });
    await req(
        '/account/password/reset',
        'POST',
        { token: reset, password: 'NewPassword123!' },
        '',
        404
    );
    await req('/me', 'GET', undefined, 'chi', 401);
    await req(
        '/auth/login',
        'POST',
        { email: 'chi@findback.test', password: 'NewPassword123!' },
        'chi'
    );
    db.close();
    assert.ok((await req('/admin/email-jobs', 'GET', undefined, 'admin')).length >= 2);
    await req('/admin/email-jobs', 'GET', undefined, 'an', 403);
});
test('V2-05: watch alert and admin analytics, actual background job preparation', async () => {
    const watch = await req(
        '/watches',
        'POST',
        { keyword: 'thử nghiệm', days: 30, radius: 1000 },
        'an'
    );
    assert.equal((await req('/watches', 'GET', undefined, 'an')).length, 1);
    const form = new FormData();
    form.append(
        'payload',
        JSON.stringify({
            type: 'FOUND',
            title: 'Ví thử nghiệm theo dõi',
            description: 'Một món đồ được nhặt tại thư viện.',
            categoryId: foundPost.categoryId,
            areaId: foundPost.areaId,
            eventAt: new Date().toISOString(),
            imageFeatures: [{ embedding: null }],
        })
    );
    form.append(
        'images',
        new Blob([await sampleJpeg(249, 115, 22)], { type: 'image/jpeg' }),
        'wallet.jpg'
    );
    const p = await req('/posts', 'POST', form, 'binh', 201);
    await req(
        '/admin/posts/' + p.id + '/moderate',
        'POST',
        { action: 'APPROVE', version: p.version },
        'admin'
    );
    execFileSync(process.execPath, ['scripts/jobs-once.mjs'], { env, stdio: 'pipe' });
    const alerts = await req('/notifications?limit=50', 'GET', undefined, 'an');
    assert.ok(alerts.some((n) => n.type === 'WATCH_MATCH' && n.payload.postId === p.id));
    assert.ok((await req('/admin/insights', 'GET', undefined, 'admin')).categories.length);
    await req('/watches/' + watch.id, 'DELETE', undefined, 'an');
});
test('V2-06: two-factor setup, recovery code, replay rejection', async () => {
    const r = await req('/account/mfa/setup', 'POST', { password: 'FindBack123!' }, 'an');
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let acc = 0,
        bits = 0,
        bytes = [];
    for (const c of r.secret) {
        acc = (acc << 5) | alphabet.indexOf(c);
        bits += 5;
        if (bits >= 8) {
            bits -= 8;
            bytes.push((acc >>> bits) & 255);
        }
    }
    const t = Buffer.alloc(8);
    t.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
    const h = createHmac('sha1', Buffer.from(bytes)).update(t).digest();
    const code = String((h.readUInt32BE(h.at(-1) & 15) & 0x7fffffff) % 1000000).padStart(6, '0');
    const result = await req('/account/mfa/enable', 'POST', { code }, 'an');
    assert.equal(result.codes.length, 8);
    await req(
        '/auth/login',
        'POST',
        { email: 'an@findback.test', password: 'FindBack123!' },
        'new',
        401
    );
    await req(
        '/auth/login',
        'POST',
        { email: 'an@findback.test', password: 'FindBack123!', mfaCode: result.codes[0] },
        'new'
    );
    await req(
        '/auth/login',
        'POST',
        { email: 'an@findback.test', password: 'FindBack123!', mfaCode: result.codes[0] },
        'replay',
        401
    );
    await req(
        '/account/mfa/disable',
        'POST',
        { password: 'FindBack123!', code: result.codes[1] },
        'new'
    );
    assert.equal((await req('/account/mfa', 'GET', undefined, 'new')).enabled, false);
});
test('V2-07: v3 migrations, schema columns, SQL pagination and db health', async () => {
    const db = new DatabaseSync(join(dir, 'findback.sqlite'), { readOnly: true });
    const migrations = db
        .prepare('SELECT version FROM schema_migrations')
        .all()
        .map((r) => r.version);
    assert.ok(migrations.includes('001_v3_auth_phone_profile'));
    assert.ok(migrations.includes('002_v3_indexes'));
    assert.ok(migrations.includes('004_email_registration'));
    const userCols = db.prepare('PRAGMA table_info(users)').all();
    for (const col of [
        'phone',
        'phone_verified_at',
        'has_password',
        'avatar_key',
        'locale',
        'theme',
    ])
        assert.ok(
            userCols.some((c) => c.name === col),
            `missing column ${col}`
        );
    assert.equal(userCols.find((c) => c.name === 'email').notnull, 0);
    const tables = db
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all()
        .map((r) => r.name);
    assert.ok(tables.includes('otp_codes'));
    assert.ok(tables.includes('mfa_challenges'));
    for (const table of ['pending_registrations', 'user_usernames', 'session_preferences'])
        assert.ok(tables.includes(table));
    db.close();

    const p1 = await (await fetch(origin + '/api/v1/posts?limit=2')).json();
    assert.equal(p1.data.length, 2);
    assert.ok(p1.meta.total >= 3);
    assert.ok(p1.meta.nextCursor);
    const p2 = await (
        await fetch(origin + `/api/v1/posts?limit=2&cursor=${p1.meta.nextCursor}`)
    ).json();
    assert.ok(p2.data.length >= 1);
    assert.ok(p2.data.every((x) => !p1.data.some((y) => y.id === x.id)));

    const kw = await req('/admin/posts?q=tai', 'GET', undefined, 'admin');
    assert.ok(kw.length >= 2);
    assert.ok(kw.every((x) => `${x.title} ${x.description}`.toLowerCase().includes('tai')));

    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const filteredDate = await req(`/posts?from=${today}&to=${today}`);
    assert.ok(filteredDate.length >= 1);

    const n1 = await (
        await fetch(origin + '/api/v1/notifications?limit=1', {
            headers: { Authorization: 'Bearer ' + clients.an.token },
        })
    ).json();
    assert.equal(n1.data.length, 1);
    if (n1.meta.nextCursor) {
        const n2 = await (
            await fetch(origin + `/api/v1/notifications?limit=1&cursor=${n1.meta.nextCursor}`, {
                headers: { Authorization: 'Bearer ' + clients.an.token },
            })
        ).json();
        assert.equal(n2.data.length, 1);
        assert.notEqual(n1.data[0].id, n2.data[0].id);
    }
});
test('V2-08: register OTP validation, confirmPassword mismatch, and username conflict checks', async () => {
    const otp1 = await req('/auth/register-otp', 'POST', { email: 'v2user@findback.test' });
    assert.ok(/^\d{6}$/.test(otp1.devCode));

    // Cooldown rejects immediate resend
    await req('/auth/register-otp', 'POST', { email: 'v2user@findback.test' }, '', 429);

    // Mismatched password confirmation returns 422
    await req(
        '/auth/register',
        'POST',
        {
            email: 'v2user@findback.test',
            otpCode: otp1.devCode,
            password: 'Password123!',
            confirmPassword: 'Password456!',
        },
        '',
        422
    );

    // Wrong OTP fails 400
    await req(
        '/auth/register',
        'POST',
        {
            email: 'v2user@findback.test',
            otpCode: otp1.devCode === '000000' ? '111111' : '000000',
            password: 'Password123!',
            confirmPassword: 'Password123!',
        },
        '',
        400
    );

    // Valid OTP creates user & auto-logs in
    const created = await req(
        '/auth/register',
        'POST',
        {
            email: 'v2user@findback.test',
            otpCode: otp1.devCode,
            password: 'Password123!',
            confirmPassword: 'Password123!',
        },
        'v2user',
        201
    );
    assert.equal(created.needsProfileSetup, true);

    await req(
        '/me',
        'PATCH',
        { onboarding: true, displayName: 'V2 User', username: 'v2_unique' },
        'v2user',
        200
    );

    // Duplicate username on another account returns 409
    await req(
        '/me',
        'PATCH',
        { onboarding: true, displayName: 'An Updated', username: 'v2_unique' },
        'an',
        409
    );
});
