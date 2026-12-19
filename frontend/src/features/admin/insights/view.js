import { icon } from '../../../components/icons.js';

export function renderInsightsShell() {
    return `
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
                    <span class="adm-legend-item adm-legend-item--brand"><span class="adm-dot adm-dot--brand"></span>Bài đăng mới</span>
                    <span class="adm-legend-item adm-legend-item--blue"><span class="adm-dot adm-dot--blue"></span>Người dùng mới</span>
                    <span class="adm-legend-item adm-legend-item--orange"><span class="adm-dot adm-dot--orange"></span>Bàn giao thành công</span>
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

            <div class="adm-card adm-col-5 adm-card--spread">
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
}

export function renderInsightsKpis(k, t, esc) {
    const aiPct = k.aiTotal ? Math.round((k.aiEmbedded / k.aiTotal) * 100) : 0;
    const matchPct = k.newPosts
        ? Math.round((k.completedHandovers / Math.max(1, k.newPosts)) * 1000) / 10
        : 0;
    const items = [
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
    ];
    return items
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

export function renderTechStats(t) {
    return `
        <div class="adm-stat-mini">
            <strong>${Number(t.postsWithLocation || 0)} / ${Number(t.totalPosts || 0)}</strong>
            <span>Tin có vị trí GPS</span>
        </div>
        <div class="adm-stat-mini">
            <strong class="adm-stat-val--brand">${Number(t.aiEmbedded || 0)} / ${Number(t.aiTotal || 0)}</strong>
            <span>Ảnh trích xuất AI</span>
        </div>
        <div class="adm-stat-mini">
            <strong class="adm-stat-val--orange">${Number(t.conversations || 0)}</strong>
            <span>Cuộc trò chuyện</span>
        </div>`;
}
