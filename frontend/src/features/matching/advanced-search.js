import { user } from '../../services/api.js';
import { toast } from '../../components/toast.js';
import { catalogs } from '../posts/catalogs.js';
import { sortCategories } from '../posts/list/views.js';
import { t } from '../../utils/preferences.js';
import { renderAdvancedSearchView } from './advanced-search/views.js';
import { ADV_RESULTS_PER_PAGE, renderSearchResultsView } from './advanced-search/results.js';
import {
    buildFiltersSummary,
    executeAiSearch,
    executeManualSearch,
    loadWardsForSelection,
    syncInputsIntoState,
} from './advanced-search/actions.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

let pageData = null;

function defaultState() {
    return {
        view: 'form',
        type: 'ALL',
        categoryId: '',
        areaId: '',
        ward: '',
        wards: [],
        wardsLoading: false,
        hasReward: false,
        from: '',
        to: '',
        file: null,
        fileName: '',
        previewUrl: '',
        useAi: true,
        mode: 'manual',
        items: [],
        allAiItems: [],
        page: 1,
        total: 0,
        totalPages: 1,
    };
}

export async function advancedSearchPage({ signal } = {}) {
    const [rawCats, areas] = await catalogs({ signal });
    const cats = sortCategories(rawCats);
    const state = defaultState();
    pageData = { cats, areas, state };
    return renderAdvancedSearchView({ cats, areas, state, isLoggedIn: Boolean(user) });
}

function bindDragEvents(root, signal, onFile) {
    for (const evtName of ['dragenter', 'dragover']) {
        root.addEventListener(
            evtName,
            (ev) => {
                const dz = ev.target.closest('#adv-dropzone');
                if (!dz) return;
                ev.preventDefault();
                dz.classList.add('is-dragover');
            },
            { signal }
        );
    }
    for (const evtName of ['dragleave', 'drop']) {
        root.addEventListener(
            evtName,
            (ev) => {
                const dz = ev.target.closest('#adv-dropzone');
                if (!dz) return;
                ev.preventDefault();
                dz.classList.remove('is-dragover');
                if (evtName === 'drop') onFile(ev.dataTransfer?.files?.[0]);
            },
            { signal }
        );
    }
}

export function mountAdvancedSearch(root, { nav }) {
    if (!pageData) return () => {};
    const { cats, areas, state } = pageData;
    const ac = new AbortController();
    const { signal } = ac;

    const revokePreview = () => {
        if (state.previewUrl) {
            URL.revokeObjectURL(state.previewUrl);
            state.previewUrl = '';
        }
    };

    const renderCurrent = () => {
        if (state.view === 'results') {
            root.innerHTML = renderSearchResultsView({
                mode: state.mode,
                items: state.items,
                page: state.page,
                total: state.total,
                totalPages: state.totalPages,
                filtersSummary: buildFiltersSummary(state, cats, areas),
                queryPreviewUrl: state.previewUrl,
            });
        } else {
            root.innerHTML = renderAdvancedSearchView({
                cats,
                areas,
                state,
                isLoggedIn: Boolean(user),
            });
        }
    };

    const onSearchDone = () => {
        renderCurrent();
        scrollTo({ top: 0, behavior: 'smooth' });
    };

    const applyFile = (file) => {
        if (!file) return;
        if (!ALLOWED_TYPES.has(file.type)) return toast(t('advSearch.invalidFileType'));
        if (file.size > MAX_IMAGE_BYTES) return toast(t('advSearch.invalidFileSize'));
        syncInputsIntoState(root, state);
        revokePreview();
        state.file = file;
        state.fileName = file.name;
        state.previewUrl = URL.createObjectURL(file);
        renderCurrent();
        toast(user ? t('advSearch.imageReadyToast') : t('advSearch.imageSelectedGuestToast'));
    };

    const goToPage = (nextPage) => {
        const clamped = Math.max(1, Math.min(state.totalPages, nextPage));
        if (clamped === state.page) return;
        if (state.mode === 'ai') {
            state.page = clamped;
            const start = (clamped - 1) * ADV_RESULTS_PER_PAGE;
            state.items = state.allAiItems.slice(start, start + ADV_RESULTS_PER_PAGE);
            return onSearchDone();
        }
        executeManualSearch({ state, targetPage: clamped, signal, onDone: onSearchDone });
    };

    root.addEventListener(
        'click',
        (ev) => {
            if (ev.target.closest('#adv-remove-img')) {
                ev.stopPropagation();
                syncInputsIntoState(root, state);
                revokePreview();
                state.file = null;
                state.fileName = '';
                return renderCurrent();
            }
            if (ev.target.closest('#adv-dropzone')) {
                return root.querySelector('#adv-file-input')?.click();
            }
            const typeBtn = ev.target.closest('[data-adv-type]');
            if (typeBtn) {
                syncInputsIntoState(root, state);
                state.type = typeBtn.dataset.advType;
                if (state.type !== 'LOST') state.hasReward = false;
                return renderCurrent();
            }
            const catBtn = ev.target.closest('[data-adv-cat]');
            if (catBtn) {
                syncInputsIntoState(root, state);
                state.categoryId = catBtn.dataset.advCat;
                return renderCurrent();
            }
            if (ev.target.closest('#adv-manual-btn')) {
                syncInputsIntoState(root, state);
                return executeManualSearch({ state, targetPage: 1, signal, onDone: onSearchDone });
            }
            if (ev.target.closest('#adv-ai-btn')) {
                syncInputsIntoState(root, state);
                return executeAiSearch({ state, nav, onDone: onSearchDone });
            }
            if (ev.target.closest('#adv-edit-filters, #adv-empty-edit')) {
                state.view = 'form';
                return renderCurrent();
            }
            const pgBtn = ev.target.closest('[data-adv-page]');
            if (pgBtn && !pgBtn.disabled) goToPage(Number(pgBtn.dataset.advPage));
        },
        { signal }
    );

    root.addEventListener(
        'keydown',
        (ev) => {
            if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.closest('#adv-dropzone')) {
                ev.preventDefault();
                root.querySelector('#adv-file-input')?.click();
            }
        },
        { signal }
    );

    root.addEventListener(
        'change',
        (ev) => {
            if (ev.target.id === 'adv-file-input') return applyFile(ev.target.files?.[0]);
            if (ev.target.id === 'adv-area') {
                syncInputsIntoState(root, state);
                state.areaId = ev.target.value;
                return loadWardsForSelection({
                    areaId: state.areaId,
                    state,
                    signal,
                    renderCurrent,
                });
            }
            if (ev.target.id === 'adv-ward') state.ward = ev.target.value;
            if (ev.target.id === 'adv-has-reward') state.hasReward = ev.target.checked;
            if (ev.target.id === 'adv-date-from') state.from = ev.target.value;
            if (ev.target.id === 'adv-date-to') state.to = ev.target.value;
            if (ev.target.id === 'adv-ai-feature') {
                syncInputsIntoState(root, state);
                state.useAi = ev.target.checked;
                renderCurrent();
            }
        },
        { signal }
    );

    bindDragEvents(root, signal, applyFile);

    return () => {
        ac.abort();
        revokePreview();
        pageData = null;
    };
}
