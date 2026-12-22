import { esc, numberedPager } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { renderListingCard } from '../../../components/listing-card.js';
import { formatNumber, t } from '../../../utils/preferences.js';

export const ADV_RESULTS_PER_PAGE = 8;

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
    const gridHtml = items.length
        ? `<div class="adv-results-grid">${items.map((item) => renderListingCard(item.post || item, { matchScore: isAi ? item.score : null })).join('')}</div>`
        : `<div class="adv-empty">${icon('searchX', 'adv-empty-ico', '1.7')}<h3>${esc(t('advSearch.emptyTitle'))}</h3><p>${esc(t('advSearch.emptyDesc'))}</p><button type="button" id="adv-empty-edit" class="adv-manual-btn">${icon('sliders', 'ico-sm', '1.9')}<span>${esc(t('advSearch.editFilters'))}</span></button></div>`;
    const paginationHtml =
        total > 0
            ? numberedPager({
                  page,
                  totalPages,
                  total,
                  pageSize: ADV_RESULTS_PER_PAGE,
                  attr: 'data-adv-page',
                  showSinglePage: true,
              })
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
