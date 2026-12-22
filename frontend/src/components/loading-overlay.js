import { icon } from './icons.js';

let overlayEl = null;

function ensureOverlay() {
    if (overlayEl && overlayEl.isConnected) return overlayEl;
    const el = document.createElement('div');
    el.id = 'fb-loading-overlay';
    el.className = 'fb-loading-overlay';
    el.hidden = true;
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.innerHTML = `<div class="fb-loading-card">
        <div class="fb-loading-visual">
            <div class="fb-loading-ring" aria-hidden="true"></div>
            <div class="fb-loading-icon-wrap" id="fb-loading-icon">${icon('scanEye', 'fb-loading-ico', '1.85')}</div>
        </div>
        <h3 class="fb-loading-title" id="fb-loading-title">Đang xử lý...</h3>
        <p class="fb-loading-text" id="fb-loading-text">Vui lòng chờ trong giây lát.</p>
        <div class="fb-loading-track"><div class="fb-loading-bar" id="fb-loading-bar"></div></div>
    </div>`;
    document.body.appendChild(el);
    overlayEl = el;
    return el;
}

function setProgressWidth(pct) {
    const el = ensureOverlay();
    const bar = el.querySelector('#fb-loading-bar');
    if (!bar) return;
    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    bar.style.width = `${clamped}%`;
}

export function showLoadingOverlay({
    title = 'Đang xử lý...',
    text = 'Vui lòng chờ trong giây lát.',
    iconName = 'scanEye',
    progress = 12,
} = {}) {
    const el = ensureOverlay();
    const titleEl = el.querySelector('#fb-loading-title');
    const textEl = el.querySelector('#fb-loading-text');
    const iconWrap = el.querySelector('#fb-loading-icon');
    if (titleEl) titleEl.textContent = title;
    if (textEl) textEl.textContent = text;
    if (iconWrap) iconWrap.innerHTML = icon(iconName, 'fb-loading-ico', '1.85');
    el.hidden = false;
    setProgressWidth(0);
    requestAnimationFrame(() => setProgressWidth(progress));
}

export function updateLoadingOverlay({ title, text, progress } = {}) {
    if (!overlayEl || overlayEl.hidden) return;
    if (title != null) {
        const titleEl = overlayEl.querySelector('#fb-loading-title');
        if (titleEl) titleEl.textContent = title;
    }
    if (text != null) {
        const textEl = overlayEl.querySelector('#fb-loading-text');
        if (textEl) textEl.textContent = text;
    }
    if (progress != null) setProgressWidth(progress);
}

export function hideLoadingOverlay() {
    if (!overlayEl) return;
    overlayEl.hidden = true;
    setProgressWidth(0);
}

export async function withLoadingOverlay(
    { title, text, iconName = 'scanEye', minDurationMs = 650 } = {},
    taskFn
) {
    const minMs = Math.max(500, Number(minDurationMs) || 650);
    const start = Date.now();
    showLoadingOverlay({ title, text, iconName, progress: 18 });
    const midTimer = setTimeout(() => updateLoadingOverlay({ progress: 60 }), Math.round(minMs * 0.45));
    try {
        const result = await taskFn((pct, nextText) => {
            updateLoadingOverlay({ progress: pct, text: nextText });
        });
        updateLoadingOverlay({ progress: 92 });
        const elapsed = Date.now() - start;
        if (elapsed < minMs) {
            await new Promise((resolve) => setTimeout(resolve, minMs - elapsed));
        }
        updateLoadingOverlay({ progress: 100 });
        await new Promise((resolve) => setTimeout(resolve, 90));
        return result;
    } finally {
        clearTimeout(midTimer);
        hideLoadingOverlay();
    }
}
