import { t } from '../../utils/preferences.js';

const CHART_JS_URL = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';

let chartLoader = null;

export function loadChartJs() {
    if (window.Chart) return Promise.resolve(window.Chart);
    if (chartLoader) return chartLoader;
    chartLoader = new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = CHART_JS_URL;
        el.onload = () => {
            if (window.Chart) resolve(window.Chart);
            else reject(new Error(t('admin.chartLibInitErr')));
        };
        el.onerror = () => {
            chartLoader = null;
            reject(new Error(t('admin.chartLibLoadErr')));
        };
        document.head.appendChild(el);
    });
    return chartLoader;
}

export function exportAnalyticsCsv(data) {
    const series = data?.series || data?.overview?.daily7d || {};
    const labels = Array.isArray(series.labels) ? series.labels : [];
    const posts = Array.isArray(series.posts)
        ? series.posts
        : labels.map((_, i) => (series.lost?.[i] || 0) + (series.found?.[i] || 0));
    const users = Array.isArray(series.users) ? series.users : labels.map(() => 0);
    const handovers = Array.isArray(series.handovers) ? series.handovers : labels.map(() => 0);

    const rows = [
        [
            t('admin.csvColTime'),
            t('admin.csvColPosts'),
            t('admin.csvColUsers'),
            t('admin.csvColHandovers'),
        ],
        ...labels.map((lbl, i) => [lbl, posts[i] ?? 0, users[i] ?? 0, handovers[i] ?? 0]),
    ];
    const csv = '\uFEFF' + rows.map((r) => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `findback-analytics-${data?.range || '7d'}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
