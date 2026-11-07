import { distance } from '../geolocation/geolocation.service.mjs';
import { fail } from '../../middlewares/security.mjs';
export const MODEL = 'mobilenet-v3-small-f32-v1';
export function vector(f) {
    if (!f || f.embedding == null) return null;
    const v = f.embedding;
    if (
        f.modelVersion !== MODEL ||
        !Array.isArray(v) ||
        v.length !== 1024 ||
        v.some((x) => typeof x !== 'number' || !Number.isFinite(x))
    )
        fail(422, 'INVALID_EMBEDDING', 'Vector ảnh không đúng phiên bản hoặc kích thước.');
    const n = Math.hypot(...v);
    if (n < 0.99 || n > 1.01) fail(422, 'INVALID_EMBEDDING', 'Vector ảnh chưa chuẩn hóa.');
    return v.map((x) => x / n);
}
export function similarity(a, b) {
    return Math.max(0, Math.min(1, (1 + a.reduce((s, x, i) => s + x * b[i], 0)) / 2));
}
export function score(a, b, va, vb) {
    const lost = a.type === 'LOST' ? a : b,
        found = a.type === 'FOUND' ? a : b;
    const h = (Date.parse(found.event_at) - Date.parse(lost.event_at)) / 3600000;
    if (h < -24 || Math.abs(h) > 720) return null;
    const C = +(a.category_id === b.category_id),
        L =
            a.location && b.location
                ? Math.exp(-distance(a.location, b.location) / 500)
                : a.area_id === b.area_id
                  ? 1
                  : a.zone === b.zone
                    ? 0.5
                    : 0,
        T = Math.exp(-Math.abs(h) / 168);
    const base = 0.15 * C + 0.15 * L + 0.1 * T;
    let V = null;
    for (const x of va) for (const y of vb) V = Math.max(V ?? 0, similarity(x, y));
    return {
        method: V === null ? 'METADATA' : 'AI',
        score: V === null ? base / 0.4 : base + 0.6 * V,
        visual: V,
        category: C,
        location: L,
        time: T,
    };
}
