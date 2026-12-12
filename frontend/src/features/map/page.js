import {
    initial,
    DEFAULT_ZOOM,
    MIN_ZOOM,
    VIETNAM_BOUNDS,
    library,
    attachTiles,
} from './leaflet-runtime.js';
import { icon, categoryIcon } from '../../components/icons.js';
import { shortProvince } from '../../components/listing-card.js';
import { numberedPager } from '../../components/ui.js';

const MAP_PAGE_SIZE = 24;

function formatMapDate(iso) {
    if (!iso) return '';
    return new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

function normalizeVn(value) {
    return String(value || '')
        .toLocaleLowerCase('vi')
        .replace(/đ/g, 'd')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\b(thanh pho|tinh|tp\.?|phuong|xa|thi tran|quan|huyen|thi xa)\b/g, ' ')
        .replace(/[.,/-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export async function mapPage(root, ctx) {
    const { get, esc, toast, user, nav } = ctx;
    const [cats, areas] = await Promise.all([get('/categories'), get('/areas')]);
    const urlParams = new URLSearchParams(location.search);
    const focusPostId = urlParams.get('postId');

    root.innerHTML = `
        <div class="map-workspace">
            <aside id="map-left-panel" class="map-panel">
                <div class="map-panel-inner">
                    <div class="map-panel-head">
                        <div class="map-panel-title-row">
                            <div>
                                <h1>Bản đồ đồ thất lạc</h1>
                                <p>Vị trí gần đúng do cộng đồng chia sẻ</p>
                            </div>
                            <span id="map-result-badge" class="map-result-badge">0 tin</span>
                        </div>

                        <div class="map-search-row">
                            <div class="map-search-input-wrap">
                                ${icon('search', 'ico-sm')}
                                <input id="map-keyword" type="text" maxlength="120" placeholder="Tìm ví da, AirPods, thú cưng, đường..." aria-label="Từ khóa tìm kiếm trên bản đồ">
                            </div>
                            <button type="button" id="map-adv-btn" class="map-adv-btn" aria-expanded="false">
                                ${icon('sliders', 'ico-xs')}
                                <span>Lọc</span>
                                <span id="map-adv-count" class="map-adv-dot" hidden>0</span>
                            </button>
                        </div>

                        <div class="map-quick-chips" role="group" aria-label="Lọc nhanh theo loại tin">
                            <button type="button" class="map-chip is-active" data-qtype="">Tất cả</button>
                            <button type="button" class="map-chip map-chip--lost" data-qtype="LOST">
                                ${icon('alertCircle', 'ico-xs')}<span>Thất lạc</span>
                            </button>
                            <button type="button" class="map-chip map-chip--found" data-qtype="FOUND">
                                ${icon('checkCircle', 'ico-xs')}<span>Nhặt được</span>
                            </button>
                            <button type="button" id="map-quick-reward" class="map-chip map-chip--reward">
                                ${icon('gift', 'ico-xs')}<span>Có hậu tạ</span>
                            </button>
                        </div>

                        <div id="map-adv-box" class="map-adv-box" hidden>
                            <div class="map-adv-grid-2">
                                <div class="map-adv-field">
                                    <label for="map-area">Tỉnh / Thành phố</label>
                                    <select id="map-area">
                                        <option value="">Toàn quốc</option>
                                        ${areas.map((a) => `<option value="${esc(a.id)}">${esc(shortProvince(a.name))}</option>`).join('')}
                                    </select>
                                </div>
                                <div class="map-adv-field">
                                    <label for="map-ward">Phường / Xã</label>
                                    <select id="map-ward" disabled>
                                        <option value="">Tất cả Phường / Xã</option>
                                    </select>
                                </div>
                            </div>

                            <div class="map-adv-loc-row">
                                <button type="button" id="map-fill-my-addr" class="explore-inline-action">Sử dụng vị trí của tôi</button>
                            </div>

                            <div class="map-adv-field">
                                <label for="map-category">Danh mục</label>
                                <select id="map-category">
                                    <option value="">Tất cả danh mục</option>
                                    ${cats.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}
                                </select>
                            </div>

                            <div class="map-adv-grid-2">
                                <div class="map-adv-field">
                                    <label for="map-from">Từ ngày</label>
                                    <input id="map-from" type="date">
                                </div>
                                <div class="map-adv-field">
                                    <label for="map-to">Đến ngày</label>
                                    <input id="map-to" type="date">
                                </div>
                            </div>

                            <div class="map-adv-foot">
                                <button type="button" id="map-reset" class="explore-reset-btn">Xóa tất cả lọc</button>
                                <button type="button" id="map-adv-done" class="map-adv-done">Xong</button>
                            </div>
                        </div>
                    </div>

                    <div id="map-posts-list" class="map-posts-list"></div>
                    <div id="map-posts-pagination" class="map-posts-pagination" hidden></div>
                </div>
            </aside>

            <section class="map-stage">
                <div id="map-main" class="map-canvas"></div>

                <div class="map-hud-tl">
                    <button type="button" id="map-toggle-sidebar" class="map-glass-hud map-hud-icon-btn map-hud-icon-btn--collapse" title="Thu gọn danh sách" aria-label="Thu gọn danh sách">
                        ${icon('panelLeftClose', 'ico-md')}
                    </button>

                    <div class="map-glass-hud map-stat-pill">
                        <span class="map-stat-item is-lost">
                            ${icon('alertCircle', 'ico-xs')}
                            <span><span id="map-stat-lost">0</span> thất lạc</span>
                        </span>
                        <span class="map-stat-divider" aria-hidden="true"></span>
                        <span class="map-stat-item is-found">
                            ${icon('checkCircle', 'ico-xs')}
                            <span><span id="map-stat-found">0</span> nhặt được</span>
                        </span>
                    </div>

                    <button type="button" id="map-search-bounds" class="map-glass-hud map-hud-pill-btn">
                        ${icon('search', 'ico-xs')}
                        <span>Tìm trong vùng này</span>
                    </button>
                </div>

                <div class="map-hud-tr">
                    <button type="button" id="map-my-loc" class="map-glass-hud map-hud-pill-btn map-hud-loc-btn">
                        ${icon('crosshair', 'ico-sm')}
                        <span>Vị trí của tôi</span>
                    </button>
                </div>

                <div id="map-active-preview" class="map-glass-hud map-active-preview" hidden></div>
            </section>

            <button type="button" id="map-mobile-toggle" class="map-mobile-toggle">
                ${icon('map', 'ico-sm')}
                <span id="map-mobile-label">Xem bản đồ</span>
            </button>
        </div>
    `;

    let map,
        markersLayer,
        precisionCircle = null,
        userLocationMarker = null,
        disposed = false,
        resizeTimer = null,
        keywordTimer = null,
        quickType = '',
        quickReward = false,
        searchInBounds = false,
        selectedId = null,
        sidebarCollapsed = false,
        mobileShowingMap = false,
        currentPage = 1,
        cachedRows = [];

    const markersByPostId = new Map();

    const workspaceEl = root.querySelector('.map-workspace');
    const leftPanel = root.querySelector('#map-left-panel');
    const toggleSidebarBtn = root.querySelector('#map-toggle-sidebar');
    const keywordInput = root.querySelector('#map-keyword');
    const advBtn = root.querySelector('#map-adv-btn');
    const advCount = root.querySelector('#map-adv-count');
    const advBox = root.querySelector('#map-adv-box');
    const areaSelect = root.querySelector('#map-area');
    const wardSelect = root.querySelector('#map-ward');
    const fillMyAddrBtn = root.querySelector('#map-fill-my-addr');
    const catSelect = root.querySelector('#map-category');
    const fromInput = root.querySelector('#map-from');
    const toInput = root.querySelector('#map-to');
    const postsListEl = root.querySelector('#map-posts-list');
    const paginationEl = root.querySelector('#map-posts-pagination');
    const previewEl = root.querySelector('#map-active-preview');
    const resultBadge = root.querySelector('#map-result-badge');
    const statLostEl = root.querySelector('#map-stat-lost');
    const statFoundEl = root.querySelector('#map-stat-found');
    const searchBoundsBtn = root.querySelector('#map-search-bounds');
    const mobileToggleBtn = root.querySelector('#map-mobile-toggle');

    const updateAdvBadge = () => {
        const count = [
            areaSelect.value,
            wardSelect.value,
            catSelect.value,
            fromInput.value,
            toInput.value,
        ].filter(Boolean).length;
        advCount.textContent = String(count);
        advCount.hidden = count === 0;
    };

    const resetWardSelect = () => {
        wardSelect.innerHTML = '<option value="">Tất cả Phường / Xã</option>';
        wardSelect.value = '';
        wardSelect.disabled = true;
    };

    const loadWardsForArea = async (areaId) => {
        resetWardSelect();
        if (!areaId) return [];
        try {
            const wards = await get(`/areas/${areaId}/wards`);
            if (disposed) return [];
            const list = Array.isArray(wards) ? wards : [];
            wardSelect.innerHTML =
                '<option value="">Tất cả Phường / Xã</option>' +
                list.map((w) => `<option value="${esc(w.name)}">${esc(w.name)}</option>`).join('');
            wardSelect.disabled = false;
            return list;
        } catch {
            resetWardSelect();
            return [];
        }
    };

    const matchAndFillAddress = async (rawText) => {
        const norm = normalizeVn(rawText);
        if (!norm) return false;

        const aliasMatches = [];
        for (const a of areas) {
            const shortNorm = normalizeVn(shortProvince(a.name));
            const fullNorm = normalizeVn(a.name);
            if (shortNorm && (norm.includes(shortNorm) || fullNorm === norm)) {
                aliasMatches.push({ area: a, len: shortNorm.length });
            }
        }
        if (!aliasMatches.length) {
            if (norm.includes('ho chi minh') || norm.includes('sai gon') || norm.includes('hcm')) {
                const hcm = areas.find((a) => normalizeVn(a.name).includes('ho chi minh'));
                if (hcm) aliasMatches.push({ area: hcm, len: 11 });
            } else if (norm.includes('ha noi')) {
                const hn = areas.find((a) => normalizeVn(a.name).includes('ha noi'));
                if (hn) aliasMatches.push({ area: hn, len: 6 });
            }
        }
        if (!aliasMatches.length) return false;

        aliasMatches.sort((a, b) => b.len - a.len);
        const matchedArea = aliasMatches[0].area;
        areaSelect.value = matchedArea.id;

        const wards = await loadWardsForArea(matchedArea.id);
        if (disposed) return true;

        const wardMatches = [];
        for (const w of wards) {
            const wn = normalizeVn(w.name);
            if (wn && norm.includes(wn)) {
                wardMatches.push({ ward: w, len: wn.length });
            }
        }
        if (wardMatches.length) {
            wardMatches.sort((a, b) => b.len - a.len);
            wardSelect.value = wardMatches[0].ward.name;
        }
        return true;
    };

    const closePreview = () => {
        selectedId = null;
        previewEl.hidden = true;
        previewEl.innerHTML = '';
        if (precisionCircle && map) {
            map.removeLayer(precisionCircle);
            precisionCircle = null;
        }
        root.querySelectorAll('.fb-marker-wrap').forEach((el) =>
            el.classList.remove('is-selected')
        );
        root.querySelectorAll('.map-post-card').forEach((el) =>
            el.classList.remove('is-selected')
        );
    };

    const visibleRows = () => {
        if (!searchInBounds || !map) return cachedRows;
        const bounds = map.getBounds();
        return cachedRows.filter((p) => bounds.contains([p.lat, p.lng]));
    };

    const renderList = (items) => {
        if (!items.length) {
            currentPage = 1;
            if (paginationEl) {
                paginationEl.innerHTML = '';
                paginationEl.hidden = true;
            }
            postsListEl.innerHTML = `
                <div class="map-posts-empty">
                    <strong>Không tìm thấy tin nào phù hợp</strong>
                    <p>Thử mở rộng khu vực bản đồ hoặc xóa bớt điều kiện lọc.</p>
                    <button type="button" id="map-empty-reset" class="primary">Đặt lại bộ lọc</button>
                </div>`;
            return;
        }
        const totalPages = Math.max(1, Math.ceil(items.length / MAP_PAGE_SIZE));
        currentPage = Math.min(Math.max(1, currentPage), totalPages);
        const start = (currentPage - 1) * MAP_PAGE_SIZE;
        const pageItems = items.slice(start, start + MAP_PAGE_SIZE);
        postsListEl.innerHTML = pageItems
            .map((p) => {
                const isLost = p.type === 'LOST';
                const isSelected = selectedId === p.id;
                const locText =
                    [p.ward, shortProvince(p.area_name)].filter(Boolean).join(' · ') || 'Toàn quốc';
                const dt = formatMapDate(p.event_at);
                return `<article class="map-post-card${isSelected ? ' is-selected' : ''}" data-card-id="${esc(p.id)}">
                    <div class="map-post-thumb">
                        ${
                            p.thumb_url
                                ? `<img src="${esc(p.thumb_url)}" alt="${esc(p.title)}">`
                                : categoryIcon(p.category_name, 'ico-lg')
                        }
                    </div>
                    <div class="map-post-body">
                        <div>
                            <div class="map-post-head">
                                <h3>${esc(p.title)}</h3>
                                <span class="map-post-status ${isLost ? 'is-lost' : 'is-found'}">${isLost ? 'Thất lạc' : 'Nhặt được'}</span>
                            </div>
                            <p class="map-post-loc">${esc(locText)}</p>
                        </div>
                        <div class="map-post-foot">
                            <span class="map-post-time">${esc(dt)}</span>
                            <div class="map-post-badges">
                                ${p.has_reward ? `<span class="map-reward-pill">${icon('gift', 'ico-2xs')}<span>Có hậu tạ</span></span>` : ''}
                                <button type="button" class="map-locate-pill" data-locate-id="${esc(p.id)}">${icon('mapPin', 'ico-2xs')}<span>Định vị</span></button>
                            </div>
                        </div>
                    </div>
                </article>`;
            })
            .join('');
        if (paginationEl) {
            const pagerHtml = numberedPager({
                page: currentPage,
                totalPages,
                attr: 'data-map-page',
                compact: true,
            });
            paginationEl.innerHTML = pagerHtml;
            paginationEl.hidden = !pagerHtml;
        }
    };

    const isPanelCoveringLeft = () => window.innerWidth >= 1024 && !sidebarCollapsed;

    const flyToVisibleCenter = (latlng, zoom = 15, duration = 0.75) => {
        if (!map) return;
        if (isPanelCoveringLeft()) {
            const pt = map.project(latlng, zoom);
            pt.x -= 220;
            const adjusted = map.unproject(pt, zoom);
            map.flyTo(adjusted, zoom, { duration });
            return;
        }
        map.flyTo(latlng, zoom, { duration });
    };

    const renderMarkers = (items, shouldFitBounds = false) => {
        if (disposed || !map || !markersLayer || !window.L) return;
        const L = window.L;
        markersLayer.clearLayers();
        markersByPostId.clear();

        const coords = [];
        for (const p of items) {
            const isLost = p.type === 'LOST';
            const divIcon = L.divIcon({
                className: '',
                iconSize: [40, 40],
                iconAnchor: [20, 38],
                html: `<div class="fb-marker-wrap${selectedId === p.id ? ' is-selected' : ''}" data-pin-id="${esc(p.id)}">
                    <span class="fb-pin-pulse ${isLost ? 'fb-pin-pulse--lost' : 'fb-pin-pulse--found'}"></span>
                    <div class="fb-pin ${isLost ? 'fb-pin--lost' : 'fb-pin--found'}">${categoryIcon(p.category_name, 'ico-sm')}</div>
                </div>`,
            });
            const marker = L.marker([p.lat, p.lng], { icon: divIcon }).addTo(markersLayer);
            marker.on('click', () => selectPost(p.id, true));
            markersByPostId.set(p.id, marker);
            coords.push([p.lat, p.lng]);
        }

        if (shouldFitBounds && coords.length) {
            if (coords.length === 1) {
                flyToVisibleCenter(coords[0], 15, 0.7);
            } else {
                map.fitBounds(coords, {
                    paddingTopLeft: [isPanelCoveringLeft() ? 480 : 64, 64],
                    paddingBottomRight: [64, 64],
                    maxZoom: 14,
                });
            }
        }
    };

    const refreshView = (shouldFitBounds = false) => {
        const shown = visibleRows();
        renderList(shown);
        renderMarkers(shown, shouldFitBounds);
        resultBadge.textContent = `${shown.length} tin`;
        statLostEl.textContent = String(shown.filter((p) => p.type === 'LOST').length);
        statFoundEl.textContent = String(shown.filter((p) => p.type === 'FOUND').length);
    };

    const selectPost = (id, scrollCard = false) => {
        const p = cachedRows.find((x) => x.id === id);
        if (!p || !map || !window.L) return;
        selectedId = id;

        const shown = visibleRows();
        const idx = shown.findIndex((x) => x.id === id);
        if (idx >= 0) {
            const targetPage = Math.floor(idx / MAP_PAGE_SIZE) + 1;
            if (targetPage !== currentPage) {
                currentPage = targetPage;
                renderList(shown);
            }
        }

        root.querySelectorAll('.fb-marker-wrap').forEach((el) => {
            el.classList.toggle('is-selected', el.dataset.pinId === id);
        });
        root.querySelectorAll('.map-post-card').forEach((card) => {
            const active = card.dataset.cardId === id;
            card.classList.toggle('is-selected', active);
            if (active && scrollCard) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });

        if (precisionCircle) map.removeLayer(precisionCircle);
        const radiusM = Number(p.precision_m || p.precision || 150);
        const color = p.type === 'LOST' ? '#ef4444' : '#10b981';
        precisionCircle = window.L.circle([p.lat, p.lng], {
            radius: radiusM,
            color,
            weight: 2,
            dashArray: '6 6',
            fillColor: color,
            fillOpacity: 0.12,
        }).addTo(map);

        flyToVisibleCenter([p.lat, p.lng], 15, 0.75);

        const isLost = p.type === 'LOST';
        const locSummary = [p.location_detail, p.ward, shortProvince(p.area_name)]
            .filter(Boolean)
            .join(' · ');
        const dt = formatMapDate(p.event_at);

        previewEl.hidden = false;
        previewEl.innerHTML = `<div class="map-preview-inner">
            <div class="map-preview-thumb">
                ${
                    p.thumb_url
                        ? `<img src="${esc(p.thumb_url)}" alt="${esc(p.title)}">`
                        : categoryIcon(p.category_name, 'ico-lg')
                }
            </div>
            <div class="map-preview-body">
                <div class="map-preview-top">
                    <div class="map-preview-tags">
                        <span class="map-preview-tag ${isLost ? 'is-lost' : 'is-found'}">${isLost ? 'THẤT LẠC' : 'NHẶT ĐƯỢC'}</span>
                        <span class="map-preview-tag is-radius">Bán kính ±${radiusM}m</span>
                        ${p.has_reward ? `<span class="map-reward-pill">${icon('gift', 'ico-2xs')}<span>Có hậu tạ</span></span>` : ''}
                    </div>
                    <button type="button" id="map-preview-close" class="map-preview-close" aria-label="Đóng xem nhanh">
                        ${icon('x', 'ico-sm')}
                    </button>
                </div>
                <h3>${esc(p.title)}</h3>
                <p class="map-preview-desc">${esc(p.description || 'Xem chi tiết để biết thêm thông tin mô tả và liên hệ.')}</p>
                <div class="map-preview-foot">
                    <span class="map-preview-meta">${esc(locSummary)}${dt ? ' · ' + esc(dt) : ''}</span>
                    <div class="map-preview-actions">
                        <a href="/posts/${esc(p.id)}" data-nav class="map-preview-link">Xem chi tiết</a>
                    </div>
                </div>
            </div>
        </div>`;

        if (window.innerWidth < 1024 && !mobileShowingMap) {
            toggleMobileView(true);
        }
    };

    const toggleMobileView = (forceShowMap) => {
        mobileShowingMap = typeof forceShowMap === 'boolean' ? forceShowMap : !mobileShowingMap;
        leftPanel.classList.toggle('is-mobile-hidden', mobileShowingMap);
        mobileToggleBtn.innerHTML = `${icon(mobileShowingMap ? 'list' : 'map', 'ico-sm')}<span>${mobileShowingMap ? 'Xem danh sách' : 'Xem bản đồ'}</span>`;
        setTimeout(() => !disposed && map?.invalidateSize(), 150);
    };

    const fetchPosts = async (shouldFitBounds = false) => {
        updateAdvBadge();
        const q = new URLSearchParams();
        if (keywordInput.value.trim()) q.set('q', keywordInput.value.trim());
        if (quickType) q.set('type', quickType);
        if (quickReward) q.set('reward', '1');
        if (areaSelect.value) q.set('areaId', areaSelect.value);
        if (wardSelect.value) q.set('ward', wardSelect.value);
        if (catSelect.value) q.set('categoryId', catSelect.value);
        if (fromInput.value) q.set('from', fromInput.value);
        if (toInput.value) q.set('to', toInput.value);

        const rows = await get('/map/posts?' + q);
        if (disposed) return;
        cachedRows = Array.isArray(rows) ? rows : [];
        currentPage = 1;
        if (selectedId && !cachedRows.some((r) => r.id === selectedId)) {
            closePreview();
        }
        refreshView(shouldFitBounds);
    };

    const runFetch = (shouldFitBounds = false) =>
        fetchPosts(shouldFitBounds).catch((e) => toast(e.message));

    const resolveInitialViewport = async () => {
        const addr = String(user?.address || '').trim();
        if (addr.length >= 2) {
            try {
                const places = await get('/geo/search?q=' + encodeURIComponent(addr));
                if (!disposed && Array.isArray(places) && places.length) {
                    return { coords: [places[0].lat, places[0].lng], zoom: 14 };
                }
            } catch {}
        }
        return { coords: initial, zoom: DEFAULT_ZOOM };
    };

    try {
        const [L, viewport] = await Promise.all([library(), resolveInitialViewport()]);
        if (disposed || !root.querySelector('#map-main')) return () => {};

        map = L.map(root.querySelector('#map-main'), {
            zoomControl: false,
            center: viewport.coords,
            zoom: viewport.zoom,
            minZoom: MIN_ZOOM,
            maxBounds: VIETNAM_BOUNDS,
            maxBoundsViscosity: 1.0,
        });
        L.control.zoom({ position: 'bottomright' }).addTo(map);
        attachTiles(L, map);
        markersLayer = L.layerGroup().addTo(map);
        if (isPanelCoveringLeft()) {
            map.panBy([-220, 0], { animate: false });
        }

        requestAnimationFrame(() => !disposed && map?.invalidateSize());
        resizeTimer = setTimeout(() => !disposed && map?.invalidateSize(), 250);

        map.on('moveend', () => {
            if (searchInBounds) {
                currentPage = 1;
                refreshView(false);
            }
        });

        keywordInput.oninput = () => {
            clearTimeout(keywordTimer);
            keywordTimer = setTimeout(() => runFetch(true), 240);
        };

        advBtn.onclick = () => {
            const nextHidden = !advBox.hidden;
            advBox.hidden = nextHidden;
            advBtn.classList.toggle('is-open', !nextHidden);
            advBtn.setAttribute('aria-expanded', String(!nextHidden));
        };

        root.querySelector('#map-adv-done').onclick = () => {
            advBox.hidden = true;
            advBtn.classList.remove('is-open');
            advBtn.setAttribute('aria-expanded', 'false');
        };

        root.querySelectorAll('[data-qtype]').forEach((btn) => {
            btn.onclick = () => {
                quickType = btn.dataset.qtype;
                root.querySelectorAll('[data-qtype]').forEach((b) =>
                    b.classList.toggle('is-active', b.dataset.qtype === quickType)
                );
                runFetch(true);
            };
        });

        root.querySelector('#map-quick-reward').onclick = (e) => {
            quickReward = !quickReward;
            e.currentTarget.classList.toggle('is-active', quickReward);
            runFetch(true);
        };

        areaSelect.onchange = async () => {
            await loadWardsForArea(areaSelect.value);
            if (!disposed) runFetch(true);
        };

        fillMyAddrBtn.onclick = async () => {
            const profileAddr = String(user?.address || '').trim();
            if (profileAddr && (await matchAndFillAddress(profileAddr))) {
                toast('Đã điền địa chỉ từ hồ sơ của bạn.');
                runFetch(false);
                return;
            }
            if (!navigator.geolocation) {
                toast('Trình duyệt không hỗ trợ lấy vị trí để điền địa chỉ.');
                return;
            }
            fillMyAddrBtn.disabled = true;
            navigator.geolocation.getCurrentPosition(
                async (pos) => {
                    try {
                        const res = await get(
                            `/geo/reverse?lat=${pos.coords.latitude}&lng=${pos.coords.longitude}`
                        );
                        if (disposed) return;
                        const a = res?.address || {};
                        const combined = [
                            a.suburb,
                            a.quarter,
                            a.town,
                            a.city_district,
                            a.county,
                            a.city,
                            a.state,
                            res?.displayName,
                        ]
                            .filter(Boolean)
                            .join(', ');
                        const ok = await matchAndFillAddress(combined);
                        if (disposed) return;
                        if (ok) {
                            toast('Đã điền địa chỉ từ vị trí hiện tại của bạn.');
                            runFetch(false);
                        } else {
                            toast('Không khớp được Tỉnh/TP từ vị trí hiện tại.');
                        }
                    } catch (err) {
                        toast(err.message);
                    } finally {
                        if (!disposed) fillMyAddrBtn.disabled = false;
                    }
                },
                () => {
                    if (!disposed) fillMyAddrBtn.disabled = false;
                    toast('Không lấy được vị trí thiết bị để điền địa chỉ.');
                }
            );
        };

        wardSelect.onchange = () => runFetch(true);
        catSelect.onchange = () => runFetch(true);
        fromInput.onchange = () => runFetch(true);
        toInput.onchange = () => runFetch(true);

        const resetAllFilters = () => {
            keywordInput.value = '';
            areaSelect.value = '';
            resetWardSelect();
            catSelect.value = '';
            fromInput.value = '';
            toInput.value = '';
            quickType = '';
            quickReward = false;
            searchInBounds = false;
            root.querySelector('#map-quick-reward').classList.remove('is-active');
            searchBoundsBtn.classList.remove('is-active');
            root.querySelectorAll('[data-qtype]').forEach((b) =>
                b.classList.toggle('is-active', b.dataset.qtype === '')
            );
            closePreview();
            map.setView(viewport.coords, viewport.zoom, { animate: false });
            if (isPanelCoveringLeft()) {
                map.panBy([-220, 0], { animate: false });
            }
            runFetch(false);
        };

        root.querySelector('#map-reset').onclick = resetAllFilters;

        postsListEl.onclick = (e) => {
            if (e.target.closest('#map-empty-reset')) {
                resetAllFilters();
                return;
            }
            const locateBtn = e.target.closest('[data-locate-id]');
            if (locateBtn) {
                e.stopPropagation();
                selectPost(locateBtn.dataset.locateId, false);
                return;
            }
            const card = e.target.closest('[data-card-id]');
            if (card) nav('/posts/' + card.dataset.cardId);
        };

        postsListEl.onmouseover = (e) => {
            const locateBtn = e.target.closest('[data-locate-id]');
            if (!locateBtn) return;
            if (e.relatedTarget && locateBtn.contains(e.relatedTarget)) return;
            const pin = root.querySelector(
                `.fb-marker-wrap[data-pin-id="${locateBtn.dataset.locateId}"]`
            );
            if (pin) pin.classList.add('is-hovered');
        };

        postsListEl.onmouseout = (e) => {
            const locateBtn = e.target.closest('[data-locate-id]');
            if (!locateBtn) return;
            if (e.relatedTarget && locateBtn.contains(e.relatedTarget)) return;
            const pin = root.querySelector(
                `.fb-marker-wrap[data-pin-id="${locateBtn.dataset.locateId}"]`
            );
            if (pin) pin.classList.remove('is-hovered');
        };

        previewEl.onclick = (e) => {
            if (e.target.closest('#map-preview-close')) closePreview();
        };

        toggleSidebarBtn.onclick = () => {
            sidebarCollapsed = !sidebarCollapsed;
            leftPanel.classList.toggle('is-collapsed', sidebarCollapsed);
            workspaceEl.classList.toggle('is-sidebar-collapsed', sidebarCollapsed);
            toggleSidebarBtn.innerHTML = icon(
                sidebarCollapsed ? 'panelLeftOpen' : 'panelLeftClose',
                'ico-md'
            );
            const label = sidebarCollapsed ? 'Mở rộng danh sách' : 'Thu gọn danh sách';
            toggleSidebarBtn.title = label;
            toggleSidebarBtn.setAttribute('aria-label', label);
        };

        if (paginationEl) {
            paginationEl.onclick = (e) => {
                const pageBtn = e.target.closest('[data-map-page]');
                if (!pageBtn || pageBtn.disabled) return;
                const nextPage = Math.max(1, Math.floor(Number(pageBtn.dataset.mapPage) || 1));
                if (nextPage === currentPage) return;
                currentPage = nextPage;
                renderList(visibleRows());
                postsListEl.scrollTop = 0;
            };
        }

        searchBoundsBtn.onclick = () => {
            searchInBounds = !searchInBounds;
            searchBoundsBtn.classList.toggle('is-active', searchInBounds);
            currentPage = 1;
            refreshView(false);
            toast(
                searchInBounds
                    ? 'Đang lọc theo khung bản đồ hiện tại'
                    : 'Đã tắt lọc theo khung bản đồ'
            );
        };

        root.querySelector('#map-my-loc').onclick = () => {
            if (!navigator.geolocation) {
                toast('Trình duyệt không hỗ trợ định vị.');
                return;
            }
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    if (disposed || !map || !window.L) return;
                    const lat = pos.coords.latitude;
                    const lng = pos.coords.longitude;
                    if (userLocationMarker) map.removeLayer(userLocationMarker);
                    userLocationMarker = window.L.circleMarker([lat, lng], {
                        radius: 8,
                        color: '#ffffff',
                        weight: 3,
                        fillColor: '#2563eb',
                        fillOpacity: 1,
                    })
                        .addTo(map)
                        .bindTooltip('Vị trí của bạn', { direction: 'top' });
                    flyToVisibleCenter([lat, lng], 14, 0.85);
                    toast('Đã định vị vị trí hiện tại của bạn.');
                },
                () =>
                    toast(
                        'Không lấy được vị trí thiết bị. Hãy kiểm tra quyền vị trí trên trình duyệt.'
                    )
            );
        };

        mobileToggleBtn.onclick = () => toggleMobileView();

        let appliedDefaultLocation = false;
        if (!focusPostId && user) {
            let profile = user;
            if (!profile.provinceId && !profile.ward && !profile.address) {
                profile = await get('/me').catch(() => user);
                if (disposed) return () => {};
            }
            if (profile?.provinceId && areas.some((a) => a.id === profile.provinceId)) {
                areaSelect.value = profile.provinceId;
                const wards = await loadWardsForArea(profile.provinceId);
                if (disposed) return () => {};
                if (profile.ward && wards.some((w) => w.name === profile.ward)) {
                    wardSelect.value = profile.ward;
                }
                appliedDefaultLocation = true;
            } else if (profile?.address) {
                appliedDefaultLocation = await matchAndFillAddress(profile.address);
                if (disposed) return () => {};
            }
        }

        await fetchPosts(appliedDefaultLocation);
        if (!disposed && focusPostId) {
            selectPost(focusPostId, true);
        }
    } catch (e) {
        const x = root.querySelector('#map-main');
        if (x) x.textContent = e.message;
        toast(e.message);
    }

    return () => {
        disposed = true;
        document.body.classList.remove('is-map-page');
        clearTimeout(resizeTimer);
        clearTimeout(keywordTimer);
        map?.remove();
    };
}
