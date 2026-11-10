import { id, now } from '../../database/connection.mjs';
import { fail, text, uuid, rate } from '../../middlewares/security.mjs';
import { requireRow, conflict } from '../common/access.mjs';
import { approximate } from '../geolocation/geolocation.service.mjs';
import { vector, MODEL } from '../matching/scoring.mjs';

export const listWatches = async ({ d, u }) =>
    (await d.all('SELECT * FROM watches WHERE user_id=? ORDER BY created_at DESC', u.id)).map(
        (x) => ({ ...x, embedding: undefined, hasEmbedding: !!x.embedding })
    );

export async function createWatch({ d, u, b }) {
    rate('watch:' + u.id, 20, 3600000);
    if (Number((await d.get('SELECT COUNT(*) AS n FROM watches WHERE user_id=?', u.id)).n) >= 20)
        conflict('Tối đa 20 theo dõi.');
    const keyword = text(b.keyword || '', 0, 120, 'Từ khóa');
    let loc = null;
    if (b.lat != null || b.lng != null) loc = approximate(b.lat, b.lng);
    const radius = Number(b.radius || 1000),
        days = Number(b.days || 30);
    if (
        !Number.isInteger(radius) ||
        radius < 100 ||
        radius > 50000 ||
        !Number.isInteger(days) ||
        days < 1 ||
        days > 90
    )
        fail(422, 'INVALID_WATCH', 'Bán kính hoặc thời hạn không hợp lệ.');
    const v = vector(b);
    if (!keyword && !b.categoryId && !loc && !v)
        fail(422, 'INVALID_WATCH', 'Cần ít nhất một tiêu chí.');
    if (b.categoryId)
        requireRow(await d.get('SELECT id FROM categories WHERE id=?', uuid(b.categoryId)));
    const wid = id();
    await d.run(
        'INSERT INTO watches(id,user_id,keyword,category_id,lat,lng,radius_m,expires_at,embedding,model_version,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',
        wid,
        u.id,
        keyword,
        b.categoryId || null,
        loc?.lat ?? null,
        loc?.lng ?? null,
        radius,
        new Date(Date.now() + days * 86400000).toISOString(),
        v ? JSON.stringify(v) : null,
        v ? MODEL : null,
        now()
    );
    return { id: wid };
}

export async function deleteWatch({ d, u, p }) {
    await d.run('DELETE FROM watches WHERE id=? AND user_id=?', uuid(p.wid), u.id);
    return { ok: true };
}
