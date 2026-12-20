import {
    getLocale,
    isLocaleLoaded,
    loadLocale,
    syncStaticShellLocale,
    t,
    tCategory,
} from '../i18n/index.js';
import {
    formatDate,
    formatDateTime,
    formatNumber,
    formatRelativeTime,
    formatTime,
    intlLocale,
} from '../i18n/intl.js';

export {
    formatDate,
    formatDateTime,
    formatNumber,
    formatRelativeTime,
    formatTime,
    getLocale,
    intlLocale,
    isLocaleLoaded,
    loadLocale,
    syncStaticShellLocale,
    t,
    tCategory,
};

const THEME_KEY = 'fb_theme';
const CACHE_PREFIX = 'fb_settings_cache:';

export function getTheme() {
    try {
        return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
        return 'light';
    }
}

export function applyTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = normalized;
    try {
        localStorage.setItem(THEME_KEY, normalized);
    } catch {}
    return normalized;
}

export function applyLocale(locale) {
    return loadLocale(locale);
}

export async function syncPreferencesFromUser(u) {
    if (!u) return;
    if (u.theme === 'dark' || u.theme === 'light') applyTheme(u.theme);
    if (u.locale === 'en' || u.locale === 'vi') {
        await loadLocale(u.locale).catch(() => {});
    }
}

export function readSettingsCache(userId) {
    if (!userId) return null;
    try {
        const raw = localStorage.getItem(CACHE_PREFIX + userId);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function writeSettingsCache(userId, patch) {
    if (!userId) return;
    try {
        const prev = readSettingsCache(userId) || {};
        localStorage.setItem(
            CACHE_PREFIX + userId,
            JSON.stringify({ ...prev, ...patch, updatedAt: Date.now() })
        );
    } catch {}
}

export function clearSettingsCache() {
    try {
        const keys = [];
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && k.startsWith(CACHE_PREFIX)) keys.push(k);
        }
        for (const k of keys) localStorage.removeItem(k);
    } catch {}
}
