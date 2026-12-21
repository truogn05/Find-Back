import { loadChartJs, exportAnalyticsCsv } from './charts.js';
import { renderInsightsKpis, renderInsightsShell, renderTechStats } from './insights/view.js';
import { renderInsightsCharts } from './insights/charts-render.js';
import { t } from '../../utils/preferences.js';

function destroyCharts(charts) {
    for (const k of Object.keys(charts)) {
        try {
            charts[k]?.destroy();
        } catch {}
        delete charts[k];
    }
}

export async function insights(root, ctx) {
    const { get, esc, toast } = ctx;
    let disposed = false;
    let currentRange = '7d';
    let currentData = null;
    const charts = {};

    root.innerHTML = renderInsightsShell();

    const kpiBox = root.querySelector('#adm-analytics-kpis');
    const subEl = root.querySelector('#adm-analytics-sub');
    const trendWrap = root.querySelector('#adm-trend-wrap');
    const techBox = root.querySelector('#adm-tech-stats');

    async function loadRange(range) {
        currentRange = range;
        root.querySelectorAll('.adm-range-btn').forEach((b) =>
            b.classList.toggle('is-active', b.dataset.range === range)
        );
        const [data, Chart] = await Promise.all([
            get(`/admin/insights?range=${encodeURIComponent(range)}`),
            loadChartJs(),
        ]);
        if (disposed) return;
        currentData = data;

        const k = data.kpis || {};
        const t = data.technical || {};
        if (subEl) subEl.textContent = data.subtitle || '';
        if (kpiBox) kpiBox.innerHTML = renderInsightsKpis(k, t, esc);
        if (techBox) techBox.innerHTML = renderTechStats(t);
        if (trendWrap) {
            trendWrap.classList.toggle('is-wide-28d', range === '28d');
            trendWrap.classList.toggle('is-wide-100d', range === '100d');
        }
        destroyCharts(charts);
        renderInsightsCharts(root, Chart, data, range, charts);
    }

    const onClick = async (ev) => {
        const rangeBtn = ev.target.closest('.adm-range-btn');
        if (rangeBtn) {
            const r = rangeBtn.dataset.range;
            if (r && r !== currentRange) loadRange(r).catch((e) => toast(e.message));
            return;
        }
        if (ev.target.closest('#adm-export-csv') && currentData) {
            exportAnalyticsCsv(currentData);
            toast(t('admin.csvExported', { range: currentRange }));
        }
    };
    root.addEventListener('click', onClick);

    try {
        await loadRange('7d');
    } catch (err) {
        if (!disposed) toast(err.message);
    }

    return () => {
        disposed = true;
        root.removeEventListener('click', onClick);
        destroyCharts(charts);
    };
}
