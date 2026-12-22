import { esc } from '../../../components/ui.js';
import { icon, categoryIcon } from '../../../components/icons.js';
import { shortProvince } from '../../../components/listing-card.js';
import { t, tCategory } from '../../../utils/preferences.js';

function renderTypeCards(activeType) {
    const options = [
        {
            value: 'ALL',
            iconName: 'layers',
            title: t('advSearch.typeAllTitle'),
            sub: t('advSearch.typeAllSub'),
            tone: 'is-emerald',
        },
        {
            value: 'LOST',
            iconName: 'search',
            title: t('advSearch.typeLostTitle'),
            sub: t('advSearch.typeLostSub'),
            tone: 'is-lost',
        },
        {
            value: 'FOUND',
            iconName: 'checkSquare',
            title: t('advSearch.typeFoundTitle'),
            sub: t('advSearch.typeFoundSub'),
            tone: 'is-emerald',
        },
    ];
    return options
        .map((opt) => {
            const active = activeType === opt.value ? ` is-active ${opt.tone}` : '';
            return `<button type="button" class="adv-type-card${active}" data-adv-type="${opt.value}">
                <span class="adv-type-ico ${opt.tone}">${icon(opt.iconName, 'ico-sm', '1.9')}</span>
                <span class="adv-type-text">
                    <strong>${esc(opt.title)}</strong>
                    <small>${esc(opt.sub)}</small>
                </span>
            </button>`;
        })
        .join('');
}

function renderCategoryChips(cats, activeCatId) {
    const allCls = !activeCatId ? ' is-active' : '';
    const allChip = `<button type="button" class="adv-cat-chip${allCls}" data-adv-cat="">${icon('grid', 'ico-xs', '1.9')}<span>${esc(t('common.all'))}</span></button>`;
    const rest = cats
        .map((c) => {
            const active = activeCatId === c.id ? ' is-active' : '';
            return `<button type="button" class="adv-cat-chip${active}" data-adv-cat="${esc(c.id)}">${categoryIcon(c.name, 'ico-xs')}<span>${esc(tCategory(c.name))}</span></button>`;
        })
        .join('');
    return allChip + rest;
}

function renderAreaOptions(areas, activeAreaId) {
    const allOpt = `<option value="">${esc(t('advSearch.allAreas'))}</option>`;
    const rest = areas
        .map((a) => {
            const sel = activeAreaId === a.id ? ' selected' : '';
            return `<option value="${esc(a.id)}"${sel}>${esc(shortProvince(a.name))}</option>`;
        })
        .join('');
    return allOpt + rest;
}

function renderWardOptions(state) {
    if (!state.areaId) {
        return `<option value="">${esc(t('advSearch.selectAreaFirst'))}</option>`;
    }
    if (state.wardsLoading) {
        return `<option value="">${esc(t('advSearch.loadingWards'))}</option>`;
    }
    const allOpt = `<option value="">${esc(t('advSearch.allWards'))}</option>`;
    const list = Array.isArray(state.wards) ? state.wards : [];
    const rest = list
        .map((w) => {
            const sel = state.ward === w.name ? ' selected' : '';
            return `<option value="${esc(w.name)}"${sel}>${esc(w.name)}</option>`;
        })
        .join('');
    return allOpt + rest;
}

