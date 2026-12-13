import { icon } from '../../components/icons.js';
import { loadChartJs, exportAnalyticsCsv } from './charts.js';

export async function insights(root, ctx) {
    const { get, esc, toast } = ctx;
    let disposed = false;
    let currentRange = '7d';
    let currentData = null;
    const charts = {};

    const destroyCharts = () => {
        for (const k of Object.keys(charts)) {
            try {
                charts[k]?.destroy();
            } catch {}
            delete charts[k];
        }
    };

    root.innerHTML = `
    <div class="adm-page">
        <div class="adm-head">
            <div>
                <h1>Phân tích hệ thống</h1>
                <p>Theo dõi tăng trưởng người dùng, bài đăng, tỷ lệ hoàn trả và hiệu quả đối ứng AI theo từng giai đoạn.</p>
            </div>
            <div class="adm-head-actions">
                <div class="adm-range-group" role="group" aria-label="Chọn khoảng thời gian">
                    <button type="button" class="adm-range-btn" data-range="1d">Theo ngày</button>
                    <button type="button" class="adm-range-btn is-active" data-range="7d">7 ngày</button>
                    <button type="button" class="adm-range-btn" data-range="28d">28 ngày</button>
                    <button type="button" class="adm-range-btn" data-range="100d">100 ngày</button>
                </div>
                <button type="button" id="adm-export-csv" class="adm-btn">
                    ${icon('download', 'ico-sm', '1.8')}
                    <span>Xuất CSV</span>
                </button>
            </div>
        </div>

        <section class="adm-kpi-grid" id="adm-analytics-kpis"></section>

        <section class="adm-card">
            <div class="adm-card-head">
                <div>
                    <h2>Biểu đồ tăng trưởng Người dùng, Bài đăng &amp; Hoàn trả</h2>
                    <p id="adm-analytics-sub">Đang tải dữ liệu…</p>
                </div>
                <div class="adm-legend-row">
                    <span class="adm-legend-item" style="color:#0d5c4d"><span class="adm-dot" style="background:#0d5c4d"></span>Bài đăng mới</span>
                    <span class="adm-legend-item" style="color:#2563eb"><span class="adm-dot" style="background:#3b82f6"></span>Người dùng mới</span>
                    <span class="adm-legend-item" style="color:#ea580c"><span class="adm-dot" style="background:#f97316"></span>Bàn giao thành công</span>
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
                        <h2>Phân bố tin đăng theo danh mục</h2>
                        <p>Nhóm danh mục hoạt động trên FindBack trong giai đoạn đã chọn</p>
                    </div>
                </div>
                <div class="adm-chart-box"><canvas id="adm-chart-category"></canvas></div>
            </div>

            <div class="adm-card adm-col-5" style="justify-content:space-between">
                <div class="adm-card-head">
                    <div>
                        <h2>Tỷ lệ loại tin &amp; Chỉ số kỹ thuật</h2>
                        <p>Phân bổ Mất đồ / Nhặt được và độ phủ dữ liệu GPS, AI</p>
                    </div>
                </div>
                <div class="adm-chart-box adm-chart-box--donut"><canvas id="adm-chart-ratio"></canvas></div>
                <div class="adm-stat-mini-grid is-3" id="adm-tech-stats"></div>
            </div>
        </section>
    </div>`;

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
        const aiPct = k.aiTotal ? Math.round((k.aiEmbedded / k.aiTotal) * 100) : 0;
        const matchPct = k.newPosts
            ? Math.round((k.completedHandovers / Math.max(1, k.newPosts)) * 1000) / 10
            : 0;

        if (subEl) subEl.textContent = data.subtitle || '';

        if (kpiBox) {
            kpiBox.innerHTML = [
                {
                    label: 'Người dùng mới',
                    val: k.newUsers ?? 0,
                    delta: k.usersDelta || '0%',
                    sub: `Kỳ trước: ${k.prevUsers ?? 0} tài khoản`,
                },
                {
                    label: 'Bài đăng mới',
                    val: k.newPosts ?? 0,
                    delta: k.postsDelta || '0%',
                    sub: `${k.lostPosts ?? 0} mất đồ · ${k.foundPosts ?? 0} nhặt được`,
                },
                {
                    label: 'Bàn giao thành công',
                    val: k.completedHandovers ?? 0,
                    delta: k.handoversDelta || '0%',
                    sub: `Tỷ lệ hoàn tất ${matchPct}% trên số tin mới`,
                },
                {
                    label: 'Ảnh có đặc trưng AI',
                    val: `${k.aiEmbedded ?? 0} / ${k.aiTotal ?? 0}`,
                    delta: `${aiPct}% độ phủ`,
                    sub: `${t.postsWithLocation ?? 0} tin có tọa độ bản đồ`,
                },
            ]
                .map(
                    (item) => `<div class="adm-kpi-card">
                        <div class="adm-kpi-top"><span class="adm-kpi-label">${esc(item.label)}</span></div>
                        <div class="adm-kpi-mid">
                            <span class="adm-kpi-val">${esc(String(item.val))}</span>
                            <span class="adm-kpi-badge">${esc(item.delta)}</span>
                        </div>
                        <p class="adm-kpi-sub">${esc(item.sub)}</p>
                    </div>`
                )
                .join('');
        }

        if (techBox) {
            techBox.innerHTML = `
                <div class="adm-stat-mini">
                    <strong>${Number(t.postsWithLocation || 0)} / ${Number(t.totalPosts || 0)}</strong>
                    <span>Tin có vị trí GPS</span>
                </div>
                <div class="adm-stat-mini">
                    <strong style="color:#0d5c4d">${Number(t.aiEmbedded || 0)} / ${Number(t.aiTotal || 0)}</strong>
                    <span>Ảnh trích xuất AI</span>
                </div>
                <div class="adm-stat-mini">
                    <strong style="color:#ea580c">${Number(t.conversations || 0)}</strong>
                    <span>Cuộc trò chuyện</span>
                </div>`;
        }

        if (trendWrap) {
            trendWrap.classList.toggle('is-wide-28d', range === '28d');
            trendWrap.classList.toggle('is-wide-100d', range === '100d');
        }

        destroyCharts();

        const series = data.series || { labels: [], posts: [], users: [], handovers: [] };
        const trendCanvas = root.querySelector('#adm-chart-trend');
        if (trendCanvas) {
            const ctx2d = trendCanvas.getContext('2d');
            const gradBrand = ctx2d.createLinearGradient(0, 0, 0, 300);
            gradBrand.addColorStop(0, 'rgba(13, 92, 77, 0.22)');
            gradBrand.addColorStop(1, 'rgba(13, 92, 77, 0.0)');
            const pointRadius = range === '100d' ? 2 : range === '28d' ? 3 : 4;

            charts.trend = new Chart(ctx2d, {
                type: 'line',
                data: {
                    labels: series.labels,
                    datasets: [
                        {
                            label: 'Bài đăng mới',
                            data: series.posts,
                            borderColor: '#0D5C4D',
                            backgroundColor: gradBrand,
                            fill: true,
                            borderWidth: 2.3,
                            tension: 0.3,
                            pointRadius,
                        },
                        {
                            label: 'Người dùng mới',
                            data: series.users,
                            borderColor: '#3B82F6',
                            backgroundColor: 'transparent',
                            borderWidth: 2,
                            tension: 0.3,
                            pointRadius: Math.max(1.5, pointRadius - 0.5),
                        },
                        {
                            label: 'Bàn giao thành công',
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
                            ticks: { precision: 0 },
                            grid: { color: '#F1F5F9' },
                            border: { display: false },
                        },
                        x: {
                            grid: { display: false },
                            border: { display: false },
                            ticks: {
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

        const catCanvas = root.querySelector('#adm-chart-category');
        if (catCanvas) {
            const cats = Array.isArray(data.categories) ? data.categories : [];
            charts.category = new Chart(catCanvas, {
                type: 'bar',
                data: {
                    labels: cats.map((c) => c.name),
                    datasets: [
                        {
                            label: 'Số tin đăng',
                            data: cats.map((c) => Number(c.count || 0)),
                            backgroundColor: '#0D5C4D',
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
                            ticks: { precision: 0 },
                            grid: { color: '#F1F5F9' },
                            border: { display: false },
                        },
                        y: {
                            grid: { display: false },
                            border: { display: false },
                        },
                    },
                },
            });
        }

        const ratioCanvas = root.querySelector('#adm-chart-ratio');
        if (ratioCanvas) {
            const ratio = Array.isArray(data.ratio) ? data.ratio : [0, 0];
            charts.ratio = new Chart(ratioCanvas, {
                type: 'doughnut',
                data: {
                    labels: ['Tin mất đồ', 'Tin nhặt được'],
                    datasets: [
                        {
                            data: ratio,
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
                                usePointStyle: true,
                                font: { size: 11, weight: '600' },
                            },
                        },
                    },
                },
            });
        }
    }

    const onClick = async (ev) => {
        const rangeBtn = ev.target.closest('.adm-range-btn');
        if (rangeBtn) {
            const r = rangeBtn.dataset.range;
            if (r && r !== currentRange) {
                loadRange(r).catch((e) => toast(e.message));
            }
            return;
        }
        if (ev.target.closest('#adm-export-csv')) {
            if (!currentData) return;
            exportAnalyticsCsv(currentData);
            toast(`Đã xuất file báo cáo CSV (${currentRange})`);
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
        destroyCharts();
    };
}
