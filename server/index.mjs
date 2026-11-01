import { startJobs } from './modules/notifications/jobs.mjs';
import { streamEvents } from './modules/messenger/events.mjs';
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { id, init, transaction, now } from './db.mjs';
import { dispatch } from './routes.mjs';
import { HttpError, fail } from './security.mjs';
import { remove } from './storage.mjs';
const PORT = Number(process.env.PORT || 3000),
    prod = process.env.NODE_ENV === 'production',
    origin = process.env.FRONTEND_ORIGIN || `http://localhost:${PORT}`,
    web = resolve('web');
if (
    prod &&
    (!process.env.DATABASE_URL || !process.env.PROXY_SECRET || !process.env.FRONTEND_ORIGIN)
)
    throw Error('Production requires DATABASE_URL, PROXY_SECRET, FRONTEND_ORIGIN');
await init();
const types = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.webmanifest': 'application/manifest+json',
    '.wasm': 'application/wasm',
    '.tflite': 'application/octet-stream',
    '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg',
    '.png': 'image/png',
    '.map': 'application/json',
};
function reply(res, status, obj) {
    res.statusCode = status;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(obj));
}
async function parse(req) {
    if (!['POST', 'PATCH', 'PUT'].includes(req.method)) return { b: {}, files: [] };
    const ct = req.headers['content-type'] || '',
        multi = ct.startsWith('multipart/form-data');
    let size = 0;
    const chunks = [];
    for await (const chunk of req) {
        size += chunk.length;
        if (size > (multi ? 16 * 1024 * 1024 : 65536))
            fail(413, 'BODY_TOO_LARGE', 'Dữ liệu vượt quá giới hạn.');
        chunks.push(chunk);
    }
    const buf = Buffer.concat(chunks);
    if (!buf.length) return { b: {}, files: [] };
    if (!multi) {
        if (!ct.includes('application/json')) fail(415, 'CONTENT_TYPE', 'Cần JSON.');
        try {
            const b = JSON.parse(buf);
            if (!b || typeof b !== 'object' || Array.isArray(b)) throw Error();
            return { b, files: [] };
        } catch {
            fail(400, 'INVALID_JSON', 'Dữ liệu JSON không hợp lệ.');
        }
    }
    const boundary = ct.match(/boundary=(?:"([^"]+)"|([^;]+))/);
    if (!boundary) fail(400, 'INVALID_MULTIPART', 'Thiếu ranh giới dữ liệu.');
    const token = Buffer.from('--' + (boundary[1] || boundary[2]));
    let pos = 0,
        b = null;
    const files = [];
    while (buf.subarray(pos, pos + token.length).equals(token)) {
        pos += token.length;
        if (buf.toString('ascii', pos, pos + 2) === '--') break;
        pos += 2;
        const h = buf.indexOf('\r\n\r\n', pos);
        if (h < 0 || h - pos > 8192) fail(400, 'INVALID_MULTIPART', 'Phần dữ liệu không hợp lệ.');
        const headers = buf.toString('utf8', pos, h);
        const name = headers.match(/(?:^|;\s*)name="([^"]+)"/im)?.[1];
        const end = buf.indexOf(Buffer.concat([Buffer.from('\r\n'), token]), h + 4);
        if (end < 0) fail(400, 'INVALID_MULTIPART', 'Dữ liệu thiếu.');
        const data = buf.subarray(h + 4, end);
        if (name === 'payload') {
            if (b || data.length > 65536) fail(422, 'INVALID_FIELD', 'Payload không hợp lệ.');
            try {
                b = JSON.parse(data);
            } catch {
                fail(400, 'INVALID_JSON', 'Payload JSON không hợp lệ.');
            }
        } else if (name === 'images') {
            files.push(data);
            if (files.length > 3) fail(422, 'INVALID_FIELD', 'Tối đa 3 ảnh.');
        } else fail(422, 'INVALID_FIELD', 'Phần dữ liệu không được hỗ trợ.');
        pos = end + 2;
    }
    if (!b || typeof b !== 'object' || Array.isArray(b))
        fail(422, 'INVALID_FIELD', 'Thiếu payload.');
    return { b, files };
}
const server = http.createServer(async (req, res) => {
    const requestId = id(),
        newKeys = [];
    res.setHeader('X-Request-Id', requestId);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    try {
        const url = new URL(req.url, 'http://local');
        if (url.pathname.startsWith('/api/v1/')) {
            res.setHeader('Cache-Control', 'no-store');
            const path = url.pathname.slice(7);
            if (
                path !== '/health' &&
                process.env.PROXY_SECRET &&
                req.headers['x-proxy-secret'] !== process.env.PROXY_SECRET
            )
                fail(403, 'PROXY_REQUIRED', 'Truy cập qua giao diện FindBack.');
            if (!['GET', 'HEAD'].includes(req.method) && req.headers.origin !== origin)
                fail(403, 'INVALID_ORIGIN', 'Nguồn yêu cầu không hợp lệ.');
            if (path === '/messenger/events' && req.method === 'GET')
                return await streamEvents(req, res);
            const { b, files } = await parse(req);
            const data = await transaction((d) =>
                dispatch(
                    {
                        d,
                        req,
                        res,
                        b,
                        files,
                        q: url.searchParams,
                        requestId,
                        newKeys,
                        ip: req.socket.remoteAddress,
                    },
                    path
                )
            );
            if (data?.__error) {
                const e = data.__error;
                return reply(res, e.status, {
                    error: { code: e.code, message: e.message, requestId },
                });
            }
            if (data?.__image) {
                res.setHeader('Content-Type', 'image/jpeg');
                return res.end(data.__image);
            }
            if (data?.__page) return reply(res, 200, data.__page);
            if (path === '/auth/logout') {
                res.statusCode = 204;
                return res.end();
            }
            return reply(
                res,
                req.method === 'POST' &&
                    ['/posts', '/claims', '/auth/register', '/reports'].includes(path)
                    ? 201
                    : 200,
                { data }
            );
        }
        if (!['GET', 'HEAD'].includes(req.method))
            fail(405, 'METHOD', 'Phương thức không được hỗ trợ.');
        let relative = decodeURIComponent(url.pathname).replace(/^\/+/, '');
        if (relative.startsWith('functions/') || relative.includes('..') || relative.includes('\\'))
            fail(404, 'NOT_FOUND', 'Không tìm thấy.');
        let p = resolve(web, relative || 'index.html');
        if (relative === 'vision_bundle.mjs' || relative.startsWith('wasm/')) {
            const runtime = resolve('node_modules/@mediapipe/tasks-vision');
            p = resolve(runtime, relative);
            if (!p.startsWith(runtime + sep)) fail(404, 'NOT_FOUND', 'Không tìm thấy.');
        } else if (relative.startsWith('vendor/leaflet/')) {
            const leafletDist = resolve('node_modules/leaflet/dist');
            p = resolve(leafletDist, relative.slice('vendor/leaflet/'.length));
            if (!p.startsWith(leafletDist + sep)) fail(404, 'NOT_FOUND', 'Không tìm thấy.');
        } else if (!p.startsWith(web + sep)) fail(404, 'NOT_FOUND', 'Không tìm thấy.');
        try {
            if (!(await stat(p)).isFile()) throw Error();
        } catch {
            if (extname(relative)) fail(404, 'NOT_FOUND', 'Không tìm thấy tệp.');
            p = resolve(web, 'index.html');
        }
        res.setHeader(
            'Content-Security-Policy',
            "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://accounts.google.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://accounts.google.com https://challenges.cloudflare.com; img-src 'self' blob: data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://*.basemaps.cartocdn.com; connect-src 'self' https://cdn.jsdelivr.net https://accounts.google.com https://challenges.cloudflare.com; frame-src https://accounts.google.com https://challenges.cloudflare.com; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
        );
        res.setHeader('Content-Type', types[extname(p)] || 'application/octet-stream');
        res.end(req.method === 'HEAD' ? undefined : await readFile(p));
    } catch (e) {
        for (const key of newKeys) await remove(key).catch(() => {});
        if (res.headersSent) return res.end();
        if (!(e instanceof HttpError))
            console.error(`[${requestId}] ${e.code || e.name}: ${e.message?.slice(0, 160)}`);
        reply(res, e.status || 503, {
            error: {
                code: e.code && e instanceof HttpError ? e.code : 'SERVICE_ERROR',
                message:
                    e instanceof HttpError
                        ? e.message
                        : 'Hệ thống tạm thời không xử lý được yêu cầu.',
                requestId,
            },
        });
    }
});
startJobs();
server.listen(PORT, () =>
    console.log(
        `FindBack: http://localhost:${PORT} | ${process.env.DATABASE_URL ? 'PostgreSQL' : 'SQLite'}`
    )
);
// Retry removal of superseded images; no deletion if an image is still referenced.
setInterval(
    () =>
        transaction(async (d) => {
            for (const j of await d.all(
                "SELECT * FROM cleanup_jobs WHERE status='PENDING' AND next_attempt_at<=? AND attempts<5 LIMIT 10",
                now()
            )) {
                if (await d.get('SELECT id FROM post_images WHERE storage_key=?', j.storage_key))
                    continue;
                try {
                    await remove(j.storage_key);
                    await d.run("UPDATE cleanup_jobs SET status='DONE' WHERE id=?", j.id);
                } catch {
                    await d.run(
                        'UPDATE cleanup_jobs SET attempts=attempts+1,last_error=?,next_attempt_at=? WHERE id=?',
                        'storage error',
                        new Date(Date.now() + 60000).toISOString(),
                        j.id
                    );
                }
            }
        }).catch(() => {}),
    60000
).unref();
