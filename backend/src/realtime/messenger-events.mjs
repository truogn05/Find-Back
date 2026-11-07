import { transaction, now } from '../database/connection.mjs';
import { authenticate, fail } from '../middlewares/security.mjs';
// Authenticated, short-lived server-sent events. REST persists every message;
// reconnect always reloads state, so no correctness depends on event delivery.
export async function streamEvents(req, res) {
    const u = await transaction((d) => authenticate(d, req));
    if (!u) fail(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập.');
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
    });
    res.write('event: ready\ndata: {}\n\n');
    let closed = false;
    res.on('close', () => {
        closed = true;
    });
    const until = Date.now() + 25000;
    while (!closed && Date.now() < until) {
        await new Promise((r) => setTimeout(r, 1800));
        if (closed) break;
        const ok = await transaction(async (d) => {
            const a = await authenticate(d, req);
            if (!a) return false;
            await d.run(
                'INSERT INTO presence(user_id,seen_at) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET seen_at=excluded.seen_at',
                a.id,
                now()
            );
            return true;
        });
        if (!ok) break;
        res.write('event: sync\ndata: {}\n\n');
    }
    if (!closed) res.end();
}
