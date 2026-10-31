import { coordinates, distance, setLocation } from './service.mjs';
import { postFor, requireRow, conflict } from '../common/helpers.mjs';
import { fail, uuid } from '../../security.mjs';
export function registerGeo(route) {
    route('GET', '/map/posts', 'public', async ({ d, q }) => {
        const rows = await d.all(
            "SELECT p.id,p.title,p.type,p.status,p.event_at,p.category_id,p.area_id,l.lat,l.lng,l.precision_m FROM posts p JOIN post_locations l ON l.post_id=p.id WHERE p.status IN ('OPEN','RESERVED') ORDER BY p.created_at DESC LIMIT 2000"
        );
        let center = null,
            radius = Number(q.get('radius') || 1000);
        if (q.has('lat') || q.has('lng')) {
            if (!q.has('lat') || !q.has('lng')) fail(422, 'INVALID_LOCATION', 'Cần đủ tọa độ.');
            center = coordinates(Number(q.get('lat')), Number(q.get('lng')));
            if (!Number.isFinite(radius) || radius < 50 || radius > 50000)
                fail(422, 'INVALID_RADIUS', 'Bán kính từ 50 đến 50000 m.');
        }
        return rows
            .filter(
                (x) =>
                    (!q.get('type') || x.type === q.get('type')) &&
                    (!q.get('categoryId') || x.category_id === q.get('categoryId')) &&
                    (!q.get('areaId') || x.area_id === q.get('areaId')) &&
                    (!q.get('from') || x.event_at >= q.get('from')) &&
                    (!q.get('to') || x.event_at.slice(0, 10) <= q.get('to')) &&
                    (!center || distance(center, x) <= radius)
            )
            .map((x) => ({ ...x, distance_m: center ? Math.round(distance(center, x)) : null }));
    });
    route('PUT', '/posts/:pid/location', 'user', async ({ d, u, p, b }) => {
        const x = await postFor(d, p.pid, u.id);
        requireRow(x.author_id === u.id);
        if (
            !['OPEN', 'PENDING', 'REJECTED'].includes(x.status) ||
            (await d.get(
                "SELECT id FROM claims WHERE (found_post_id=? OR lost_post_id=?) AND status IN ('SUBMITTED','ACCEPTED','DISPUTED')",
                x.id,
                x.id
            ))
        )
            conflict();
        if (!Object.hasOwn(b, 'location')) fail(422, 'INVALID_LOCATION', 'Thiếu vị trí.');
        await setLocation(d, x.id, b.location);
        await d.run(
            "UPDATE posts SET status='PENDING',version=version+1,moderation_reason=NULL WHERE id=?",
            x.id
        );
        return {
            location: (await d.get('SELECT * FROM post_locations WHERE post_id=?', x.id)) || null,
        };
    });
}
