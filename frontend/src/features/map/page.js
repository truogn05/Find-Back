import { initial, DEFAULT_ZOOM, MIN_ZOOM, VIETNAM_BOUNDS, library, attachTiles } from './leaflet-runtime.js';
import { icon } from '../../components/icons.js';
import { formatNumber, t } from '../../utils/preferences.js';
import { MAP_PAGE_SIZE, renderMapWorkspaceMarkup, renderMapList, renderPreviewCard } from './workspace/panel-view.js';
import { loadWardsForArea, matchAndFillAddress, applyDefaultUserLocation } from './workspace/address-filter.js';
import { flyToVisibleCenter, renderMapMarkers, createPrecisionCircle } from './workspace/markers.js';
import { bindMapEvents } from './workspace/events.js';

function queryMapEls(root) {
    return {
        workspaceEl: root.querySelector('.map-workspace'),
        leftPanel: root.querySelector('#map-left-panel'),
        toggleSidebarBtn: root.querySelector('#map-toggle-sidebar'),
        keywordInput: root.querySelector('#map-keyword'),
        advBtn: root.querySelector('#map-adv-btn'),
        advCount: root.querySelector('#map-adv-count'),
        advBox: root.querySelector('#map-adv-box'),
        areaSelect: root.querySelector('#map-area'),
        wardSelect: root.querySelector('#map-ward'),
        fillMyAddrBtn: root.querySelector('#map-fill-my-addr'),
        catSelect: root.querySelector('#map-category'),
        fromInput: root.querySelector('#map-from'),
        toInput: root.querySelector('#map-to'),
        postsListEl: root.querySelector('#map-posts-list'),
        paginationEl: root.querySelector('#map-posts-pagination'),
        previewEl: root.querySelector('#map-active-preview'),
        resultBadge: root.querySelector('#map-result-badge'),
        statLostEl: root.querySelector('#map-stat-lost'),
        statFoundEl: root.querySelector('#map-stat-found'),
        searchBoundsBtn: root.querySelector('#map-search-bounds'),
        mobileToggleBtn: root.querySelector('#map-mobile-toggle'),
    };
}

async function resolveInitialViewport(user, get, isDisposed) {
    const addr = String(user?.address || '').trim();
    if (addr.length >= 2) {
        try {
            const places = await get('/geo/search?q=' + encodeURIComponent(addr));
            if (!isDisposed() && Array.isArray(places) && places.length) {
                return { coords: [places[0].lat, places[0].lng], zoom: 14 };
            }
        } catch {}
    }
    return { coords: initial, zoom: DEFAULT_ZOOM };
}