function renderUploadColumn(state, isLoggedIn) {
    const hasFile = Boolean(state.previewUrl);
    const badgeText = hasFile ? '1 / 1' : '0 / 1';
    const fileLabel = esc(state.fileName || '');
    const dropEmptyCls = hasFile ? ' is-hidden' : '';
    const dropPreviewCls = hasFile ? '' : ' is-hidden';
    const aiChecked = state.useAi ? ' checked' : '';
    const previewSrc = hasFile ? `src="${esc(state.previewUrl)}"` : '';

    return `<aside class="adv-upload-col">
        <div class="adv-card">
            <div class="adv-card-head-row">
                <div class="adv-card-title">${icon('image', 'ico-sm', '1.9')}<span>${esc(t('advSearch.uploadTitle'))}</span></div>
                <span class="adv-img-badge" id="adv-img-badge">${esc(t('advSearch.imageCount', { count: badgeText }))}</span>
            </div>
            <input id="adv-file-input" type="file" accept="image/jpeg,image/png,image/webp" hidden>
            <div id="adv-dropzone" class="adv-dropzone" role="button" tabindex="0">
                <div id="adv-drop-empty" class="adv-drop-empty${dropEmptyCls}">
                    <div class="adv-drop-icon">${icon('camera', 'ico-md', '1.8')}</div>
                    <p class="adv-drop-title">${esc(t('advSearch.dropTitle'))}</p>
                    <p class="adv-drop-sub">${esc(t('advSearch.dropSub'))}</p>
                </div>
                <div id="adv-drop-preview" class="adv-drop-preview${dropPreviewCls}">
                    <div class="adv-preview-frame"><img id="adv-preview-img" ${previewSrc} alt="${esc(t('matching.queryImage'))}"></div>
                    <div class="adv-preview-meta">
                        <span id="adv-file-name" class="adv-file-name">${fileLabel}</span>
                        <button type="button" id="adv-remove-img" class="adv-remove-btn">${icon('trash', 'ico-xs', '1.9')}<span>${esc(t('common.delete'))}</span></button>
                    </div>
                </div>
            </div>
            <label class="adv-ai-toggle">
                <input id="adv-ai-feature" type="checkbox"${aiChecked}>
                <span>
                    <strong>${esc(t('advSearch.extractTitle'))}</strong>
                    <small>${esc(t('advSearch.extractDesc'))}</small>
                </span>
            </label>
        </div>
        <div class="adv-card adv-actions-card">
            ${renderAiStatusAndButtons(state, isLoggedIn)}
        </div>
        <div class="adv-privacy-note">
            <div class="adv-privacy-ico">${icon('shieldCheck', 'ico-sm', '1.9')}</div>
            <p><strong>${esc(t('advSearch.privacyTitle'))}</strong> ${esc(t('advSearch.privacyBody'))}</p>
        </div>
    </aside>`;
}

function renderAiStatusAndButtons(state, isLoggedIn) {
    const canRunAi = isLoggedIn && Boolean(state.file) && Boolean(state.useAi);
    const disableAttr = isLoggedIn && !canRunAi ? ' disabled' : '';
    const aiBtnCls = canRunAi
        ? 'adv-ai-btn is-ready'
        : isLoggedIn
          ? 'adv-ai-btn is-locked'
          : 'adv-ai-btn is-auth-prompt';
    const warnBanner = !isLoggedIn
        ? `<div class="adv-ai-warn" role="alert">${icon('alertTriangle', 'ico-sm', '1.9')}<span>${esc(t('advSearch.loginWarnBanner'))}</span></div>`
        : '';
    const hintIcon = canRunAi ? 'checkCircle' : 'info';
    const hintCls = canRunAi ? 'adv-ai-hint is-ready' : 'adv-ai-hint';
    const hintText = !isLoggedIn
        ? t('advSearch.aiHintGuest')
        : !state.file
          ? t('advSearch.aiHintNeedImage')
          : !state.useAi
            ? t('advSearch.aiHintDisabled')
            : t('advSearch.aiHintReady');

    return `<div class="adv-actions-block">
        ${warnBanner}
        <div class="adv-actions">
            <button type="button" id="adv-manual-btn" class="adv-manual-btn">${icon('search', 'ico-sm', '1.9')}<span>${esc(t('advSearch.manualBtn'))}</span></button>
            <button type="button" id="adv-ai-btn" class="${aiBtnCls}"${disableAttr}>${icon('sparkles', 'ico-sm', '1.9')}<span>${esc(t('advSearch.aiBtn'))}</span></button>
        </div>
        <p id="adv-ai-hint" class="${hintCls}">${icon(hintIcon, 'ico-xs', '1.9')}<span>${esc(hintText)}</span></p>
    </div>`;
}

