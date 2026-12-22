import { esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { renderListingCard } from '../../../components/listing-card.js';
import { formatNumber, t } from '../../../utils/preferences.js';

export const ADV_RESULTS_PER_PAGE = 8;

function renderPaginationControls(page, totalPages) {
    const prevDisabled = page <= 1 ? ' disabled' : '';
    const nextDisabled = page >= totalPages ? ' disabled' : '';
    const buttons = [];
    for (let i = 1; i <= totalPages; i++) {
        const active = i === page ? ' is-active' : '';
        buttons.push(
            `<button type="button" class="adv-page-btn${active}" data-adv-page="${i}">${i}</button>`
        );
    }
    return `<button type="button" class="adv-page-nav" data-adv-page="${page - 1}"${prevDisabled}>${icon('chevronLeft', 'ico-xs', '2')}<span>${esc(t('advSearch.prev'))}</span></button>
        ${buttons.join('')}
        <button type="button" class="adv-page-nav" data-adv-page="${page + 1}"${nextDisabled}><span>${esc(t('advSearch.next'))}</span>${icon('chevronRight', 'ico-xs', '2')}</button>`;
}

export function renderSearchResultsView({
    mode,
    items,
    page,
    total,
    totalPages,
    filtersSummary,
    queryPreviewUrl,
}) {
    const isAi = mode === 'ai';
    const modeIcon = isAi ? 'sparkles' : 'sliders';
    const modeLabel = t(isAi ? 'advSearch.resultModeAi' : 'advSearch.resultModeManual');
    const thumbHtml =
        isAi && queryPreviewUrl
            ? `<div class="adv-res-thumb"><img src="${esc(queryPreviewUrl)}" alt="${esc(t('matching.queryImage'))}"></div>`
            : '';
    const startIdx = total === 0 ? 0 : (page - 1) * ADV_RESULTS_PER_PAGE + 1;
    const endIdx = Math.min(page * ADV_RESULTS_PER_PAGE, total);
    const gridHtml = items.length
        ? `<div class="adv-results-grid">${items.map((item) => renderListingCard(item.post || item, { matchScore: isAi ? item.score : null })).join('')}</div>`
        : `<div class="adv-empty">${icon('searchX', 'adv-empty-ico', '1.7')}<h3>${esc(t('advSearch.emptyTitle'))}</h3><p>${esc(t('advSearch.emptyDesc'))}</p><button type="button" id="adv-empty-edit" class="adv-manual-btn">${icon('sliders', 'ico-sm', '1.9')}<span>${esc(t('advSearch.editFilters'))}</span></button></div>`;
    const paginationHtml =
        total > 0
            ? `<div class="adv-pagination-bar">
                <span class="adv-page-info">${esc(t('advSearch.paginationInfo', { start: formatNumber(startIdx), end: formatNumber(endIdx), total: formatNumber(total) }))}</span>
                <div class="adv-page-controls">${renderPaginationControls(page, totalPages)}</div>
            </div>`
            : '';

    return `<div class="adv-page">
        <div class="adv-results-head">
            <div class="adv-res-left">
                ${thumbHtml}
                <div>
                    <div class="adv-res-badges">
                        <span class="adv-res-mode">${icon(modeIcon, 'ico-xs', '1.9')}<span>${esc(modeLabel)}</span></span>
                        <span class="adv-res-total">${esc(t('advSearch.totalResults', { count: formatNumber(total) }))}</span>
                    </div>
                    <h1>${esc(t('advSearch.resultsTitle'))}</h1>
                    <p class="adv-res-summary">${esc(filtersSummary)}</p>
                </div>
            </div>
            <div class="adv-res-actions">
                <button type="button" id="adv-edit-filters" class="adv-res-edit-btn">${icon('sliders', 'ico-xs', '1.9')}<span>${esc(t('advSearch.editFilters'))}</span></button>
                <a href="/posts" data-nav class="adv-res-explore-btn">${icon('compass', 'ico-xs', '1.9')}<span>${esc(t('advSearch.backExploreShort'))}</span></a>
            </div>
        </div>
        ${gridHtml}
        ${paginationHtml}
    </div>`;
}
