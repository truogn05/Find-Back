import { getTheme, t, tCategory } from '../../../utils/preferences.js';

function chartPalette() {
    const isDark = getTheme() === 'dark';
    return {
        grid: isDark ? '#1f332e' : '#F1F5F9',
        tick: isDark ? '#94a3b8' : '#64748b',
        legend: isDark ? '#cbd5e1' : '#334155',
        brand: isDark ? '#10B981' : '#0D5C4D',
        brandFillTop: isDark ? 'rgba(16, 185, 129, 0.28)' : 'rgba(13, 92, 77, 0.22)',
        brandFillBottom: isDark ? 'rgba(16, 185, 129, 0.0)' : 'rgba(13, 92, 77, 0.0)',
    };
}

function createTrendChart(Chart, canvas, series, range, pal) {
    const ctx2d = canvas.getContext('2d');
    const gradBrand = ctx2d.createLinearGradient(0, 0, 0, 300);
    gradBrand.addColorStop(0, pal.brandFillTop);
    gradBrand.addColorStop(1, pal.brandFillBottom);
    const pointRadius = range === '100d' ? 2 : range === '28d' ? 3 : 4;

    return new Chart(ctx2d, {
        type: 'line',
        data: {
            labels: series.labels,
            datasets: [
                {
                    label: t('admin.legendNewPosts'),
                    data: series.posts,
                    borderColor: pal.brand,
                    backgroundColor: gradBrand,
                    fill: true,
                    borderWidth: 2.3,
                    tension: 0.3,
                    pointRadius,
                },
                {
                    label: t('admin.legendNewUsers'),
                    data: series.users,
                    borderColor: '#3B82F6',
                    backgroundColor: 'transparent',
                    borderWidth: 2,
                    tension: 0.3,
                    pointRadius: Math.max(1.5, pointRadius - 0.5),
                },
                {
                    label: t('admin.legendHandovers'),
                    data: series.handovers,
                    borderColor: '#F97316',
                    backgroundColor: 'transparent',
                    borderWidth: 2,
                    borderDash: [5, 4],
                    tension: 0.3,
                    pointRadius: Math.max(1.5, pointRadius - 0.5),
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: 'index', intersect: false },
            plugins: { legend: { display: false } },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { precision: 0, color: pal.tick },
                    grid: { color: pal.grid },
                    border: { display: false },
                },
                x: {
                    grid: { display: false },
                    border: { display: false },
                    ticks: {
                        color: pal.tick,
                        autoSkip: false,
                        maxRotation: range === '7d' ? 0 : 50,
                        minRotation: range === '100d' ? 50 : 0,
                        font: { size: range === '100d' ? 10 : 11 },
                    },
                },
            },
        },
    });
}

function createCategoryChart(Chart, canvas, categories, pal) {
    const cats = Array.isArray(categories) ? categories : [];
    return new Chart(canvas, {
        type: 'bar',
        data: {
            labels: cats.map((c) => tCategory(c.name)),
            datasets: [
                {
                    label: t('admin.catCountLabel'),
                    data: cats.map((c) => Number(c.count || 0)),
                    backgroundColor: pal.brand,
                    hoverBackgroundColor: '#F97316',
                    borderRadius: 6,
                    barThickness: 18,
                },
            ],
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: { precision: 0, color: pal.tick },
                    grid: { color: pal.grid },
                    border: { display: false },
                },
                y: {
                    ticks: { color: pal.legend },
                    grid: { display: false },
                    border: { display: false },
                },
            },
        },
    });
}

function createRatioChart(Chart, canvas, ratio, pal) {
    return new Chart(canvas, {
        type: 'doughnut',
        data: {
            labels: [t('admin.ratioLost'), t('admin.ratioFound')],
            datasets: [
                {
                    data: Array.isArray(ratio) ? ratio : [0, 0],
                    backgroundColor: ['#EF4444', '#10B981'],
                    borderWidth: 0,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '66%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: pal.legend,
                        usePointStyle: true,
                        font: { size: 11, weight: '600' },
                    },
                },
            },
        },
    });
}

export function renderInsightsCharts(root, Chart, data, range, charts) {
    const pal = chartPalette();
    const trendCanvas = root.querySelector('#adm-chart-trend');
    if (trendCanvas) {
        const series = data.series || { labels: [], posts: [], users: [], handovers: [] };
        charts.trend = createTrendChart(Chart, trendCanvas, series, range, pal);
    }
    const catCanvas = root.querySelector('#adm-chart-category');
    if (catCanvas) {
        charts.category = createCategoryChart(Chart, catCanvas, data.categories, pal);
    }
    const ratioCanvas = root.querySelector('#adm-chart-ratio');
    if (ratioCanvas) {
        charts.ratio = createRatioChart(Chart, ratioCanvas, data.ratio, pal);
    }
}
