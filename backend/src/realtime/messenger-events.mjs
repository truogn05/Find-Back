import { read, now } from '../database/connection.mjs';
import { authenticate, fail } from '../middlewares/security.mjs';

const pendingPresence = new Map();

async function flushPresence() {
    if (!pendingPresence.size) return;
    const entries = [...pendingPresence.entries()];
    pendingPresence.clear();
    const placeholders = entries.map(() => '(?,?)').join(',');
    const params = entries.flat();
    try {
        await read((d) =>
            d.run(
                `INSERT INTO presence(user_id,seen_at) VALUES ${placeholders} ON CONFLICT(user_id) DO UPDATE SET seen_at=excluded.seen_at`,
                ...params
            )
        );
    } catch {}
}

const flushTimer = setInterval(flushPresence, 20000);
flushTimer.unref?.();

// Authenticated, short-lived server-sent events. REST persists every message;
// reconnect always reloads state, so no correctness depends on event delivery.
export async function streamEvents(req, res) {
    const u = await read((d) => authenticate(d, req));
    if (!u) fail(401, 'UNAUTHORIZED', 'Vui lòng đăng nhập.');
    pendingPresence.set(u.id, now());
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
        const a = await read((d) => authenticate(d, req));
        if (!a) break;
        pendingPresence.set(a.id, now());
        res.write('event: sync\ndata: {}\n\n');
    }
    if (!closed) res.end();
}
