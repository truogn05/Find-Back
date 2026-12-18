import { icon } from '../../../components/icons.js';
import { resetWardSelect } from './address-filter.js';
import { flyToVisibleCenter } from './markers.js';

function bindFillMyAddress({ els, ctx, isDisposed, matchAddress, runFetch }) {
    const { get, toast, user } = ctx;
    els.fillMyAddrBtn.onclick = async () => {
        const profileAddr = String(user?.address || '').trim();
        if (profileAddr && (await matchAddress(profileAddr))) {
            toast('Đã điền địa chỉ từ hồ sơ của bạn.');
            return runFetch(false);
        }
        if (!navigator.geolocation) return toast('Trình duyệt không hỗ trợ lấy vị trí để điền địa chỉ.');
        els.fillMyAddrBtn.disabled = true;
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                try {
                    const res = await get(`/geo/reverse?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`);
                    if (isDisposed()) return;
                    const a = res?.address || {};
                    const combined = [a.suburb, a.quarter, a.town, a.city_district, a.county, a.city, a.state, res?.displayName]
                        .filter(Boolean)
                        .join(', ');
                    const ok = await matchAddress(combined);
                    if (isDisposed()) return;
                    if (ok) {
                        toast('Đã điền địa chỉ từ vị trí hiện tại của bạn.');
                        runFetch(false);
                    } else toast('Không khớp được Tỉnh/TP từ vị trí hiện tại.');
                } catch (err) {
                    toast(err.message);
                } finally {
                    if (!isDisposed()) els.fillMyAddrBtn.disabled = false;
                }
            },
            () => {
                if (!isDisposed()) els.fillMyAddrBtn.disabled = false;
                toast('Không lấy được vị trí thiết bị để điền địa chỉ.');
            }
        );
    };
}

function bindListAndPreviewEvents({ root, els, state, ctx, resetAllFilters, selectPost, closePreview, renderCurrentList }) {
    const { nav } = ctx;
    els.postsListEl.onclick = (e) => {
        if (e.target.closest('#map-empty-reset')) return resetAllFilters();
        const locateBtn = e.target.closest('[data-locate-id]');
        if (locateBtn) { e.stopPropagation(); return selectPost(locateBtn.dataset.locateId, false); }
        const card = e.target.closest('[data-card-id]');
        if (card) nav('/posts/' + card.dataset.cardId);
    };
    const setPinHover = (e, on) => {
        const locateBtn = e.target.closest('[data-locate-id]');
        if (!locateBtn || (e.relatedTarget && locateBtn.contains(e.relatedTarget))) return;
        root.querySelector(`.fb-marker-wrap[data-pin-id="${locateBtn.dataset.locateId}"]`)?.classList.toggle('is-hovered', on);
    };
    els.postsListEl.onmouseover = (e) => setPinHover(e, true);
    els.postsListEl.onmouseout = (e) => setPinHover(e, false);
    els.previewEl.onclick = (e) => e.target.closest('#map-preview-close') && closePreview();
    if (els.paginationEl) {
        els.paginationEl.onclick = (e) => {
            const pageBtn = e.target.closest('[data-map-page]');
            if (!pageBtn || pageBtn.disabled) return;
            const next = Math.max(1, Math.floor(Number(pageBtn.dataset.mapPage) || 1));
            if (next === state.currentPage) return;
            state.currentPage = next;
            renderCurrentList();
            els.postsListEl.scrollTop = 0;
        };
    }
}

