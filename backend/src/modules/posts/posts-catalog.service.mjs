import { getWardsForProvince } from '../../database/vn-admin.mjs';
import { uuid } from '../../middlewares/security.mjs';
import { need } from '../common/errors.mjs';

const CATALOG_TTL_MS = 3600000;
let categoriesCache = null;
let areasCache = null;
const wardsCache = new Map();

export async function listCategoriesCached(d, res) {
    res?.setHeader('Cache-Control', 'public, max-age=3600');
    if (categoriesCache && categoriesCache.expiresAt > Date.now()) {
        return categoriesCache.data;
    }
    const data = await d.all('SELECT id,name FROM categories WHERE active=1 ORDER BY name');
    categoriesCache = { data, expiresAt: Date.now() + CATALOG_TTL_MS };
    return data;
}

export async function listAreasCached(d, res) {
    res?.setHeader('Cache-Control', 'public, max-age=3600');
    if (areasCache && areasCache.expiresAt > Date.now()) {
        return areasCache.data;
    }
    const data = await d.all('SELECT id,name,zone,code FROM areas WHERE active=1 ORDER BY zone,name');
    areasCache = { data, expiresAt: Date.now() + CATALOG_TTL_MS };
    return data;
}

export async function listAreaWardsCached(d, rawAid, res) {
    const aid = uuid(rawAid);
    const cached = wardsCache.get(aid);
    if (cached && cached.expiresAt > Date.now()) {
        res?.setHeader('Cache-Control', 'public, max-age=3600');
        return cached.data;
    }
    const area = need(await d.get('SELECT id,name,code FROM areas WHERE id=? AND active=1', aid));
    const data = getWardsForProvince({ code: area.code, name: area.name });
    wardsCache.set(aid, { data, expiresAt: Date.now() + CATALOG_TTL_MS });
    res?.setHeader('Cache-Control', 'public, max-age=3600');
    return data;
}
