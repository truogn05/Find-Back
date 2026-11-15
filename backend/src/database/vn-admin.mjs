import { readFileSync } from 'node:fs';

const RAW = JSON.parse(readFileSync(new URL('./data/vn-admin-2025.json', import.meta.url), 'utf8'));

const byCode = new Map();
const byName = new Map();

export const VN_PROVINCES = RAW.map((p) => {
    const entry = {
        code: p.code,
        name: p.name,
        zone: p.zone,
        wards: p.wards.map((w) => ({ code: w.code, name: w.name })),
        wardSet: new Set(p.wards.map((w) => w.name)),
    };
    byCode.set(entry.code, entry);
    byName.set(entry.name, entry);
    return entry;
});

export function findProvince({ code, name }) {
    if (code && byCode.has(code)) return byCode.get(code);
    if (name && byName.has(name)) return byName.get(name);
    return null;
}

export function getWardsForProvince({ code, name }) {
    const p = findProvince({ code, name });
    return p ? p.wards : [];
}

export function isValidWardForProvince({ code, name }, wardName) {
    const p = findProvince({ code, name });
    if (!p) return false;
    return p.wardSet.has(wardName);
}
