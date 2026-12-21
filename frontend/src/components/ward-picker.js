import { get } from '../services/api.js';
import { esc } from './ui.js';
import { t } from '../utils/preferences.js';

const wardsByAreaCache = new Map();

export function groupedAreaOptions(areas, selectedId = '', blankLabel) {
    const zones = [
        { raw: 'Miền Bắc', key: 'ward.zoneNorth' },
        { raw: 'Miền Trung', key: 'ward.zoneCentral' },
        { raw: 'Miền Nam', key: 'ward.zoneSouth' },
    ];
    const byZone = new Map(zones.map((z) => [z.raw, []]));
    const other = [];
    for (const a of areas || []) {
        if (byZone.has(a.zone)) byZone.get(a.zone).push(a);
        else other.push(a);
    }
    const optHtml = (a) =>
        `<option value="${esc(a.id)}"${a.id === selectedId ? ' selected' : ''}>${esc(a.name)}</option>`;
    let out = `<option value="">${esc(blankLabel || t('settings.selectProvince'))}</option>`;
    for (const z of zones) {
        const list = byZone.get(z.raw);
        if (list.length) out += `<optgroup label="${esc(t(z.key))}">${list.map(optHtml).join('')}</optgroup>`;
    }
    if (other.length) out += other.map(optHtml).join('');
    return out;
}

export async function fetchWardsForArea(areaId) {
    if (!areaId) return [];
    if (wardsByAreaCache.has(areaId)) return wardsByAreaCache.get(areaId);
    const rows = await get(`/areas/${encodeURIComponent(areaId)}/wards`);
    const list = Array.isArray(rows) ? rows : [];
    wardsByAreaCache.set(areaId, list);
    return list;
}

function buildWardOptionMarkup(wardName, selectedValue) {
    const activeClass = wardName === selectedValue ? ' is-selected' : '';
    return `<button type="button" class="ward-picker-option${activeClass}" data-ward-name="${esc(wardName)}">${esc(wardName)}</button>`;
}

export function renderWardOptions({
    wardList,
    wardValue,
    wards,
    query = '',
    allowUnknown = false,
    searchValue = '',
}) {
    if (!wardList || !wardValue) return;
    const norm = query.trim().toLocaleLowerCase('vi');
    const matches = norm
        ? wards.filter((w) => w.name.toLocaleLowerCase('vi').includes(norm))
        : wards;
    const limited = matches.slice(0, 60);
    const parts = [];
    if (allowUnknown && (!norm || 'không rõ'.includes(norm) || 'khong ro'.includes(norm) || 'unknown'.includes(norm))) {
        const unknownLabel = t('ward.unknownShort');
        const isUnknownSelected = (searchValue.trim() === unknownLabel || searchValue.trim() === 'Không rõ') && !wardValue.value;
        parts.push(
            `<button type="button" class="ward-picker-option pf-ward-unknown${isUnknownSelected ? ' is-selected' : ''}" data-ward-unknown="1">${esc(t('ward.unknownOption'))}</button>`
        );
    }
    for (const w of limited) {
        parts.push(buildWardOptionMarkup(w.name, wardValue.value));
    }
    wardList.innerHTML = parts.length
        ? parts.join('')
        : `<div class="ward-picker-empty">${esc(t('ward.empty'))}</div>`;
    wardList.hidden = false;
}

