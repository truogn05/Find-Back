// Live session state is shared by all pages.
export const API_BASE = '/api/v1';
export const DEFAULT_TIMEOUT_MS = 15000;

export let user = null;
export let token = null;
let refreshing = null;

export function setSession(nextToken, nextUser) {
    token = nextToken;
    user = nextUser;
}
export function setUser(nextUser) {
    user = nextUser;
}

async function fetchWithTimeout(path, options = {}, timeoutMs = DEFAULT_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
        return await fetch(API_BASE + path, { ...options, signal: controller.signal });
    } catch (err) {
        if (err?.name === 'AbortError') {
            const timeoutErr = Error('Yêu cầu quá thời gian chờ. Vui lòng thử lại.');
            timeoutErr.code = 'REQUEST_TIMEOUT';
            timeoutErr.status = 408;
            throw timeoutErr;
        }
        throw err;
    } finally {
        clearTimeout(timer);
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
                token = null;
                user = null;
                return false;
            }
            const { data } = await r.json();
            token = data.accessToken;
            user = data.user;
            return true;
        })()
            .catch(() => false)
            .finally(() => (refreshing = null));
    return refreshing;
}

export async function api(
    path,
    method = 'GET',
    body,
    raw = false,
    retry = true,
    timeoutMs = DEFAULT_TIMEOUT_MS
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
        timeoutMs
    );
    if (r.status === 401 && retry && token && !path.startsWith('/auth/') && (await refresh()))
        return api(path, method, body, raw, false, timeoutMs);
    if (!r.ok) {
        let j;
        try {
            j = await r.json();
        } catch {}
        const error = Error(j?.error?.message || 'Không thể kết nối hệ thống.');
        error.code = j?.error?.code;
        error.status = r.status;
        throw error;
    }
    return raw ? r.blob() : r.status === 204 ? null : r.json();
}
export const get = async (p) => (await api(p)).data,
    post = async (p, b = {}) => (await api(p, 'POST', b))?.data;
