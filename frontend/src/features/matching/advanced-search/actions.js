import { api, get, post, user } from '../../../services/api.js';
import { toast } from '../../../components/toast.js';
import { choose } from '../../../components/dialog.js';
import { withLoadingOverlay } from '../../../components/loading-overlay.js';
import { shortProvince } from '../../../components/listing-card.js';
import { embed } from '../embedder.js';
import { t, tCategory } from '../../../utils/preferences.js';
import { ADV_RESULTS_PER_PAGE } from './results.js';

const wardsCache = new Map();

export async function loadWardsForSelection({ areaId, state, signal, renderCurrent }) {
    state.ward = '';
    if (!areaId) {
        state.wards = [];
        state.wardsLoading = false;
        return renderCurrent();
    }
    if (wardsCache.has(areaId)) {
        state.wards = wardsCache.get(areaId);
        state.wardsLoading = false;
        return renderCurrent();
    }
    state.wards = [];
    state.wardsLoading = true;
    renderCurrent();
    try {
        const list = await get(`/areas/${encodeURIComponent(areaId)}/wards`);
        const normalized = Array.isArray(list) ? list : [];
        wardsCache.set(areaId, normalized);
        if (!signal.aborted && state.areaId === areaId) {
            state.wards = normalized;
            state.wardsLoading = false;
            renderCurrent();
        }
    } catch {
        if (!signal.aborted && state.areaId === areaId) {
            state.wards = [];
            state.wardsLoading = false;
            renderCurrent();
        }
    }
}

export function buildFiltersSummary(state, cats, areas) {
    const typeLabel =
        state.type === 'LOST'
            ? t('explore.typeLost')
            : state.type === 'FOUND'
              ? t('explore.typeFound')
              : t('advSearch.allTypes');
    const cat = cats.find((c) => c.id === state.categoryId);
    const catLabel = cat ? tCategory(cat.name) : t('advSearch.allCategories');
    const area = areas.find((a) => a.id === state.areaId);
    const areaLabel = area
        ? state.ward
            ? `${state.ward}, ${shortProvince(area.name)}`
            : shortProvince(area.name)
        : t('common.nationwide');
    const parts = [typeLabel, catLabel, areaLabel];
    if (state.type === 'LOST' && state.hasReward) parts.push(t('explore.hasReward'));
    if (state.from || state.to) parts.push(`${state.from || '…'} → ${state.to || '…'}`);
    return parts.join(' • ');
}

export function syncInputsIntoState(root, state) {
    const areaEl = root.querySelector('#adv-area');
    const wardEl = root.querySelector('#adv-ward');
    const rewardEl = root.querySelector('#adv-has-reward');
    const fromEl = root.querySelector('#adv-date-from');
    const toEl = root.querySelector('#adv-date-to');
    if (areaEl) state.areaId = areaEl.value;
    if (wardEl) state.ward = wardEl.value;
    if (rewardEl) state.hasReward = rewardEl.checked;
    if (fromEl) state.from = fromEl.value;
    if (toEl) state.to = toEl.value;
}

function buildManualApiQuery(state, page) {
    const qs = new URLSearchParams();
    qs.set('limit', String(ADV_RESULTS_PER_PAGE));
    qs.set('page', String(page));
    if (state.type === 'LOST' || state.type === 'FOUND') qs.set('type', state.type);
    if (state.categoryId) qs.set('categoryId', state.categoryId);
    if (state.areaId) qs.set('areaId', state.areaId);
    if (state.ward) qs.set('ward', state.ward);
    if (state.type === 'LOST' && state.hasReward) qs.set('hasReward', '1');
    if (state.from) qs.set('from', state.from);
    if (state.to) qs.set('to', state.to);
    return qs.toString();
}

export async function executeManualSearch({ state, targetPage, signal, onDone }) {
    try {
        const res = await withLoadingOverlay(
            {
                title: t('advSearch.loadingManualTitle'),
                text: t('advSearch.loadingManualText'),
                iconName: 'search',
                minDurationMs: 650,
            },
            async () =>
                api(
                    '/posts?' + buildManualApiQuery(state, targetPage),
                    'GET',
                    undefined,
                    false,
                    true,
                    undefined,
                    signal
                )
        );
        const rows = res?.data || [];
        const meta = res?.meta || { page: targetPage, total: rows.length, totalPages: 1 };
        state.mode = 'manual';
        state.items = rows;
        state.page = Number(meta.page || targetPage);
        state.total = Number(meta.total || rows.length);
        state.totalPages = Math.max(1, Number(meta.totalPages || 1));
        state.view = 'results';
        onDone();
    } catch (err) {
        if (err?.name !== 'AbortError') toast(err.message || t('explore.loadError'));
    }
}

export async function executeAiSearch({ state, nav, onDone }) {
    if (!user) {
        const pick = await choose(
            t('advSearch.loginRequiredTitle'),
            t('advSearch.loginRequiredNote'),
            [
                { label: t('common.cancel'), value: 'cancel', cls: 'secondary' },
                { label: t('header.login'), value: 'login', cls: 'primary' },
            ]
        );
        if (pick === 'login') nav('/login?next=' + encodeURIComponent('/posts/search'));
        return;
    }
    if (!state.file) return toast(t('advSearch.uploadFirstError'));
    if (!state.useAi) return toast(t('advSearch.enableAiFirst'));
    const filters = Object.fromEntries(
        ['categoryId', 'areaId', 'ward', 'from', 'to']
            .filter((k) => state[k])
            .map((k) => [k, state[k]])
    );
    if (state.type === 'LOST' && state.hasReward) filters.hasReward = '1';
    try {
        const rows = await withLoadingOverlay(
            {
                title: t('advSearch.loadingAiTitle'),
                text: t('advSearch.loadingAiText'),
                iconName: 'scanEye',
                minDurationMs: 700,
            },
            async (setProgress) => {
                const vec = await embed(state.file);
                setProgress(65, t('advSearch.loadingAiCompare'));
                return post('/search/image', { ...vec, type: state.type, filters });
            }
        );
        const list = Array.isArray(rows) ? rows : [];
        state.mode = 'ai';
        state.allAiItems = list;
        state.total = list.length;
        state.totalPages = Math.max(1, Math.ceil(list.length / ADV_RESULTS_PER_PAGE));
        state.page = 1;
        state.items = list.slice(0, ADV_RESULTS_PER_PAGE);
        state.view = 'results';
        onDone();
    } catch (err) {
        if (err?.name !== 'AbortError') toast(err.message || t('explore.loadError'));
    }
}
