import { esc } from '../../components/ui.js';
import { getLocale, t } from '../../utils/preferences.js';

function script(src) {
    return new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = src;
        el.onload = resolve;
        el.onerror = () => reject(Error(t('auth.authScriptError')));
        document.head.append(el);
    });
}

const GOOGLE_G_SVG =
    '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"/><path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3c-1.07.72-2.44 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.09A12 12 0 0 0 12 24Z"/><path fill="#FBBC05" d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28V6.63H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.37l4-3.09Z"/><path fill="#EA4335" d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.27 6.63l4 3.09C6.22 6.86 8.87 4.75 12 4.75Z"/></svg>';

let google, turnstile;

export async function googleButton(el, clientId, callback, onUnconfigured) {
    if (!el) return;
    el.innerHTML = `<div class="auth-google-slot"><button type="button" class="auth-google-btn">${GOOGLE_G_SVG}<span>${esc(t('auth.googleContinue'))}</span></button><div class="auth-gis-overlay" aria-hidden="true"></div></div>`;

    const btn = el.querySelector('.auth-google-btn');
    const overlay = el.querySelector('.auth-gis-overlay');

    if (!clientId) {
        overlay.remove();
        btn.addEventListener('click', () => {
            onUnconfigured?.(t('auth.googleUnavailable'));
        });
        return;
    }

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

    const width = Math.max(240, Math.min(440, Math.round(el.clientWidth || 360)));
    window.google.accounts.id.renderButton(overlay, {
        theme: 'outline',
        size: 'large',
        width,
        text: 'continue_with',
        locale: getLocale(),
    });

    btn.addEventListener('click', () => {
        window.google.accounts.id.prompt();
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
