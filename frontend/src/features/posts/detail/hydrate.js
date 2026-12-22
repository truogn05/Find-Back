import { post } from '../../../services/api.js';
import { esc } from '../../../components/ui.js';
import { toast } from '../../../components/toast.js';
import { renderCategoryFallback } from '../../../components/category-fallback.js';
import { library as loadLeaflet, attachTiles } from '../../map/leaflet-runtime.js';
import { formatPhoneDisplay, relativeTime } from '../../../utils/format.js';
import { t } from '../../../utils/preferences.js';

export function hydrateMiniMap(mapBox, isDisposed, onMap) {
    const lat = Number(mapBox.dataset.lat);
    const lng = Number(mapBox.dataset.lng);
    const radius = Number(mapBox.dataset.radius) || 150;
    loadLeaflet()
        .then((L) => {
            if (isDisposed() || !mapBox.isConnected) return;
            const instance = L.map(mapBox, {
                zoomControl: false,
                dragging: false,
                scrollWheelZoom: false,
                doubleClickZoom: false,
                boxZoom: false,
                keyboard: false,
                touchZoom: false,
                tap: false,
            }).setView([lat, lng], 16);
            mapBox.classList.add('is-static');
            attachTiles(L, instance);
            L.circle([lat, lng], {
                radius,
                color: '#ef4444',
                weight: 2,
                dashArray: '6 6',
                fillColor: '#ef4444',
                fillOpacity: 0.14,
                interactive: false,
            }).addTo(instance);
            L.circleMarker([lat, lng], {
                radius: 8,
                color: '#ffffff',
                weight: 3,
                fillColor: '#ef4444',
                fillOpacity: 1,
                interactive: false,
            }).addTo(instance);
            setTimeout(() => instance?.invalidateSize(), 120);
            onMap(instance);
        })
        .catch(() => {});
}

function renderRelatedCard(r) {
    const loc = [r.ward, r.areaName].filter(Boolean).join(', ');
    const isFound = r.type === 'FOUND';
    const thumb = r.images?.length
        ? `<img src="${esc(r.images[0].url)}" alt="${esc(r.title)}" loading="lazy">`
        : renderCategoryFallback(r.categoryName, { size: 'sm' });
    const typeText = t(isFound ? 'post.typeFoundUpper' : 'post.typeLostUpper');
    return `<a href="/posts/${esc(r.id)}" data-nav class="fb-related-card">
        <div class="fb-related-thumb">
            ${thumb}
            <span class="fb-pill-type fb-related-badge ${isFound ? 'is-found' : 'is-lost'}">${esc(typeText)}</span>
        </div>
        <div class="fb-related-body">
            <h3>${esc(r.title)}</h3>
            <small>${esc(loc)} · ${esc(relativeTime(r.createdAt))}</small>
        </div>
    </a>`;
}

export function hydrateRelated(relGrid, pid, isDisposed, get) {
    get(`/posts/${pid}/related`)
        .then((items) => {
            if (isDisposed() || !relGrid.isConnected) return;
            if (!Array.isArray(items) || !items.length) {
                relGrid.innerHTML = `<p class="fb-related-empty">${esc(t('post.relatedEmpty'))}</p>`;
                return;
            }
            relGrid.innerHTML = items.slice(0, 4).map(renderRelatedCard).join('');
        })
        .catch(() => {
            if (!isDisposed() && relGrid.isConnected) relGrid.innerHTML = '';
        });
}

export async function copyPhoneNumber(phoneBtn) {
    const num = phoneBtn.dataset.phone || '';
    try {
        await navigator.clipboard?.writeText(num);
        toast(t('post.copiedPhone', { phone: formatPhoneDisplay(num) }));
    } catch {
        toast(t('post.phoneToast', { phone: formatPhoneDisplay(num) }));
    }
}

export async function togglePostSave(saveBtn, pageEl, pid, user, nav) {
    if (!user) return nav('/login?next=' + encodeURIComponent(location.pathname));
    try {
        const res = await post(`/posts/${pid}/save`, {});
        saveBtn.classList.toggle('is-saved', !!res.saved);
        const lbl = pageEl.querySelector('#detail-save-label');
        if (lbl) lbl.textContent = t(res.saved ? 'post.saved' : 'post.savePost');
        toast(t(res.saved ? 'post.savedToast' : 'post.unsavedToast'));
    } catch (err) {
        toast(err.message);
    }
}
