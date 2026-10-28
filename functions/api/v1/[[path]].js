export async function onRequest({ request, env }) {
    if (!env.API_ORIGIN || !env.PROXY_SECRET)
        return new Response('API chưa cấu hình', { status: 503 });
    const incoming = new URL(request.url),
        target = new URL(incoming.pathname + incoming.search, env.API_ORIGIN);
    const headers = new Headers(request.headers);
    headers.delete('host');
    headers.delete('content-length');
    headers.set('x-proxy-secret', env.PROXY_SECRET);
    const result = await fetch(target, {
        method: request.method,
        headers,
        body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
        redirect: 'manual',
    });
    const out = new Headers(result.headers);
    out.set('Cache-Control', 'no-store');
    return new Response(result.body, { status: result.status, headers: out });
}
