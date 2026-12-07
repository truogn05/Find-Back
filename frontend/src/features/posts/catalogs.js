import { get } from '../../services/api.js';

const CATALOG_KEY = 'findback-catalogs:v1';
const CATALOG_TTL_MS = 86400000;

let mem = null;
let inflight = null;

function readStoredCatalogs() {
    try {
        const raw = localStorage.getItem(CATALOG_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (
            parsed &&
            Array.isArray(parsed.data) &&
            parsed.data.length === 2 &&
            Date.now() - Number(parsed.at || 0) < CATALOG_TTL_MS
        ) {
            mem = parsed;
            return parsed.data;
        }
    } catch {}
    return null;
}

export function peekCatalogs() {
    if (mem && Date.now() - mem.at < CATALOG_TTL_MS) return mem.data;
    return readStoredCatalogs();
}

export async function catalogs({ signal } = {}) {
    const cached = peekCatalogs();
    if (cached) return cached;
    if (!inflight) {
        inflight = Promise.all([get('/categories', { signal }), get('/areas', { signal })])
            .then((data) => {
                mem = { data, at: Date.now() };
                try {
                    localStorage.setItem(CATALOG_KEY, JSON.stringify(mem));
                } catch {}
                return data;
            })
            .finally(() => {
                inflight = null;
            });
    }
    return inflight;
}