export function bindMapEvents({
    root,
    els,
    state,
    ctx,
    viewport,
    isDisposed,
    isPanelCoveringLeft,
    loadWards,
    matchAddress,
    runFetch,
    refreshView,
    selectPost,
    closePreview,
    toggleMobileView,
    renderCurrentList,
}) {
    const { toast } = ctx;
    let userLocationMarker = null;

    state.map.on('moveend', () => {
        if (!state.searchInBounds) return;
        state.currentPage = 1;
        refreshView(false);
    });
    els.keywordInput.oninput = () => {
        clearTimeout(state.keywordTimer);
        state.keywordTimer = setTimeout(() => runFetch(true), 240);
    };
    els.advBtn.onclick = () => {
        const nextHidden = !els.advBox.hidden;
        els.advBox.hidden = nextHidden;
        els.advBtn.classList.toggle('is-open', !nextHidden);
        els.advBtn.setAttribute('aria-expanded', String(!nextHidden));
    };
    root.querySelector('#map-adv-done').onclick = () => {
        els.advBox.hidden = true;
        els.advBtn.classList.remove('is-open');
        els.advBtn.setAttribute('aria-expanded', 'false');
    };
    root.querySelectorAll('[data-qtype]').forEach((btn) => {
        btn.onclick = () => {
            state.quickType = btn.dataset.qtype;
            root.querySelectorAll('[data-qtype]').forEach((b) => b.classList.toggle('is-active', b.dataset.qtype === state.quickType));
            runFetch(true);
        };
    });
    root.querySelector('#map-quick-reward').onclick = (e) => {
        state.quickReward = !state.quickReward;
        e.currentTarget.classList.toggle('is-active', state.quickReward);
        runFetch(true);
    };
    els.areaSelect.onchange = async () => {
        await loadWards(els.areaSelect.value);
        if (!isDisposed()) runFetch(true);
    };
    bindFillMyAddress({ els, ctx, isDisposed, matchAddress, runFetch });
    els.wardSelect.onchange = () => runFetch(true);
    els.catSelect.onchange = () => runFetch(true);
    els.fromInput.onchange = () => runFetch(true);
    els.toInput.onchange = () => runFetch(true);

    const resetAllFilters = () => {
        els.keywordInput.value = '';
        els.areaSelect.value = '';
        resetWardSelect(els.wardSelect);
        els.catSelect.value = '';
        els.fromInput.value = '';
        els.toInput.value = '';
        state.quickType = '';
        state.quickReward = false;
        state.searchInBounds = false;
        root.querySelector('#map-quick-reward').classList.remove('is-active');
        els.searchBoundsBtn.classList.remove('is-active');
        root.querySelectorAll('[data-qtype]').forEach((b) => b.classList.toggle('is-active', b.dataset.qtype === ''));
        closePreview();
        state.map.setView(viewport.coords, viewport.zoom, { animate: false });
        if (isPanelCoveringLeft()) state.map.panBy([-220, 0], { animate: false });
        runFetch(false);
    };
    root.querySelector('#map-reset').onclick = resetAllFilters;
    bindListAndPreviewEvents({ root, els, state, ctx, resetAllFilters, selectPost, closePreview, renderCurrentList });

    els.toggleSidebarBtn.onclick = () => {
        state.sidebarCollapsed = !state.sidebarCollapsed;
        els.leftPanel.classList.toggle('is-collapsed', state.sidebarCollapsed);
        els.workspaceEl.classList.toggle('is-sidebar-collapsed', state.sidebarCollapsed);
        els.toggleSidebarBtn.innerHTML = icon(state.sidebarCollapsed ? 'panelLeftOpen' : 'panelLeftClose', 'ico-md');
        const label = state.sidebarCollapsed ? 'Mở rộng danh sách' : 'Thu gọn danh sách';
        els.toggleSidebarBtn.title = label;
        els.toggleSidebarBtn.setAttribute('aria-label', label);
    };
    els.searchBoundsBtn.onclick = () => {
        state.searchInBounds = !state.searchInBounds;
        els.searchBoundsBtn.classList.toggle('is-active', state.searchInBounds);
        state.currentPage = 1;
        refreshView(false);
        toast(state.searchInBounds ? 'Đang lọc theo khung bản đồ hiện tại' : 'Đã tắt lọc theo khung bản đồ');
    };
    root.querySelector('#map-my-loc').onclick = () => {
        if (!navigator.geolocation) return toast('Trình duyệt không hỗ trợ định vị.');
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                if (isDisposed() || !state.map || !window.L) return;
                const { latitude: lat, longitude: lng } = pos.coords;
                if (userLocationMarker) state.map.removeLayer(userLocationMarker);
                userLocationMarker = window.L.circleMarker([lat, lng], {
                    radius: 8, color: '#ffffff', weight: 3, fillColor: '#2563eb', fillOpacity: 1,
                }).addTo(state.map).bindTooltip('Vị trí của bạn', { direction: 'top' });
                flyToVisibleCenter(state.map, [lat, lng], 14, 0.85, isPanelCoveringLeft);
                toast('Đã định vị vị trí hiện tại của bạn.');
            },
            () => toast('Không lấy được vị trí thiết bị. Hãy kiểm tra quyền vị trí trên trình duyệt.')
        );
    };
    els.mobileToggleBtn.onclick = () => toggleMobileView();
}
