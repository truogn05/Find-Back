import { fail } from '../../middlewares/security.mjs';
export function coordinates(lat, lng) {
    if (
        typeof lat !== 'number' ||
        typeof lng !== 'number' ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        Math.abs(lat) > 90 ||
        Math.abs(lng) > 180
    )
        fail(422, 'INVALID_LOCATION', 'Tọa độ không hợp lệ.');
    return { lat, lng };
}
export function distance(a, b) {
    const rad = Math.PI / 180;
    const h =
        Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
        Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
    return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}
// Store only the publicly shareable point; do not retain the precise original.
export function approximate(lat, lng, precision = 150) {
    coordinates(lat, lng);
    const p = Math.min(5000, Math.max(100, Number(precision) || 150));
    const dy = p / 111320,
        dx = p / (111320 * Math.max(0.01, Math.cos((lat * Math.PI) / 180)));
    return {
        lat: Math.max(-90, Math.min(90, Math.round(lat / dy) * dy)),
        lng: Math.max(-180, Math.min(180, Math.round(lng / dx) * dx)),
        precision_m: Math.round(p),
    };
}
export async function setLocation(d, pid, location) {
    if (location === undefined) return;
    if (location === null) return d.run('DELETE FROM post_locations WHERE post_id=?', pid);
    const a = approximate(location.lat, location.lng, location.precision);
    await d.run(
        'INSERT INTO post_locations(post_id,lat,lng,precision_m) VALUES(?,?,?,?) ON CONFLICT(post_id) DO UPDATE SET lat=excluded.lat,lng=excluded.lng,precision_m=excluded.precision_m',
        pid,
        a.lat,
        a.lng,
        a.precision_m
    );
}
