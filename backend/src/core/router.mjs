import { authenticate, checkLockedBearer, fail } from '../middlewares/security.mjs';
import { throwAccountLocked } from '../modules/auth/appeal.service.mjs';
import { registerV2 } from '../modules/index.mjs';
import { notfound } from '../modules/common/errors.mjs';
import { register as accounts } from '../modules/auth/auth.routes.mjs';
import { register as posts } from '../modules/posts/posts.routes.mjs';
import { register as claims } from '../modules/claims/claims.routes.mjs';
import { register as notifications } from '../modules/notifications/notifications.routes.mjs';
import { register as admin } from '../modules/admin/admin.routes.mjs';
const routes = [];
const route = (method, path, auth, fn) => {
    const keys = [];
    const re = new RegExp(
        '^' + path.replace(/:([a-zA-Z]+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$'
    );
    routes.push({ method, re, keys, auth, fn });
};
for (const register of [accounts, posts, claims, notifications, admin, registerV2]) register(route);
export function isReadOnly(method, path) {
    if (method === 'GET' || method === 'HEAD') return true;
    if (method === 'POST' && /^\/posts\/[^/]+\/view$/.test(path)) return true;
    return false;
}
export function writeLockKey(method, path) {
    if (method === 'POST' && path === '/claims') return 'claims:create';
    let m = path.match(/^\/(?:claims|handover)\/([^/]+)/);
    if (m) return 'claim:' + m[1];
    m = path.match(/^\/appointments\/([^/]+)/);
    if (m) return 'appointment:' + m[1];
    if (method !== 'GET') {
        m = path.match(/^\/posts\/([^/]+)(?:\/close)?$/);
        if (m) return 'post:' + m[1];
        m = path.match(/^\/admin\/posts\/([^/]+)\/moderate$/);
        if (m) return 'post:' + m[1];
    }
    return null;
}
export async function dispatch(ctx, path) {
    const r = routes.find((r) => r.method === ctx.req.method && r.re.test(path));
    if (!r) notfound();
    ctx.p = Object.fromEntries(r.keys.map((k, i) => [k, r.re.exec(path)[i + 1]]));
    ctx.u = r.auth === 'static' ? null : await authenticate(ctx.d, ctx.req);
    if (r.auth !== 'public' && r.auth !== 'static' && !ctx.u) {
        const locked = await checkLockedBearer(ctx.d, ctx.req);
        if (locked) await throwAccountLocked(ctx.d, locked);
        fail(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập.');
    }
    if (r.auth === 'admin' && ctx.u.role !== 'ADMIN')
        fail(403, 'FORBIDDEN', 'Bạn không có quyền quản trị.');
    return r.fn(ctx);
}
