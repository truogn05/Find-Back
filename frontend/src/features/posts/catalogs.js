import { get } from '../../services/api.js';

const CATALOG_KEY = 'findback-catalogs:v1';
const CATALOG_TTL_MS = 86400000;

let mem = null;
let inflight = null;

function isOtherCategory(c) {
    const name = String(c?.name || '').trim().toLocaleLowerCase('vi');
    const slug = String(c?.slug || '').trim().toLowerCase();
    return name === 'khác' || slug === 'other' || slug === 'khac';
}

function sortCategoriesOtherLast(cats) {
    if (!Array.isArray(cats)) return [];
    const regular = [];
    const other = [];
    for (const c of cats) {
        if (isOtherCategory(c)) other.push(c);
        else regular.push(c);
    }
    return [...regular, ...other];
}

function normalizeCatalogPair(pair) {
    return [sortCategoriesOtherLast(pair?.[0]), Array.isArray(pair?.[1]) ? pair[1] : []];
}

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
            mem = { data: normalizeCatalogPair(parsed.data), at: parsed.at };
            return mem.data;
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
            .then((raw) => {
                const data = normalizeCatalogPair(raw);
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
