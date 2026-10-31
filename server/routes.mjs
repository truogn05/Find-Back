import { authenticate, fail } from './security.mjs';
import { registerV2 } from './modules/index.mjs';
import { notfound } from './modules/legacy/services.mjs';
import { register as accounts } from './modules/legacy/accounts.mjs';
import { register as posts } from './modules/legacy/posts.mjs';
import { register as claims } from './modules/legacy/claims.mjs';
import { register as notifications } from './modules/legacy/notifications.mjs';
import { register as admin } from './modules/legacy/admin.mjs';
const routes = [];
const route = (method, path, auth, fn) => {
    const keys = [];
    const re = new RegExp(
        '^' + path.replace(/:([a-zA-Z]+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$'
    );
    routes.push({ method, re, keys, auth, fn });
};
for (const register of [accounts, posts, claims, notifications, admin, registerV2]) register(route);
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
