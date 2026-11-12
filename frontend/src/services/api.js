// Live session state is shared by all pages.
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

export async function refresh() {
    if (!refreshing)
        refreshing = (async () => {
            const r = await fetch('/api/v1/auth/refresh', {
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
export async function api(path, method = 'GET', body, raw = false, retry = true) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined && !(body instanceof FormData))
        headers['Content-Type'] = 'application/json';
    const r = await fetch('/api/v1' + path, {
        method,
        headers,
        body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
    });
    if (r.status === 401 && retry && token && !path.startsWith('/auth/') && (await refresh()))
        return api(path, method, body, raw, false);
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
