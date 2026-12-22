import { t } from '../i18n/index.js';

// Live session state is shared by all pages.
export const API_BASE = '/api/v1';
export const DEFAULT_TIMEOUT_MS = 15000;

const USER_HINT_KEY = 'findback-user-hint:v1';
const SWR_FRESH_MS = 30000;
const SWR_STALE_MS = 300000;
const SWR_MAX = 60;

export let user = null;
export let token = null;
let refreshing = null;
let onAccountLocked = null;
export function setAccountLockedHandler(fn) {
    onAccountLocked = typeof fn === 'function' ? fn : null;
}
function attachLockedInfo(error, errObj) {
    error.lockReason = errObj?.lockReason || '';
    error.appealToken = errObj?.appealToken || '';
    error.hasPendingAppeal = Boolean(errObj?.hasPendingAppeal);
    error.displayName = errObj?.displayName || '';
    error.email = errObj?.email || '';
}
const swrCache = new Map();
const inflightPrefetch = new Map();

function saveUserHint(u) {
    try {
        if (!u) {
            localStorage.removeItem(USER_HINT_KEY);
            return;
        }
        localStorage.setItem(
            USER_HINT_KEY,
            JSON.stringify({
                id: u.id,
                displayName: u.displayName || '',
                username: u.username || '',
                email: u.email || '',
                role: u.role || 'USER',
                avatarDataUrl: u.avatarDataUrl || '',
            })
        );
    } catch {}
}

export function getCachedUserHint() {
    try {
        const raw = localStorage.getItem(USER_HINT_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export function peekApiCache(path) {
    const entry = swrCache.get(path);
    if (!entry) return null;
    const age = Date.now() - entry.at;
    if (age >= SWR_STALE_MS) {
        swrCache.delete(path);
        return null;
    }
    return { data: entry.data, fresh: age < SWR_FRESH_MS };
}

export function setApiCache(path, data) {
    if (swrCache.size >= SWR_MAX && !swrCache.has(path)) {
        const oldestKey = swrCache.keys().next().value;
        if (oldestKey !== undefined) swrCache.delete(oldestKey);
    }
    swrCache.set(path, { data, at: Date.now() });
}

export function invalidateApiCache(prefix = '') {
    if (!prefix) {
        swrCache.clear();
        return;
    }
    for (const k of swrCache.keys()) {
        if (k.startsWith(prefix)) swrCache.delete(k);
    }
}

export function prefetchApi(path) {
    if (peekApiCache(path)?.fresh || inflightPrefetch.has(path)) return;
    const p = api(path)
        .then((res) => {
            setApiCache(path, res);
            return res;
        })
        .catch(() => null)
        .finally(() => inflightPrefetch.delete(path));
    inflightPrefetch.set(path, p);
}

export function setSession(nextToken, nextUser) {
    const prevId = user?.id || null;
    token = nextToken;
    user = nextUser;
    saveUserHint(nextUser);
    if (prevId !== (nextUser?.id || null)) {
        invalidateApiCache();
    }
}
export function setUser(nextUser) {
    user = nextUser;
    saveUserHint(nextUser);
}

async function fetchWithTimeout(
    path,
    options = {},
    timeoutMs = DEFAULT_TIMEOUT_MS,
    externalSignal
) {
    if (externalSignal?.aborted) {
        throw Object.assign(new Error('Aborted'), { name: 'AbortError' });
    }
    let timedOut = false;
    const controller = new AbortController();
    const timer = setTimeout(() => {
        timedOut = true;
        controller.abort();
    }, timeoutMs);
    const onAbort = () => controller.abort();
    externalSignal?.addEventListener('abort', onAbort, { once: true });
    try {
        return await fetch(API_BASE + path, { ...options, signal: controller.signal });
    } catch (err) {
        if (err?.name === 'AbortError' && timedOut) {
            const timeoutErr = Error(t('common.requestTimeout'));
            timeoutErr.code = 'REQUEST_TIMEOUT';
            timeoutErr.status = 408;
            throw timeoutErr;
        }
        throw err;
    } finally {
        clearTimeout(timer);
        externalSignal?.removeEventListener('abort', onAbort);
    }
}

export async function refresh() {
    if (!refreshing)
        refreshing = (async () => {
            const r = await fetchWithTimeout('/auth/refresh', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: '{}',
            });
            if (!r.ok) {
                try {
                    const j = await r.json();
                    if (j?.error?.code === 'ACCOUNT_LOCKED') {
                        onAccountLocked?.(j.error);
                    }
                } catch {}
                token = null;
                user = null;
                saveUserHint(null);
                return false;
            }
            const { data } = await r.json();
            token = data.accessToken;
            user = data.user;
            saveUserHint(user);
            return true;
        })()
            .catch(() => {
                saveUserHint(null);
                return false;
            })
            .finally(() => (refreshing = null));
    return refreshing;
}

export async function api(
    path,
    method = 'GET',
    body,
    raw = false,
    retry = true,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    signal
) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined && !(body instanceof FormData))
        headers['Content-Type'] = 'application/json';
    const r = await fetchWithTimeout(
        path,
        {
            method,
            headers,
            body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
        },
        timeoutMs,
        signal
    );
    if (r.status === 401 && retry && token && !path.startsWith('/auth/') && (await refresh()))
        return api(path, method, body, raw, false, timeoutMs, signal);
    if (!r.ok) {
        let j;
        try {
            j = await r.json();
        } catch {}
        const error = Error(j?.error?.message || t('common.networkError'));
        error.code = j?.error?.code;
        error.status = r.status;
        if (error.code === 'ACCOUNT_LOCKED') {
            attachLockedInfo(error, j?.error);
            if (!path.startsWith('/auth/login') && !path.startsWith('/auth/google') && user) {
                onAccountLocked?.(j?.error);
            }
        }
        throw error;
    }
    if (method !== 'GET' && method !== 'HEAD') {
        invalidateApiCache();
    }
    return raw ? r.blob() : r.status === 204 ? null : r.json();
}
export const get = async (p, opts = {}) =>
        (await api(p, 'GET', undefined, false, true, DEFAULT_TIMEOUT_MS, opts?.signal)).data,
    post = async (p, b = {}, opts = {}) =>
        (await api(p, 'POST', b, false, true, DEFAULT_TIMEOUT_MS, opts?.signal))?.data;
