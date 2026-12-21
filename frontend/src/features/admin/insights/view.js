import { icon } from '../../../components/icons.js';
import { esc } from '../../../components/ui.js';
import { formatNumber, t } from '../../../utils/preferences.js';

export function renderInsightsShell() {
    return `
    <div class="adm-page">
        <div class="adm-head">
            <div>
                <h1>${esc(t('admin.insightsTitle'))}</h1>
                <p>${esc(t('admin.insightsSub'))}</p>
            </div>
            <div class="adm-head-actions">
                <div class="adm-range-group" role="group" aria-label="${esc(t('admin.rangeGroupAria'))}">
                    <button type="button" class="adm-range-btn" data-range="1d">${esc(t('admin.range1d'))}</button>
                    <button type="button" class="adm-range-btn is-active" data-range="7d">${esc(t('admin.range7d'))}</button>
                    <button type="button" class="adm-range-btn" data-range="28d">${esc(t('admin.range28d'))}</button>
                    <button type="button" class="adm-range-btn" data-range="100d">${esc(t('admin.range100d'))}</button>
                </div>
                <button type="button" id="adm-export-csv" class="adm-btn">
                    ${icon('download', 'ico-sm', '1.8')}
                    <span>${esc(t('admin.exportCsv'))}</span>
                </button>
            </div>
        </div>

        <section class="adm-kpi-grid" id="adm-analytics-kpis"></section>

        <section class="adm-card">
            <div class="adm-card-head">
                <div>
                    <h2>${esc(t('admin.trendTitle'))}</h2>
                    <p id="adm-analytics-sub">${esc(t('common.loadingData'))}</p>
                </div>
                <div class="adm-legend-row">
                    <span class="adm-legend-item adm-legend-item--brand"><span class="adm-dot adm-dot--brand"></span>${esc(t('admin.legendNewPosts'))}</span>
                    <span class="adm-legend-item adm-legend-item--blue"><span class="adm-dot adm-dot--blue"></span>${esc(t('admin.legendNewUsers'))}</span>
                    <span class="adm-legend-item adm-legend-item--orange"><span class="adm-dot adm-dot--orange"></span>${esc(t('admin.legendHandovers'))}</span>
                </div>
            </div>
            <div class="adm-chart-scroll">
                <div id="adm-trend-wrap" class="adm-chart-scroll-inner">
                    <canvas id="adm-chart-trend"></canvas>
                </div>
            </div>
        </section>

        <section class="adm-grid-12">
            <div class="adm-card adm-col-7">
                <div class="adm-card-head">
                    <div>
                        <h2>${esc(t('admin.catDistTitle'))}</h2>
                        <p>${esc(t('admin.catDistSub'))}</p>
                    </div>
                </div>
                <div class="adm-chart-box"><canvas id="adm-chart-category"></canvas></div>
            </div>

            <div class="adm-card adm-col-5 adm-card--spread">
                <div class="adm-card-head">
                    <div>
                        <h2>${esc(t('admin.ratioTitle'))}</h2>
                        <p>${esc(t('admin.ratioSub'))}</p>
                    </div>
                </div>
                <div class="adm-chart-box adm-chart-box--donut"><canvas id="adm-chart-ratio"></canvas></div>
                <div class="adm-stat-mini-grid is-3" id="adm-tech-stats"></div>
            </div>
        </section>
    </div>`;
}

export function renderInsightsKpis(k, tech, escapeFn = esc) {
    const aiPct = k.aiTotal ? Math.round((k.aiEmbedded / k.aiTotal) * 100) : 0;
    const matchPct = k.newPosts
        ? Math.round((k.completedHandovers / Math.max(1, k.newPosts)) * 1000) / 10
        : 0;
    const items = [
        {
            label: t('admin.kpiNewUsers'),
            val: formatNumber(k.newUsers ?? 0),
            delta: k.usersDelta || '0%',
            sub: t('admin.kpiPrevUsers', { count: formatNumber(k.prevUsers ?? 0) }),
        },
        {
            label: t('admin.kpiNewPosts'),
            val: formatNumber(k.newPosts ?? 0),
            delta: k.postsDelta || '0%',
            sub: t('admin.kpiLostFoundSub', {
                lost: formatNumber(k.lostPosts ?? 0),
                found: formatNumber(k.foundPosts ?? 0),
            }),
        },
        {
            label: t('admin.kpiHandoverSuccess'),
            val: formatNumber(k.completedHandovers ?? 0),
            delta: k.handoversDelta || '0%',
            sub: t('admin.kpiCompletionRate', { rate: formatNumber(matchPct) }),
        },
        {
            label: t('admin.kpiAiImages'),
            val: `${formatNumber(k.aiEmbedded ?? 0)} / ${formatNumber(k.aiTotal ?? 0)}`,
            delta: t('admin.kpiAiCoverage', { pct: formatNumber(aiPct) }),
            sub: t('admin.kpiWithGps', { count: formatNumber(tech.postsWithLocation ?? 0) }),
        },
    ];
    return items
        .map(
            (item) => `<div class="adm-kpi-card">
                <div class="adm-kpi-top"><span class="adm-kpi-label">${escapeFn(item.label)}</span></div>
                <div class="adm-kpi-mid">
                    <span class="adm-kpi-val">${escapeFn(String(item.val))}</span>
                    <span class="adm-kpi-badge">${escapeFn(item.delta)}</span>
                </div>
                <p class="adm-kpi-sub">${escapeFn(item.sub)}</p>
            </div>`
        )
        .join('');
}

export function renderTechStats(tech) {
    return `
        <div class="adm-stat-mini">
            <strong>${esc(formatNumber(tech.postsWithLocation || 0))} / ${esc(formatNumber(tech.totalPosts || 0))}</strong>
            <span>${esc(t('admin.techGps'))}</span>
        </div>
        <div class="adm-stat-mini">
            <strong class="adm-stat-val--brand">${esc(formatNumber(tech.aiEmbedded || 0))} / ${esc(formatNumber(tech.aiTotal || 0))}</strong>
            <span>${esc(t('admin.techAi'))}</span>
        </div>
        <div class="adm-stat-mini">
            <strong class="adm-stat-val--orange">${esc(formatNumber(tech.conversations || 0))}</strong>
            <span>${esc(t('admin.techConversations'))}</span>
        </div>`;
}
