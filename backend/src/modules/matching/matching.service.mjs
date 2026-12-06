import { MODEL, score } from './scoring.mjs';
import { selectPost } from '../posts/posts.repository.mjs';
import { postViews } from '../posts/posts.service.mjs';
import { notice } from '../notifications/notification.service.mjs';

async function vectors(d, p) {
    return (
        await d.all(
            'SELECT embedding FROM post_images WHERE post_id=? AND model_version=?',
            p,
            MODEL
        )
    ).map((x) => JSON.parse(x.embedding));
}
async function matches(d, p, u, notify = false) {
    if (p.status !== 'OPEN') return { ai: [], metadata: [] };
    const va = await vectors(d, p.id);
    p.location = await d.get('SELECT * FROM post_locations WHERE post_id=?', p.id);
    const candidates = await d.all(
        selectPost +
            " WHERE p.status='OPEN' AND p.type<>? AND p.author_id<>? AND p.event_at BETWEEN ? AND ?",
        p.type,
        p.author_id,
        new Date(Date.parse(p.event_at) - 2592000000).toISOString(),
        new Date(Date.parse(p.event_at) + 2592000000).toISOString()
    );
    const all = [];
    for (const b of candidates) {
        b.location = await d.get('SELECT * FROM post_locations WHERE post_id=?', b.id);
        const s = score(p, b, va, await vectors(d, b.id));
        if (s) all.push({ b, ...s });
    }
    all.sort(
        (a, b) =>
            b.score - a.score ||
            b.b.created_at.localeCompare(a.b.created_at) ||
            a.b.id.localeCompare(b.b.id)
    );
    const selected = [
        ...all.filter((x) => x.method === 'AI').slice(0, 10),
        ...all.filter((x) => x.method === 'METADATA').slice(0, 10),
    ];
    const views = await postViews(
        d,
        selected.map((x) => x.b),
        u
    );
    const viewById = new Map(views.map((v) => [v.id, v]));
    const result = { ai: [], metadata: [] };
    for (const x of selected) {
        const { b, ...s } = x;
        result[s.method === 'AI' ? 'ai' : 'metadata'].push({
            ...s,
            post: viewById.get(b.id),
        });
        if (
            notify &&
            s.method === 'AI' &&
            s.score >= 0.8 &&
            s.visual >= 0.8 &&
            process.env.ENABLE_AI_ALERTS === '1'
        ) {
            const lost = p.type === 'LOST' ? p : b,
                found = p.type === 'FOUND' ? p : b;
            for (const target of [lost, found])
                await notice(d, target.author_id, `match:${lost.id}:${found.id}:${MODEL}`, 'MATCH', {
                    postId: target.id,
                });
        }
    }
    return result;
}

export { vectors, matches };
