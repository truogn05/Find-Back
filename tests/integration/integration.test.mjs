import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import sharp from 'sharp';
const sampleJpeg = (r = 21, g = 77, b = 72) =>
    sharp({ create: { width: 32, height: 32, channels: 3, background: { r, g, b } } })
        .jpeg()
        .toBuffer();
let proc, dir;
const origin = 'http://localhost:3199';
const clients = {};
const env = {
    ...process.env,
    DATA_DIR: '',
    PORT: '3199',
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
    proc = spawn(process.execPath, ['tests/fixtures/auth-server.mjs'], {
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
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 50 });
});
test('T01 account, email OTP register, onboarding, username login, refresh rotation and logout', async () => {
    const otpRes = await req(
        '/auth/register-otp',
        'POST',
        { email: 'test@findback.test' },
        '',
        200
    );
    assert.ok(/^\d{6}$/.test(otpRes.devCode));
    const regRes = await req(
        '/auth/register',
        'POST',
        {
            email: 'test@findback.test',
            otpCode: otpRes.devCode,
            password: 'FindBack123!',
            confirmPassword: 'FindBack123!',
        },
        'test',
        201
    );
    assert.equal(regRes.needsProfileSetup, true);
    assert.equal(clients.test.user.role, 'USER');
    assert.equal(clients.test.user.profileCompleted, false);

    const updated = await req(
        '/me',
        'PATCH',
        {
            onboarding: true,
            displayName: 'Người thử',
            username: 'nguoithu01',
            gender: 'OTHER',
            phone: '0912345678',
            address: 'Hai Bà Trưng, Hà Nội',
        },
        'test',
        200
    );
    assert.equal(updated.username, 'nguoithu01');
    assert.equal(updated.profileCompleted, true);
    assert.equal(updated.phone, '0912345678');

    await req(
        '/auth/register',
        'POST',
        {
            email: 'TEST@findback.test',
            otpCode: otpRes.devCode,
            password: 'FindBack123!',
            confirmPassword: 'FindBack123!',
        },
        'test2',
        409
    );

    // Log in using username instead of email + remember
    await req(
        '/auth/login',
        'POST',
        { identifier: 'nguoithu01', password: 'FindBack123!', remember: true },
        'test'
    );
    assert.equal(clients.test.user.role, 'USER');
    assert.equal((await req('/me', 'GET', undefined, 'test')).username, 'nguoithu01');
    assert.ok((await req('/account/settings', 'GET', undefined, 'test')).verified_at);
    const old = { ...clients.test };
    await req('/auth/refresh', 'POST', {}, 'test');
    clients.old = old;
    await req('/me', 'GET', undefined, 'old', 401);
    await req('/auth/logout', 'POST', {}, 'test', 204);
    await req('/me', 'GET', undefined, 'test', 401);
    await req(
        '/auth/register',
        'POST',
        {
            displayName: 'Người thử',
            email: 'other@findback.test',
            otpCode: '000000',
            password: 'FindBack123!',
        },
        'x',
        403,
        { Origin: 'https://evil.example' }
    );
    await login('an');
    await login('binh');
    await login('chi');
    await login('admin');
    await req('/admin/users', 'GET', undefined, 'an', 403);
});
test('T02/T03 pending visibility, filter, edits, uploads and moderation', async () => {
    const posts = await req('/posts?limit=30');
    assert.equal(posts.length, 24);
    assert.ok(posts.some((x) => x.authorName === 'Nguyễn Văn An'));
    const sample = posts[0];
    cat = sample.categoryId;
    area = sample.areaId;
    const wards = await req('/areas/' + area + '/wards');
    assert.ok(Array.isArray(wards) && wards.length > 50);
    const base = {
        type: 'LOST',
        title: 'Tin mới kiểm thử',
        description: 'Mô tả đầy đủ cho kiểm thử.',
        categoryId: cat,
        areaId: area,
        ward: wards[0].name,
        locationDetail: 'Số 1 Đại Cồ Việt',
        hasReward: true,
        eventAt: new Date().toISOString(),
        imageFeatures: [],
    };
    await req('/posts', 'POST', { ...base, ward: 'Phường Không Tồn Tại 999' }, 'an', 422);
    const lostForm = new FormData();
    lostForm.append('payload', JSON.stringify({ ...base, imageFeatures: [{ embedding: null }] }));
    lostForm.append(
        'images',
        new Blob([await sampleJpeg(21, 77, 72)], { type: 'image/jpeg' }),
        'post-13.jpg'
    );
    let p = await req('/posts', 'POST', lostForm, 'an', 201);
    assert.equal(p.status, 'PENDING');
    assert.equal(p.ward, wards[0].name);
    assert.equal(p.locationDetail, 'Số 1 Đại Cồ Việt');
    assert.equal(p.hasReward, true);
    await req('/posts/' + p.id, 'GET', undefined, '', 404);
    await req('/posts/' + p.id, 'PATCH', { ...base, version: p.version }, 'chi', 404);
    await req(
        '/posts/' + p.id,
        'PATCH',
        {
            ...base,
            title: 'Tin đã chỉnh sửa',
            version: p.version,
            keepImageIds: p.images.map((x) => x.id),
            imageFeatures: [],
        },
        'an'
    );
    await req(
        '/admin/posts/' + p.id + '/moderate',
        'POST',
        { action: 'APPROVE', version: 2 },
        'admin'
    );
    lost = await req('/posts/' + p.id);
    assert.equal(lost.status, 'OPEN');
    await req('/posts', 'POST', { ...base, type: 'FOUND' }, 'binh', 422);
    const form = new FormData();
    form.append(
        'payload',
        JSON.stringify({ ...base, type: 'FOUND', title: 'Ảnh mẫu kiểm thử', imageFeatures: [feat] })
    );
    form.append(
        'images',
        new Blob([await sampleJpeg(249, 115, 22)], { type: 'image/jpeg' }),
        'book.jpg'
    );
    p = await req('/posts', 'POST', form, 'binh', 201);
    assert.equal(p.images[0].hasEmbedding, true);
    await req('/posts/' + p.id + '/images/' + p.images[0].id, 'GET', undefined, '', 404);
    await req(
        '/admin/posts/' + p.id + '/moderate',
        'POST',
        { action: 'APPROVE', version: p.version },
        'admin'
    );
    found = await req('/posts/' + p.id);
    assert.ok((await req('/posts/' + p.id + '/images/' + p.images[0].id)).byteLength > 100);
    const bad = new FormData();
    bad.append(
        'payload',
        JSON.stringify({ ...base, type: 'FOUND', imageFeatures: [{ embedding: null }] })
    );
    bad.append('images', new Blob(['not image'], { type: 'image/jpeg' }), 'fake.jpg');
    await req('/posts', 'POST', bad, 'binh', 415);
});
test('T04/T05 synthetic vectors, ranking and image query (not real model)', async () => {
    await req(
        `/posts/${lost.id}/images/${lost.images[0].id}/embedding`,
        'PUT',
        { ...feat, embedding: [1] },
        'an',
        422
    );
    await req(`/posts/${lost.id}/images/${lost.images[0].id}/embedding`, 'PUT', feat, 'an');
    if (!found.images[0].hasEmbedding) {
        await req(`/posts/${found.id}/images/${found.images[0].id}/embedding`, 'PUT', feat, 'binh');
    }
    const r = await req(`/posts/${lost.id}/matches`, 'GET', undefined, 'an');
    assert.ok(r.ai.some((x) => x.post.id === found.id && x.score > 0.9));
    assert.ok(r.metadata.length >= 1);
    const im = await req('/search/image', 'POST', { ...feat, type: 'FOUND' }, 'an');
    assert.ok(im.some((x) => x.post.id === found.id && x.score === 1));
});
test('T06/T07/T08 concurrent accept, private chat, independent confirmation and replay', async () => {
    claim = await req(
        '/claims',
        'POST',
        {
            foundPostId: found.id,
            lostPostId: lost.id,
            evidence: 'Vết xước riêng của người sở hữu.',
        },
        'an',
        201
    );
    other = await req(
        '/claims',
        'POST',
        { foundPostId: found.id, evidence: 'Một dấu hiệu khác chưa xác minh.' },
        'chi',
        201
    );
    await req('/claims/' + claim.id, 'GET', undefined, 'chi', 404);
    await req('/claims/' + claim.id + '/messages', 'GET', undefined, 'admin', 404);
    const msg = { body: 'Bàn giao tại thư viện.', clientMsgId: randomUUID() };
    const a = await req('/claims/' + claim.id + '/messages', 'POST', msg, 'an');
    const b = await req('/claims/' + claim.id + '/messages', 'POST', msg, 'an');
    assert.equal(a.id, b.id);
    const send = (c) =>
        fetch(origin + '/api/v1/claims/' + c.id + '/accept', {
            method: 'POST',
            headers: {
                Origin: origin,
                Authorization: 'Bearer ' + clients.binh.token,
                'Content-Type': 'application/json',
            },
            body: '{}',
        });
    const [x, y] = await Promise.all([send(claim), send(other)]);
    assert.deepEqual([x.status, y.status].sort(), [200, 409]);
    if (x.status !== 200) {
        [claim, other] = [other, claim];
    }
    const claimant = claim.claimantId === clients.an.user.id ? 'an' : 'chi';
    assert.equal(
        (
            await req(
                '/claims/' + other.id,
                'GET',
                undefined,
                other.claimantId === clients.an.user.id ? 'an' : 'chi'
            )
        ).status,
        'CANCELLED'
    );
    let c = await req('/claims/' + claim.id + '/confirm', 'POST', {}, claimant);
    assert.equal(c.status, 'ACCEPTED');
    assert.equal((await req('/posts/' + found.id)).status, 'RESERVED');
    c = await req('/claims/' + claim.id + '/confirm', 'POST', {}, 'binh');
    assert.equal(c.status, 'COMPLETED');
    await req('/claims/' + claim.id + '/confirm', 'POST', {}, 'binh');
    assert.equal((await req('/posts/' + found.id, 'GET', undefined, 'binh')).status, 'RESOLVED');
    await req('/posts/' + found.id, 'GET', undefined, '', 404);
});
test('T09/T10/T17 report, dispute, audit, lock', async () => {
    const f = new FormData();
    f.append(
        'payload',
        JSON.stringify({
            type: 'FOUND',
            title: 'Tin nhặt được kiểm thử tranh chấp',
            description: 'Mô tả đồ vật nhặt được để kiểm thử tranh chấp và báo cáo.',
            categoryId: cat,
            areaId: area,
            eventAt: new Date().toISOString(),
            imageFeatures: [{ embedding: null }],
        })
    );
    f.append(
        'images',
        new Blob([await sampleJpeg(34, 139, 120)], { type: 'image/jpeg' }),
        'post-04.jpg'
    );
    const createdChi = await req('/posts', 'POST', f, 'chi', 201);
    await req(
        '/admin/posts/' + createdChi.id + '/moderate',
        'POST',
        { action: 'APPROVE', version: createdChi.version },
        'admin'
    );
    const p = await req('/posts/' + createdChi.id);
    const c = await req(
        '/claims',
        'POST',
        { foundPostId: p.id, evidence: 'Tôi có dấu hiệu nhận biết riêng.' },
        'an',
        201
    );
    await req('/claims/' + c.id + '/accept', 'POST', {}, 'chi');
    await req('/claims/' + c.id + '/cancel-intent', 'POST', { agree: true }, 'an');
    await req('/claims/' + c.id + '/confirm', 'POST', {}, 'chi', 409);
    await req('/claims/' + c.id + '/cancel-intent', 'POST', { agree: false }, 'an');
    await req(
        '/claims/' + c.id + '/dispute',
        'POST',
        { reason: 'Hai bên chưa thống nhất việc bàn giao.' },
        'an'
    );
    const d = (await req('/admin/disputes', 'GET', undefined, 'admin')).find(
        (x) => x.claim_id === c.id
    );
    await req('/admin/disputes/' + d.id, 'GET', undefined, 'admin');
    await req(
        '/admin/disputes/' + d.id + '/resolve',
        'POST',
        { action: 'CANCEL', reason: 'Hủy theo kết quả xem xét vụ việc.' },
        'admin'
    );
    assert.equal((await req('/posts/' + p.id)).status, 'OPEN');
    const rp = await req(
        '/reports',
        'POST',
        { postId: p.id, reason: 'Nội dung cần được xem xét thêm.' },
        'an',
        201
    );
    await req('/admin/reports/' + rp.id, 'GET', undefined, 'admin');
    await req(
        '/admin/reports/' + rp.id + '/resolve',
        'POST',
        { action: 'DISMISS', reason: 'Không phát hiện nội dung vi phạm.' },
        'admin'
    );
    const n = await req('/notifications', 'GET', undefined, 'an');
    assert.ok(n.length);
    await req('/notifications/' + n[0].id + '/read', 'PATCH', { read: true }, 'chi', 404);
    await req('/notifications/read-all', 'POST', {}, 'an');
    assert.ok((await req('/notifications', 'GET', undefined, 'an')).every((x) => x.read_at));
    assert.ok((await req('/admin/audit', 'GET', undefined, 'admin')).length);
    await req(
        '/admin/users/' + clients.chi.user.id + '/status',
        'PATCH',
        { status: 'LOCKED', reason: 'Khóa tài khoản kiểm thử.' },
        'admin'
    );
    await req('/me', 'GET', undefined, 'chi', 401);
});

