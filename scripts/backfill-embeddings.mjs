import http from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { init, read, transaction, close, dbInfo } from '../backend/src/database/connection.mjs';
import { load } from '../backend/src/integrations/storage/images.mjs';
import { MODEL, vector } from '../backend/src/modules/matching/scoring.mjs';
import { MODEL_PATH } from '../shared/paths.mjs';

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.wasm': 'application/wasm',
    '.tflite': 'application/octet-stream',
};

const BROWSER_CANDIDATES = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
];

const RUNNER_HTML = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>FindBack AI Backfill</title></head>
<body>
<script type="module">
const MODEL = ${JSON.stringify(MODEL)};
async function postJson(url, body) {
    const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    });
    if (!res.ok) throw Error(url + ' HTTP ' + res.status);
}
async function embedUrl(embedder, url) {
    const img = new Image();
    img.src = url;
    await img.decode();
    const out = Array.from(embedder.embed(img).embeddings[0]?.floatEmbedding || []);
    const norm = Math.hypot(...out);
    if (out.length !== 1024 || out.some((x) => !Number.isFinite(x)) || norm < 0.99 || norm > 1.01) {
        throw Error('Invalid embedding vector');
    }
    return { modelVersion: MODEL, embedding: out.map((x) => x / norm) };
}
(async () => {
    let ok = 0;
    const errors = [];
    try {
        const lib = await import('/vision_bundle.mjs');
        const files = await lib.FilesetResolver.forVisionTasks('/wasm');
        const embedder = await lib.ImageEmbedder.createFromOptions(files, {
            baseOptions: { modelAssetPath: '/models/mobilenet_v3_small.tflite', delegate: 'CPU' },
            runningMode: 'IMAGE',
            l2Normalize: true,
            quantize: false,
        });
        const list = await (await fetch('/list')).json();
        for (const item of list) {
            try {
                const vec = await embedUrl(embedder, '/img/' + encodeURIComponent(item.id));
                await postJson('/save', { id: item.id, ...vec });
                ok++;
            } catch (err) {
                errors.push({ id: item.id, message: err.message || String(err) });
            }
        }
    } catch (err) {
        errors.push({ id: 'runtime', message: err.message || String(err) });
    }
    await postJson('/done', { ok, failed: errors.length, errors });
})();
</script>
</body>
</html>`;

function findBrowser() {
    if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
        return process.env.CHROME_PATH;
    }
    return BROWSER_CANDIDATES.find((p) => existsSync(p)) || null;
}

async function readJsonBody(req) {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function sendJson(res, status, data) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(data));
}

async function handleStaticAsset(res, pathname, runtimeDir) {
    if (pathname === '/runner.html') {
        res.setHeader('Content-Type', MIME['.html']);
        return res.end(RUNNER_HTML);
    }
    let filePath = null;
    if (pathname === '/models/mobilenet_v3_small.tflite') {
        filePath = resolve(MODEL_PATH);
    } else if (pathname === '/vision_bundle.mjs' || pathname.startsWith('/wasm/')) {
        const candidate = resolve(runtimeDir, pathname.slice(1));
        if (candidate.startsWith(runtimeDir + sep)) filePath = candidate;
    }
    if (!filePath) return false;
    await stat(filePath);
    res.setHeader('Content-Type', MIME[extname(filePath)] || 'application/octet-stream');
    res.end(await readFile(filePath));
    return true;
}

function createBackfillServer(rows, byId, onDone) {
    const runtimeDir = resolve('node_modules/@mediapipe/tasks-vision');
    return http.createServer(async (req, res) => {
        try {
            const url = new URL(req.url, 'http://127.0.0.1');
            const p = url.pathname;
            if (p === '/list' && req.method === 'GET') {
                return sendJson(
                    res,
                    200,
                    rows.map((r) => ({ id: r.id, postId: r.post_id }))
                );
            }
            if (p.startsWith('/img/') && req.method === 'GET') {
                const row = byId.get(decodeURIComponent(p.slice(5)));
                if (!row) return sendJson(res, 404, { error: 'Not found' });
                const bytes = await load(row.storage_key);
                res.setHeader('Content-Type', 'image/jpeg');
                return res.end(bytes);
            }
            if (p === '/save' && req.method === 'POST') {
                const body = await readJsonBody(req);
                if (!byId.has(body.id)) return sendJson(res, 404, { error: 'Unknown image' });
                const v = vector(body);
                if (!v) return sendJson(res, 422, { error: 'Invalid embedding' });
                await transaction((d) =>
                    d.run(
                        'UPDATE post_images SET embedding=?, model_version=? WHERE id=?',
                        JSON.stringify(v),
                        MODEL,
                        body.id
                    )
                );
                return sendJson(res, 200, { ok: true });
            }
            if (p === '/done' && req.method === 'POST') {
                const summary = await readJsonBody(req);
                sendJson(res, 200, { ok: true });
                return onDone(summary);
            }
            const served = await handleStaticAsset(res, p, runtimeDir);
            if (!served) sendJson(res, 404, { error: 'Not found' });
        } catch (err) {
            console.error('[backfill-server]', err.message);
            if (!res.headersSent) sendJson(res, 500, { error: err.message });
        }
    });
}

async function runBrowserBackfill(url, timeoutMs = 120000) {
    const browserPath = findBrowser();
    if (!browserPath) {
        throw Error('Chrome/Edge binary not found. Set CHROME_PATH and retry.');
    }
    const profileDir = await mkdtemp(join(tmpdir(), 'findback-ai-backfill-'));
    const child = spawn(
        browserPath,
        [
            '--headless=new',
            '--disable-gpu-sandbox',
            '--enable-unsafe-swiftshader',
            '--no-first-run',
            '--no-default-browser-check',
            `--user-data-dir=${profileDir}`,
            url,
        ],
        { stdio: ['ignore', 'ignore', 'pipe'] }
    );
    let stderr = '';
    child.stderr.on('data', (chunk) => {
        stderr = (stderr + chunk.toString('utf8')).slice(-2000);
    });
    const cleanup = async () => {
        if (!child.killed) child.kill();
        await rm(profileDir, { recursive: true, force: true }).catch(() => {});
    };
    return { child, cleanup, timeoutMs, getStderr: () => stderr };
}

async function main() {
    if (!existsSync(resolve(MODEL_PATH))) {
        throw Error(`Missing model file: ${MODEL_PATH}`);
    }
    await init();
    let server, browser;
    try {
        console.log('DB:', dbInfo());
        const rows = await read((d) =>
            d.all(
                'SELECT id, post_id, storage_key FROM post_images WHERE embedding IS NULL OR model_version IS NULL OR model_version<>?',
                MODEL
            )
        );
        if (!rows.length) {
            console.log('All images already have embeddings. remaining=0');
            return;
        }
        console.log(`Found ${rows.length} image(s) missing embeddings.`);
        const byId = new Map(rows.map((r) => [r.id, r]));
        let resolveDone;
        const donePromise = new Promise((r) => {
            resolveDone = r;
        });
        server = createBackfillServer(rows, byId, resolveDone);
        await new Promise((r) => server.listen(0, '127.0.0.1', r));
        const { port } = server.address();
        browser = await runBrowserBackfill(`http://127.0.0.1:${port}/runner.html`);
        const timer = setTimeout(() => {
            resolveDone({
                ok: 0,
                failed: rows.length,
                errors: [{ id: 'timeout', message: `Timed out. ${browser.getStderr()}` }],
            });
        }, browser.timeoutMs);
        const summary = await donePromise;
        clearTimeout(timer);
        const remainingRow = await read((d) =>
            d.get(
                'SELECT COUNT(*) AS cnt FROM post_images WHERE embedding IS NULL OR model_version IS NULL OR model_version<>?',
                MODEL
            )
        );
        const remaining = Number(remainingRow?.cnt ?? 0);
        console.log(JSON.stringify({ updated: summary.ok, failed: summary.failed, remaining, errors: summary.errors }, null, 2));
        if (summary.failed > 0) process.exitCode = 1;
    } finally {
        if (browser) await browser.cleanup();
        if (server) await new Promise((r) => server.close(r));
        await close();
    }
}

main().catch((err) => {
    console.error(err.message);
    process.exit(1);
});
