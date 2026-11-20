import { coordinates, distance, setLocation } from './geolocation.service.mjs';
import { postFor, requireRow, conflict } from '../common/access.mjs';
import { fail, rate, text } from '../../middlewares/security.mjs';

const geoCache = new Map();

export async function listMapPosts({ d, q }) {
    const rows = await d.all(
        "SELECT p.id,p.title,p.description,p.type,p.status,p.has_reward,p.event_at,p.created_at,p.category_id,p.area_id,p.ward,p.location_detail,c.name AS category_name,a.name AS area_name,l.lat,l.lng,l.precision_m,(SELECT pi.id FROM post_images pi WHERE pi.post_id=p.id ORDER BY pi.sort_order ASC LIMIT 1) AS thumb_id FROM posts p JOIN post_locations l ON l.post_id=p.id JOIN categories c ON c.id=p.category_id JOIN areas a ON a.id=p.area_id WHERE p.status IN ('OPEN','RESERVED') ORDER BY p.created_at DESC LIMIT 2000"
    );
    let center = null,
        radius = Number(q.get('radius') || 1000);
    if (q.has('lat') || q.has('lng')) {
        if (!q.has('lat') || !q.has('lng')) fail(422, 'INVALID_LOCATION', 'Cần đủ tọa độ.');
        center = coordinates(Number(q.get('lat')), Number(q.get('lng')));
        if (!Number.isFinite(radius) || radius < 50 || radius > 50000)
            fail(422, 'INVALID_RADIUS', 'Bán kính từ 50 đến 50000 m.');
    }
    const term = String(q.get('q') || '')
        .trim()
        .toLocaleLowerCase('vi');
    const wardQuery = String(q.get('ward') || '')
        .trim()
        .toLocaleLowerCase('vi');
    const rewardOnly = q.get('reward') === '1';
    return rows
        .filter(
            (x) =>
                (!q.get('type') || x.type === q.get('type')) &&
                (!q.get('categoryId') || x.category_id === q.get('categoryId')) &&
                (!q.get('areaId') || x.area_id === q.get('areaId')) &&
                (!rewardOnly || !!x.has_reward) &&
                (!wardQuery || String(x.ward || '').toLocaleLowerCase('vi') === wardQuery) &&
                (!term ||
                    [x.title, x.area_name, x.ward, x.location_detail].some((v) =>
                        String(v || '')
                            .toLocaleLowerCase('vi')
                            .includes(term)
                    )) &&
                (!q.get('from') || x.event_at >= q.get('from')) &&
                (!q.get('to') || x.event_at.slice(0, 10) <= q.get('to')) &&
                (!center || distance(center, x) <= radius)
        )
        .map(({ thumb_id, has_reward, ...x }) => ({
            ...x,
            has_reward: !!has_reward,
            thumb_url: thumb_id ? `/api/v1/posts/${x.id}/images/${thumb_id}` : null,
            distance_m: center ? Math.round(distance(center, x)) : null,
        }));
}

export async function searchPlaces({ q, ip }) {
    const term = text(q.get('q') || '', 2, 120, 'Từ khóa địa điểm');
    rate('geo-search:' + ip, 30, 60000);
    const key = term.toLowerCase();
    const hit = geoCache.get(key);
    if (hit && hit.expiresAt > Date.now()) return hit.results;
    try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=vn&q=${encodeURIComponent(term)}`;
        const res = await fetch(url, {
            headers: {
                'User-Agent': 'FindBack/2.0 (Educational Lost & Found App)',
                'Accept-Language': 'vi,en',
            },
            signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) throw Error('Upstream HTTP ' + res.status);
        const data = await res.json();
        const results = (Array.isArray(data) ? data : []).map((r) => ({
            name: r.display_name,
            lat: Number(r.lat),
            lng: Number(r.lon),
        }));
        if (geoCache.size >= 500) {
            const nowMs = Date.now();
            for (const [k, v] of geoCache) if (v.expiresAt <= nowMs) geoCache.delete(k);
            if (geoCache.size >= 500) geoCache.clear();
        }
        geoCache.set(key, { results, expiresAt: Date.now() + 600000 });
        return results;
    } catch {
        fail(
            503,
            'GEO_SEARCH_UNAVAILABLE',
            'Không thể tìm kiếm địa điểm lúc này. Bạn có thể chọn nhanh khu vực hoặc bấm trực tiếp lên bản đồ.'
        );
    }
}

export async function reversePlace({ q, ip }) {
    const { lat, lng } = coordinates(Number(q.get('lat')), Number(q.get('lng')));
    rate('geo-reverse:' + ip, 30, 60000);
    const cacheKey = `rev:${lat.toFixed(3)},${lng.toFixed(3)}`;
    const hit = geoCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) return hit.result;
    try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=vi`;
        const res = await fetch(url, {
            headers: {
                'User-Agent': 'FindBack/2.0 (Educational Lost & Found App)',
                'Accept-Language': 'vi,en',
            },
            signal: AbortSignal.timeout(6000),
        });
        if (!res.ok) throw Error('Upstream HTTP ' + res.status);
        const data = await res.json();
        const result = {
            displayName: String(data?.display_name || ''),
            address: data?.address || {},
        };
        geoCache.set(cacheKey, { result, expiresAt: Date.now() + 600000 });
        return result;
    } catch {
        fail(
            503,
            'GEO_SEARCH_UNAVAILABLE',
            'Không thể xác định địa chỉ từ tọa độ lúc này.'
        );
    }
}

export async function updatePostLocation({ d, u, p, b }) {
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
}