test('AUTH-OTP: confirmation, failed mail, uniqueness, expiry, resend, attempt limit and remember cookie', async () => {
    await req(
        '/auth/register',
        'POST',
        {
            email: 'otp@findback.test',
            otpCode: '123456',
            password: 'FindBack123!',
            confirmPassword: 'wrong',
        },
        '',
        422
    );
    await req('/auth/register-otp', 'POST', { email: 'test@findback.test' }, '', 409);
    await req('/auth/register-otp', 'POST', { email: 'unavailable@findback.test' }, '', 503);

    const db = new DatabaseSync(join(dir, 'findback.sqlite'));
    assert.equal(
        db
            .prepare("SELECT COUNT(*) AS n FROM otp_codes WHERE target='unavailable@findback.test'")
            .get().n,
        0
    );

    await req('/auth/register-otp', 'POST', { email: 'otp@findback.test' }, '', 200);
    const mail = async () =>
        JSON.parse(
            (await readFile(join(dir, 'test-mail.jsonl'), 'utf8')).trim().split('\n').at(-1)
        );
    const old = await mail();
    assert.equal(
        db.prepare("SELECT COUNT(*) AS n FROM users WHERE email='otp@findback.test'").get().n,
        0
    );

    const wrongCode = old.code === '000000' ? '000001' : '000000';
    for (let i = 0; i < 5; i++) {
        await req(
            '/auth/register',
            'POST',
            {
                email: 'otp@findback.test',
                otpCode: wrongCode,
                password: 'FindBack123!',
                confirmPassword: 'FindBack123!',
            },
            '',
            400
        );
    }
    await req(
        '/auth/register',
        'POST',
        {
            email: 'otp@findback.test',
            otpCode: old.code,
            password: 'FindBack123!',
            confirmPassword: 'FindBack123!',
        },
        '',
        429
    );

    db.prepare(
        "UPDATE otp_codes SET created_at='2000-01-01T00:00:00Z' WHERE target='otp@findback.test'"
    ).run();
    await req('/auth/register-otp', 'POST', { email: 'otp@findback.test' }, '', 200);
    const fresh = await mail();
    assert.notEqual(fresh.code, '');

    // Old OTP is invalidated after resend
    await req(
        '/auth/register',
        'POST',
        {
            email: 'otp@findback.test',
            otpCode: old.code === fresh.code ? wrongCode : old.code,
            password: 'FindBack123!',
            confirmPassword: 'FindBack123!',
        },
        '',
        400
    );

    // Expired OTP is rejected
    db.prepare(
        "UPDATE otp_codes SET expires_at='2000-01-01T00:00:00Z' WHERE target='otp@findback.test'"
    ).run();
    await req(
        '/auth/register',
        'POST',
        {
            email: 'otp@findback.test',
            otpCode: fresh.code,
            password: 'FindBack123!',
            confirmPassword: 'FindBack123!',
        },
        '',
        400
    );
    db.close();

    async function rawLogin(remember) {
        const response = await fetch(origin + '/api/v1/auth/login', {
            method: 'POST',
            headers: { Origin: origin, 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'test@findback.test',
                password: 'FindBack123!',
                remember,
            }),
        });
        assert.equal(response.status, 200);
        return response.headers.get('set-cookie');
    }
    const sessionCookie = await rawLogin(false);
    assert.match(sessionCookie, /HttpOnly/);
    assert.doesNotMatch(sessionCookie, /Max-Age/);
    const refreshed = await fetch(origin + '/api/v1/auth/refresh', {
        method: 'POST',
        headers: {
            Origin: origin,
            Cookie: sessionCookie.split(';')[0],
            'Content-Type': 'application/json',
        },
        body: '{}',
    });
    assert.equal(refreshed.status, 200);
    assert.doesNotMatch(refreshed.headers.get('set-cookie'), /Max-Age/);
    assert.match(await rawLogin(true), /Max-Age=604800/);
});