export async function mapPage(root, ctx) {
    const { get, esc, toast, user } = ctx;
    const [cats, areas] = await Promise.all([get('/categories'), get('/areas')]);
    const focusPostId = new URLSearchParams(location.search).get('postId');
    root.innerHTML = renderMapWorkspaceMarkup(areas, cats, esc);

    const els = queryMapEls(root);
    const state = {
        map: null,
        markersLayer: null,
        precisionCircle: null,
        disposed: false,
        resizeTimer: null,
        keywordTimer: null,
        quickType: '',
        quickReward: false,
        searchInBounds: false,
        selectedId: null,
        sidebarCollapsed: false,
        mobileShowingMap: false,
        currentPage: 1,
        cachedRows: [],
    };
    const markersByPostId = new Map();
    const isDisposed = () => state.disposed;
    const isPanelCoveringLeft = () => window.innerWidth >= 1024 && !state.sidebarCollapsed;
    const visibleRows = () =>
        !state.searchInBounds || !state.map
            ? state.cachedRows
            : state.cachedRows.filter((p) => state.map.getBounds().contains([p.lat, p.lng]));

    const loadWards = (areaId) => loadWardsForArea({ get, esc, wardSelect: els.wardSelect, areaId, isDisposed });
    const matchAddress = (rawText) => matchAndFillAddress({ rawText, areas, areaSelect: els.areaSelect, wardSelect: els.wardSelect, loadWards, isDisposed });
    const renderCurrentList = () => {
        state.currentPage = renderMapList(els.postsListEl, els.paginationEl, visibleRows(), { currentPage: state.currentPage, selectedId: state.selectedId, esc });
    };
    const closePreview = () => {
        state.selectedId = null;
        els.previewEl.hidden = true;
        els.previewEl.innerHTML = '';
        if (state.precisionCircle && state.map) { state.map.removeLayer(state.precisionCircle); state.precisionCircle = null; }
        root.querySelectorAll('.fb-marker-wrap, .map-post-card').forEach((el) => el.classList.remove('is-selected'));
    };
    const toggleMobileView = (forceShowMap) => {
        state.mobileShowingMap = typeof forceShowMap === 'boolean' ? forceShowMap : !state.mobileShowingMap;
        els.leftPanel.classList.toggle('is-mobile-hidden', state.mobileShowingMap);
        els.mobileToggleBtn.innerHTML = `${icon(state.mobileShowingMap ? 'list' : 'map', 'ico-sm')}<span>${esc(t(state.mobileShowingMap ? 'map.viewList' : 'map.viewMap'))}</span>`;
        setTimeout(() => !state.disposed && state.map?.invalidateSize(), 150);
    };
    const selectPost = (id, scrollCard = false) => {
        const p = state.cachedRows.find((x) => x.id === id);
        if (!p || !state.map || !window.L) return;
        state.selectedId = id;
        const shown = visibleRows();
        const idx = shown.findIndex((x) => x.id === id);
        if (idx >= 0) {
            const targetPage = Math.floor(idx / MAP_PAGE_SIZE) + 1;
            if (targetPage !== state.currentPage) { state.currentPage = targetPage; renderCurrentList(); }
        }
        root.querySelectorAll('.fb-marker-wrap').forEach((el) => el.classList.toggle('is-selected', el.dataset.pinId === id));
        root.querySelectorAll('.map-post-card').forEach((card) => {
            const active = card.dataset.cardId === id;
            card.classList.toggle('is-selected', active);
            if (active && scrollCard) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
        if (state.precisionCircle) state.map.removeLayer(state.precisionCircle);
        const { circle, radiusM } = createPrecisionCircle(state.map, p);
        state.precisionCircle = circle;
        flyToVisibleCenter(state.map, [p.lat, p.lng], 15, 0.75, isPanelCoveringLeft);
        els.previewEl.hidden = false;
        els.previewEl.innerHTML = renderPreviewCard(p, radiusM, esc);
        if (window.innerWidth < 1024 && !state.mobileShowingMap) toggleMobileView(true);
    };
    const refreshView = (shouldFitBounds = false) => {
        const shown = visibleRows();
        renderCurrentList();
        renderMapMarkers({ map: state.map, markersLayer: state.markersLayer, markersByPostId, items: shown, selectedId: state.selectedId, shouldFitBounds, isPanelCoveringLeft, esc, onSelect: selectPost });
        els.resultBadge.textContent = t('map.countBadge', { count: formatNumber(shown.length) });
        els.statLostEl.textContent = String(shown.filter((p) => p.type === 'LOST').length);
        els.statFoundEl.textContent = String(shown.filter((p) => p.type === 'FOUND').length);
    };
    const fetchPosts = async (shouldFitBounds = false) => {
        const count = [els.areaSelect.value, els.wardSelect.value, els.catSelect.value, els.fromInput.value, els.toInput.value].filter(Boolean).length;
        els.advCount.textContent = String(count);
        els.advCount.hidden = count === 0;
        const q = new URLSearchParams();
        if (els.keywordInput.value.trim()) q.set('q', els.keywordInput.value.trim());
        if (state.quickType) q.set('type', state.quickType);
        if (state.quickReward) q.set('reward', '1');
        for (const [k, el] of [['areaId', els.areaSelect], ['ward', els.wardSelect], ['categoryId', els.catSelect], ['from', els.fromInput], ['to', els.toInput]]) {
            if (el.value) q.set(k, el.value);
        }
        const rows = await get('/map/posts?' + q);
        if (state.disposed) return;
        state.cachedRows = Array.isArray(rows) ? rows : [];
        state.currentPage = 1;
        if (state.selectedId && !state.cachedRows.some((r) => r.id === state.selectedId)) closePreview();
        refreshView(shouldFitBounds);
    };
    const runFetch = (fit = false) => fetchPosts(fit).catch((e) => toast(e.message));
    const onWindowResize = () => {
        clearTimeout(state.resizeTimer);
        state.resizeTimer = setTimeout(() => !state.disposed && state.map?.invalidateSize(), 180);
    };

    try {
        const [L, viewport] = await Promise.all([library(), resolveInitialViewport(user, get, isDisposed)]);
        if (state.disposed || !root.querySelector('#map-main')) return () => {};
        state.map = L.map(root.querySelector('#map-main'), { zoomControl: false, center: viewport.coords, zoom: viewport.zoom, minZoom: MIN_ZOOM, maxBounds: VIETNAM_BOUNDS, maxBoundsViscosity: 1.0 });
        L.control.zoom({ position: 'bottomright' }).addTo(state.map);
        attachTiles(L, state.map);
        state.markersLayer = L.layerGroup().addTo(state.map);
        if (isPanelCoveringLeft()) state.map.panBy([-220, 0], { animate: false });
        requestAnimationFrame(() => !state.disposed && state.map?.invalidateSize());
        state.resizeTimer = setTimeout(() => !state.disposed && state.map?.invalidateSize(), 250);
        window.addEventListener('resize', onWindowResize);
        bindMapEvents({ root, els, state, ctx, viewport, isDisposed, isPanelCoveringLeft, loadWards, matchAddress, runFetch, refreshView, selectPost, closePreview, toggleMobileView, renderCurrentList });
        const applied = !focusPostId ? await applyDefaultUserLocation({ user, get, areas, areaSelect: els.areaSelect, wardSelect: els.wardSelect, loadWards, matchAddress, isDisposed }) : false;
        if (state.disposed) return () => {};
        await fetchPosts(applied);
        if (!state.disposed && focusPostId) selectPost(focusPostId, true);
    } catch (e) {
        const x = root.querySelector('#map-main');
        if (x) x.textContent = e.message;
        toast(e.message);
    }
    return () => {
        state.disposed = true;
        window.removeEventListener('resize', onWindowResize);
        document.body.classList.remove('is-map-page');
        clearTimeout(state.resizeTimer);
        clearTimeout(state.keywordTimer);
        state.map?.remove();
    };
}
