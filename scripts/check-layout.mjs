import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';
import { PUBLIC_DIR, FRONTEND_SOURCE_DIR } from '../shared/paths.mjs';

// Check static URLs against both Node HTTP and Cloudflare's build output.
// This creates an isolated database, never starts background jobs or reads .env.
const directory = await mkdtemp(join(tmpdir(), 'findback-layout-'));
Object.assign(process.env, {
    DATA_DIR: directory,
    NODE_ENV: 'test',
    DATABASE_URL: '',
    SUPABASE_URL: '',
    SUPABASE_SECRET_KEY: '',
    SUPABASE_SERVICE_ROLE_KEY: '',
    SUPABASE_PUBLISHABLE_KEY: '',
    STORAGE_DRIVER: 'local',
    PROXY_SECRET: '',
    JWT_SECRET: '',
});
let server, closeDatabase;
try {
    const { createApp } = await import('../backend/src/app.mjs');
    ({ close: closeDatabase } = await import('../backend/src/database/connection.mjs'));
    server = await createApp();
    await new Promise((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', resolve);
    });
    const origin = `http://127.0.0.1:${server.address().port}`;
    const assets = [];
    for (const [base, prefix] of [
        [PUBLIC_DIR, ''],
        [FRONTEND_SOURCE_DIR, 'src/'],
    ]) {
        for (const file of await readdir(base, { recursive: true, withFileTypes: true })) {
            if (!file.isFile()) continue;
            const disk = join(file.parentPath || file.path, file.name);
            const url = '/' + prefix + relative(base, disk).split(sep).join('/');
            assets.push({ disk, url });
        }
    }
    for (const { disk, url } of assets) {
        const expected = await readFile(disk);
        const response = await fetch(origin + url);
        assert.equal(response.status, 200, url);
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected, url);
        assert.deepEqual(await readFile(join('dist', url.slice(1))), expected, `dist${url}`);
        if (/\.(m?js)$/.test(url)) assert.match(response.headers.get('content-type'), /javascript/);
        if (url.endsWith('.css')) assert.match(response.headers.get('content-type'), /text\/css/);
    }
    const html = await readFile(join(PUBLIC_DIR, 'index.html'));
    for (const url of [
        '/',
        '/map',
        '/messenger',
        '/posts/example/edit',
        '/account',
        '/admin/insights',
        '/watches',
        '/login',
        '/register',
        '/register/verify',
        '/forgot-password',
        '/reset-password',
    ]) {
        const response = await fetch(origin + url);
        assert.equal(response.status, 200, url);
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), html, url);
    }
    console.log(`PASS: ${assets.length} static assets and 12 page URLs (HTTP and dist).`);
} finally {
    if (server?.listening) await new Promise((resolve) => server.close(resolve));
    await closeDatabase?.();
    await rm(directory, { recursive: true, force: true });
}