export function mountWardPicker({
    areaSelect,
    wardSearch,
    wardValue,
    wardList,
    signal,
    allowUnknown = () => false,
    isEditable = () => true,
    emptyPlaceholder,
    viewPlaceholder,
    onWardChange,
    onLoaded,
}) {
    let wards = [];
    const emptyPh = emptyPlaceholder || t('ward.selectProvinceFirst');
    const viewPh = viewPlaceholder || t('common.notUpdated');

    const resolveAllowUnknown = () =>
        typeof allowUnknown === 'function' ? allowUnknown() : Boolean(allowUnknown);

    const setReadyPlaceholder = () => {
        if (!wardSearch) return;
        if (!isEditable()) {
            wardSearch.placeholder = viewPh;
            return;
        }
        wardSearch.placeholder = areaSelect?.value
            ? t('ward.searchCount', { count: wards.length })
            : emptyPh;
    };

    const showList = () => {
        if (!isEditable() || !wards.length) return;
        renderWardOptions({
            wardList,
            wardValue,
            wards,
            query: wardSearch.value,
            allowUnknown: resolveAllowUnknown(),
            searchValue: wardSearch.value,
        });
    };

    async function loadWards(areaId, preserveCurrent = false) {
        if (!wardSearch || !wardValue || !wardList) return [];
        if (!preserveCurrent) {
            wardValue.value = '';
            wardSearch.value = '';
        }
        wards = [];
        wardList.hidden = true;
        if (!areaId) {
            wardSearch.disabled = true;
            setReadyPlaceholder();
            onLoaded?.(wards);
            return wards;
        }
        wardSearch.disabled = !isEditable();
        if (isEditable()) wardSearch.placeholder = t('ward.loading');
        try {
            const rows = await fetchWardsForArea(areaId);
            if (signal?.aborted) return [];
            wards = rows;
            wardSearch.disabled = !isEditable();
            setReadyPlaceholder();
            if (preserveCurrent && wardValue.value) {
                const isUnknown = resolveAllowUnknown() && (wardValue.value === 'Không rõ' || wardValue.value === t('ward.unknownShort'));
                if (!isUnknown && !wards.some((w) => w.name === wardValue.value)) {
                    wardValue.value = '';
                    wardSearch.value = '';
                }
            }
            onLoaded?.(wards);
            return wards;
        } catch {
            if (!signal?.aborted) {
                wardSearch.placeholder = t('ward.loadError');
            }
            return [];
        }
    }

    bindWardPickerEvents({
        areaSelect,
        wardSearch,
        wardValue,
        wardList,
        signal,
        loadWards,
        showList,
        getWards: () => wards,
        resolveAllowUnknown,
        onWardChange,
    });

    return {
        loadWards,
        getWards: () => wards,
        close: () => {
            if (wardList) wardList.hidden = true;
        },
        syncPlaceholder: setReadyPlaceholder,
    };
}

function bindWardPickerEvents({
    areaSelect,
    wardSearch,
    wardValue,
    wardList,
    signal,
    loadWards,
    showList,
    getWards,
    resolveAllowUnknown,
    onWardChange,
}) {
    const opts = signal ? { signal } : undefined;
    areaSelect?.addEventListener(
        'change',
        async () => {
            await loadWards(areaSelect.value, false);
            onWardChange?.('');
        },
        opts
    );
    wardSearch?.addEventListener('focus', showList, opts);
    wardSearch?.addEventListener(
        'input',
        () => {
            if (!wardValue) return;
            const trimmed = wardSearch.value.trim();
            const wards = getWards();
            const isUnknown = resolveAllowUnknown() && (trimmed === 'Không rõ' || trimmed === t('ward.unknownShort'));
            const exact = wards.find((w) => w.name === trimmed);
            wardValue.value = isUnknown ? t('ward.unknownShort') : exact ? exact.name : '';
            showList();
            onWardChange?.(wardValue.value);
        },
        opts
    );
    wardList?.addEventListener(
        'mousedown',
        (ev) => {
            const unknownBtn = ev.target.closest('[data-ward-unknown]');
            if (unknownBtn && wardValue && wardSearch) {
                ev.preventDefault();
                wardValue.value = '';
                wardSearch.value = t('ward.unknownShort');
                wardList.hidden = true;
                onWardChange?.('', true);
                return;
            }
            const btn = ev.target.closest('[data-ward-name]');
            if (!btn || !wardValue || !wardSearch) return;
            ev.preventDefault();
            wardValue.value = btn.dataset.wardName;
            wardSearch.value = btn.dataset.wardName;
            wardList.hidden = true;
            onWardChange?.(wardValue.value, false);
        },
        opts
    );
    document.addEventListener(
        'click',
        (ev) => {
            if (wardList && !ev.target.closest('.ward-picker')) wardList.hidden = true;
        },
        opts
    );
}
