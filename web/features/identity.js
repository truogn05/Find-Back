function script(src) {
    return new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = src;
        el.onload = resolve;
        el.onerror = () => reject(Error('Không tải được dịch vụ xác thực.'));
        document.head.append(el);
    });
}
let google, turnstile;
export async function googleButton(el, clientId, callback) {
    if (!clientId || !el) return;
    if (!google)
        google = (
            window.google?.accounts?.id
                ? Promise.resolve()
                : script('https://accounts.google.com/gsi/client')
        ).catch((e) => {
            google = null;
            throw e;
        });
    await google;
    if (!el.isConnected) return;
    window.google.accounts.id.initialize({
        client_id: clientId,
        callback: (r) => callback(r.credential),
    });
    window.google.accounts.id.renderButton(el, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        locale: 'vi',
    });
}
export async function antiBot(el, key) {
    if (!key || !el) return;
    if (!turnstile)
        turnstile = (
            window.turnstile
                ? Promise.resolve()
                : script('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit')
        ).catch((e) => {
            turnstile = null;
            throw e;
        });
    await turnstile;
    if (!el.isConnected) return;
    const widget = window.turnstile.render(el, {
        sitekey: key,
        'response-field-name': 'turnstileToken',
    });
    return () => window.turnstile.remove(widget);
}
