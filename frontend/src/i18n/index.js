const LOCALE_KEY = 'fb_locale';
const SUPPORTED = new Set(['vi', 'en']);

const CATEGORY_KEY_MAP = {
    'Ví & Giấy tờ': 'category.wallets',
    'Điện thoại & Laptop': 'category.electronics',
    'Thú cưng': 'category.pets',
    'Chìa khóa': 'category.keys',
    'Balo & Túi xách': 'category.bags',
    'Trang sức': 'category.jewelry',
    Khác: 'category.other',
};

const dictCache = new Map();
const inflightFetches = new Map();
let activeLocale = null;
let switchSeq = 0;

function normalizeLocale(raw) {
    const s = String(raw || '').trim().toLowerCase();
    if (s.startsWith('en')) return 'en';
    if (s.startsWith('vi')) return 'vi';
    return null;
}

export function getLocale() {
    if (activeLocale && SUPPORTED.has(activeLocale)) return activeLocale;
    try {
        const stored = normalizeLocale(localStorage.getItem(LOCALE_KEY));
        if (stored) return stored;
    } catch {}
    if (typeof navigator !== 'undefined') {
        const browser = normalizeLocale(navigator.language || navigator.languages?.[0]);
        if (browser) return browser;
    }
    return 'vi';
}

export function isLocaleLoaded(lang) {
    return dictCache.has(normalizeLocale(lang) || 'vi');
}

function fetchLocaleFile(target) {
    if (dictCache.has(target)) return Promise.resolve(dictCache.get(target));
    if (inflightFetches.has(target)) return inflightFetches.get(target);
    const promise = (async () => {
        const res = await fetch(`/i18n/${target}.json`, { cache: 'default' });
        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        if (!json || typeof json !== 'object' || Array.isArray(json)) {
            throw new Error('Invalid locale JSON');
        }
        dictCache.set(target, json);
        return json;
    })().finally(() => {
        inflightFetches.delete(target);
    });
    inflightFetches.set(target, promise);
    return promise;
}

function lookup(dict, key) {
    if (!dict || typeof dict !== 'object') return undefined;
    if (Object.prototype.hasOwnProperty.call(dict, key)) return dict[key];
    const parts = String(key).split('.');
    let cur = dict;
    for (const part of parts) {
        if (cur && typeof cur === 'object' && Object.prototype.hasOwnProperty.call(cur, part)) {
            cur = cur[part];
        } else {
            return undefined;
        }
    }
    return typeof cur === 'string' ? cur : undefined;
}

function interpolate(template, params) {
    if (!params || typeof params !== 'object') return template;
    return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, name) =>
        Object.prototype.hasOwnProperty.call(params, name) ? String(params[name] ?? '') : match
    );
}

export function t(key, params) {
    const loc = activeLocale || getLocale();
    const dict = dictCache.get(loc);
    const val = lookup(dict, key);
    if (typeof val !== 'string') {
        console.warn('[i18n] Missing key:', key, 'locale:', loc);
        return key;
    }
    return interpolate(val, params);
}

export function tCategory(rawName) {
    const key = CATEGORY_KEY_MAP[String(rawName || '').trim()];
    if (!key) return String(rawName || '');
    return t(key);
}

export function syncStaticShellLocale() {
    if (typeof document === 'undefined') return;
    const loc = activeLocale || getLocale();
    document.documentElement.lang = loc;
    const titleVal = lookup(dictCache.get(loc), 'common.pageTitle');
    if (typeof titleVal === 'string') document.title = titleVal;
    for (const el of document.querySelectorAll('[data-i18n]')) {
        const key = el.getAttribute('data-i18n');
        if (key) el.textContent = t(key);
    }
    for (const el of document.querySelectorAll('[data-i18n-placeholder]')) {
        const key = el.getAttribute('data-i18n-placeholder');
        if (key) el.setAttribute('placeholder', t(key));
    }
    for (const el of document.querySelectorAll('[data-i18n-aria]')) {
        const key = el.getAttribute('data-i18n-aria');
        if (key) el.setAttribute('aria-label', t(key));
    }
    for (const el of document.querySelectorAll('[data-i18n-title]')) {
        const key = el.getAttribute('data-i18n-title');
        if (key) el.setAttribute('title', t(key));
    }
}

export async function loadLocale(lang) {
    const target = normalizeLocale(lang) || 'vi';
    const seq = ++switchSeq;
    await fetchLocaleFile(target);
    if (seq !== switchSeq) {
        return { applied: false, stale: true, locale: activeLocale || getLocale() };
    }
    activeLocale = target;
    try {
        localStorage.setItem(LOCALE_KEY, target);
    } catch {}
    syncStaticShellLocale();
    return { applied: true, stale: false, locale: target };
}
