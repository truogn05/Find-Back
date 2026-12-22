import { origin, web, source } from './config/http.mjs';
import { streamEvents } from './realtime/messenger-events.mjs';
import http from 'node:http';
import { performance } from 'node:perf_hooks';
import { parse } from './core/body-parser.mjs';
import { readFile, stat } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { id, init, read, transaction, runWithDbMetrics } from './database/connection.mjs';
import { dispatch, isReadOnly, writeLockKey } from './core/router.mjs';
import { HttpError, fail } from './middlewares/security.mjs';
import { sendToEmail } from './integrations/email/send-email.mjs';
import { remove } from './integrations/storage/images.mjs';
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
export async function createApp({ sendRegistrationEmail = sendToEmail } = {}) {
    await init();
    return http.createServer(async (req, res) => {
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
                const reqStart = performance.now();
                const executeApi = async () => {
                    const { b, files } = await parse(req);
                    const runDb = isReadOnly(req.method, path)
                        ? read
                        : (fn) => transaction(fn, { lockKey: writeLockKey(req.method, path) });
                    return runDb((d) =>
                        dispatch(
                            {
                                d,
                                sendRegistrationEmail,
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
                };
                let metrics = null;
                const data =
                    process.env.NODE_ENV !== 'production'
                        ? await runWithDbMetrics((m) => {
                              metrics = m;
                              return executeApi();
                          })
                        : await executeApi();
                if (metrics && !res.headersSent) {
                    res.setHeader(
                        'Server-Timing',
                        `db;dur=${metrics.dbMs.toFixed(1)};desc="queries=${metrics.queries}", total;dur=${(performance.now() - reqStart).toFixed(1)}`
                    );
                }
                if (data?.__error) {
                    const e = data.__error;
                    return reply(res, e.status, {
                        error: { code: e.code, message: e.message, requestId },
                    });
                }
                if (data?.__notModified) {
                    if (data.__etag) res.setHeader('ETag', data.__etag);
                    if (data.__cacheControl) res.setHeader('Cache-Control', data.__cacheControl);
                    res.statusCode = 304;
                    return res.end();
                }
                if (data?.__image) {
                    res.setHeader('Content-Type', data.__contentType || 'image/jpeg');
                    if (data.__etag) res.setHeader('ETag', data.__etag);
                    if (data.__cacheControl) res.setHeader('Cache-Control', data.__cacheControl);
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
            if (
                relative.startsWith('functions/') ||
                relative.includes('..') ||
                relative.includes('\\')
            )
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
            } else if (relative.startsWith('src/')) {
                p = resolve(source, relative.slice(4));
                if (!p.startsWith(source + sep)) fail(404, 'NOT_FOUND', 'Không tìm thấy.');
            } else if (!p.startsWith(web + sep)) fail(404, 'NOT_FOUND', 'Không tìm thấy.');
            let st;
            try {
                st = await stat(p);
                if (!st.isFile()) throw Error();
            } catch {
                if (extname(relative)) fail(404, 'NOT_FOUND', 'Không tìm thấy tệp.');
                p = resolve(web, 'index.html');
                st = await stat(p);
            }
            res.setHeader(
                'Content-Security-Policy',
                "default-src 'self'; script-src 'self' 'wasm-unsafe-eval' https://cdn.jsdelivr.net https://accounts.google.com https://challenges.cloudflare.com; style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://accounts.google.com https://challenges.cloudflare.com; img-src 'self' blob: data: https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://*.basemaps.cartocdn.com; connect-src 'self' https://cdn.jsdelivr.net https://accounts.google.com https://challenges.cloudflare.com https://*.supabase.co wss://*.supabase.co; frame-src https://accounts.google.com https://challenges.cloudflare.com; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"
            );
            const etag = `W/"${st.size}-${Math.trunc(st.mtimeMs)}"`;
            res.setHeader('ETag', etag);
            res.setHeader(
                'Cache-Control',
                p.endsWith('index.html') || p.endsWith('sw.js')
                    ? 'no-cache'
                    : 'public, max-age=3600, must-revalidate'
            );
            res.setHeader('Content-Type', types[extname(p)] || 'application/octet-stream');
            if (req.headers['if-none-match'] === etag) {
                res.statusCode = 304;
                return res.end();
            }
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
                    ...(e instanceof HttpError && e.extra ? e.extra : {}),
                },
            });
        }
    });
}