function renderRewardFilter(state) {
    if (state.type !== 'LOST') return '';
    const checked = state.hasReward ? ' checked' : '';
    return `<label class="adv-reward-box" for="adv-has-reward">
        <span class="adv-reward-left">
            <span class="adv-reward-ico">${icon('gift', 'ico-sm', '1.9')}</span>
            <span class="adv-reward-text">
                <strong>${esc(t('explore.rewardOnly'))}</strong>
                <small>${esc(t('advSearch.rewardOnlyDesc'))}</small>
            </span>
        </span>
        <input id="adv-has-reward" type="checkbox"${checked}>
    </label>`;
}

export function renderAdvancedSearchView({ cats, areas, state, isLoggedIn }) {
    return `<div class="adv-page">
        <div class="adv-head">
            <a href="/posts" data-nav class="adv-back-btn">${icon('arrowLeft', 'ico-xs', '2')}<span>${esc(t('advSearch.backToExplore'))}</span></a>
            <div class="adv-title-row">
                <h1>${esc(t('advSearch.title'))}</h1>
                <span class="adv-ai-pill"><span class="adv-ai-dot" aria-hidden="true"></span>${esc(t('advSearch.aiSupportedBadge'))}</span>
            </div>
            <p class="adv-lead">${esc(t('advSearch.lead'))}</p>
        </div>
        <div class="adv-layout">
            ${renderUploadColumn(state, isLoggedIn)}
            <section class="adv-filter-col adv-card">
                <div class="adv-section-head">
                    <div class="adv-section-ico">${icon('sliders', 'ico-sm', '1.9')}</div>
                    <div>
                        <h2>${esc(t('advSearch.filterTitle'))}</h2>
                        <p>${esc(t('advSearch.filterLead'))}</p>
                    </div>
                </div>
                <div class="adv-form-stack">
                    <div class="adv-field-group">
                        <span class="adv-field-label">${esc(t('advSearch.postTypeLabel'))}</span>
                        <div class="adv-type-grid" id="adv-type-grid">${renderTypeCards(state.type)}</div>
                        ${renderRewardFilter(state)}
                    </div>
                    <div class="adv-field-group">
                        <span class="adv-field-label">${esc(t('explore.category'))}</span>
                        <div class="adv-cat-chips" id="adv-cat-chips">${renderCategoryChips(cats, state.categoryId)}</div>
                    </div>
                    <div class="adv-field-group">
                        <span class="adv-field-label">${esc(t('advSearch.areaLabel'))}</span>
                        <div class="adv-area-grid">
                            <div class="adv-select-wrap">
                                ${icon('mapPin', 'ico-sm', '1.9')}
                                <select id="adv-area" aria-label="${esc(t('advSearch.areaLabel'))}">${renderAreaOptions(areas, state.areaId)}</select>
                                ${icon('chevronDown', 'ico-xs', '2')}
                            </div>
                            <div class="adv-select-wrap">
                                ${icon('mapPin', 'ico-sm', '1.9')}
                                <select id="adv-ward" aria-label="${esc(t('advSearch.wardLabel'))}"${!state.areaId || state.wardsLoading ? ' disabled' : ''}>${renderWardOptions(state)}</select>
                                ${icon('chevronDown', 'ico-xs', '2')}
                            </div>
                        </div>
                    </div>
                    <div class="adv-field-group">
                        <span class="adv-field-label">${esc(t('explore.dateRange'))}</span>
                        <div class="adv-date-grid">
                            <label class="adv-date-field"><span>${esc(t('explore.fromDate'))}</span><input id="adv-date-from" type="date" value="${esc(state.from)}"></label>
                            <label class="adv-date-field"><span>${esc(t('explore.toDate'))}</span><input id="adv-date-to" type="date" value="${esc(state.to)}"></label>
                        </div>
                    </div>
                </div>
            </section>
        </div>
    </div>`;
}
