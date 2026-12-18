import { get, post } from '../../../services/api.js';
import { badge, esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { loadChartJs } from '../charts.js';
import { formatShortDate, formatDateTime, reportKindLabel, userModalMarkup } from './shared.js';

function renderOverviewShell() {
    return `<div class="adm-page">
        <div class="adm-head">
            <div>
                <div class="adm-status-pill"><span class="adm-status-dot"></span><span>Hệ thống vận hành ổn định · Cập nhật thời gian thực</span></div>
                <h1>Tổng quan hệ thống FindBack</h1>
                <p>Theo dõi sức khỏe nền tảng, tốc độ tìm lại đồ và các báo cáo, tranh chấp cần xử lý.</p>
            </div>
            <div class="adm-head-actions">
                <a href="/admin/insights" data-nav class="adm-btn">${icon('chart', 'ico-sm', '1.8')}<span>Phân tích chuyên sâu</span></a>
                <button type="button" id="adm-ov-add-user" class="adm-btn adm-btn--primary">${icon('plus', 'ico-sm', '2.2')}<span>Thêm tài khoản</span></button>
            </div>
        </div>
        <section class="adm-kpi-grid" id="adm-ov-kpis"></section>
        <section class="adm-grid-12">
            <div class="adm-card adm-col-8">
                <div class="adm-card-head">
                    <div><h2>Lưu lượng tin đăng &amp; Hoàn trả (7 ngày gần nhất)</h2><p>So sánh số tin báo mất, nhặt được và giao dịch bàn giao hoàn tất theo ngày</p></div>
                    <a href="/admin/insights" data-nav class="adm-card-link">Mở bộ lọc 28 / 100 ngày →</a>
                </div>
                <div class="adm-chart-box"><canvas id="adm-ov-chart-main"></canvas></div>
            </div>
            <div class="adm-card adm-col-4 adm-card--between">
                <div class="adm-card-head"><div><h2>Trạng thái tin đăng</h2><p id="adm-ov-donut-sub">Tỷ trọng toàn bộ tin hiện có trên hệ thống</p></div></div>
                <div class="adm-chart-box adm-chart-box--donut"><canvas id="adm-ov-chart-donut"></canvas></div>
                <div class="adm-stat-mini-grid" id="adm-ov-donut-stats"></div>
            </div>
        </section>
        <section class="adm-grid-12">
            <div class="adm-card adm-col-7">
                <div class="adm-card-head">
                    <div><h2>Báo cáo &amp; Tranh chấp mới nhất</h2><p>Các khiếu nại và báo cáo cần quản trị viên theo dõi xử lý</p></div>
                    <a href="/admin/reports" data-nav class="adm-card-link">Xem tất cả →</a>
                </div>
                <div id="adm-ov-reports"></div>
            </div>
            <div class="adm-card adm-col-5">
                <div class="adm-card-head">
                    <div><h2>Hoạt động quản trị gần đây</h2><p>Lưu vết các thao tác quản trị mới nhất</p></div>
                    <a href="/admin/audit" data-nav class="adm-card-link">Nhật ký →</a>
                </div>
                <div id="adm-ov-audit" class="adm-audit-timeline"></div>
            </div>
        </section>
    </div>${userModalMarkup()}`;
}

function renderOverviewKpis(ov) {
    return `
        <a href="/admin/users" data-nav class="adm-kpi-card">
            <div class="adm-kpi-top"><span class="adm-kpi-label">Tổng tài khoản</span><span class="adm-kpi-icon is-brand">${icon('user', 'ico-sm')}</span></div>
            <div class="adm-kpi-mid"><span class="adm-kpi-val">${Number(ov.totalUsers || 0)}</span><span class="adm-kpi-badge">+${Number(ov.newUsersWeek || 0)} tuần này</span></div>
            <p class="adm-kpi-sub">${Number(ov.activeUsers || 0)} đang hoạt động · ${Number(ov.lockedUsers || 0)} đang bị khóa</p>
        </a>
        <a href="/admin/insights" data-nav class="adm-kpi-card">
            <div class="adm-kpi-top"><span class="adm-kpi-label">Tổng tin đăng</span><span class="adm-kpi-icon is-blue">${icon('fileText', 'ico-sm')}</span></div>
            <div class="adm-kpi-mid"><span class="adm-kpi-val">${Number(ov.totalPosts || 0)}</span><span class="adm-kpi-badge">+${Number(ov.newPostsWeek || 0)} tin tuần này</span></div>
            <p class="adm-kpi-sub">${Number(ov.openPosts || 0)} đang mở · ${Number(ov.resolvedPosts || 0)} đã tìm lại</p>
        </a>
        <a href="/admin/reports" data-nav class="adm-kpi-card">
            <div class="adm-kpi-top"><span class="adm-kpi-label">Báo cáo đang mở</span><span class="adm-kpi-icon is-amber">${icon('flag', 'ico-sm')}</span></div>
            <div class="adm-kpi-mid"><span class="adm-kpi-val is-accent">${Number(ov.openReportsTotal || 0)}</span><span class="adm-kpi-badge is-warn">${ov.openReportsTotal > 0 ? 'Cần xử lý' : 'Đã sạch'}</span></div>
            <p class="adm-kpi-sub">Bấm để mở danh sách báo cáo &amp; tranh chấp</p>
        </a>
        <a href="/admin/insights" data-nav class="adm-kpi-card">
            <div class="adm-kpi-top"><span class="adm-kpi-label">Bàn giao hoàn tất</span><span class="adm-kpi-icon is-emerald">${icon('check', 'ico-sm', '2.1')}</span></div>
            <div class="adm-kpi-mid"><span class="adm-kpi-val">${Number(ov.completedHandoversTotal || 0)}</span><span class="adm-kpi-badge is-brand">${Number(ov.matchRate || 0)}% tỷ lệ tìm lại</span></div>
            <p class="adm-kpi-sub">100% có xác nhận bàn giao 2 phía</p>
        </a>`;
}

function renderRecentReportRow(r) {
    return `<div class="adm-list-row">
        <div class="adm-flex-min">
            <div class="adm-row-badge-line"><span class="adm-kind-pill">${esc(reportKindLabel(r.kind))}</span>${badge(r.status)}</div>
            <strong class="adm-row-title">${esc(r.title)}</strong>
            <small class="adm-row-meta">${esc(r.reason)} · ${esc(r.reporter || '')} · ${esc(formatShortDate(r.createdAt))}</small>
        </div>
        <a href="/admin/reports" data-nav class="adm-btn adm-btn--sm">Xử lý</a>
    </div>`;
}

function renderRecentAuditRow(a) {
    return `<div class="adm-audit-item">
        <span class="adm-audit-dot"></span>
        <div class="adm-min-0">
            <p class="adm-audit-title">${esc(a.reason || a.action)}</p>
            <small class="adm-audit-sub">${esc(a.actor_email || a.actor_name || 'Hệ thống')} · ${esc(formatDateTime(a.created_at))}</small>
        </div>
    </div>`;
}

function renderOverviewCharts(root, Chart, ov, charts) {
    const daily7d = ov.daily7d || { labels: [], lost: [], found: [], handovers: [] };
    const mainCanvas = root.querySelector('#adm-ov-chart-main');
    if (mainCanvas) {
        charts.main = new Chart(mainCanvas, {
            type: 'bar',
            data: {
                labels: daily7d.labels,
                datasets: [
                    { label: 'Tin mất đồ', data: daily7d.lost, backgroundColor: '#0D5C4D', borderRadius: 6, barPercentage: 0.65 },
                    { label: 'Tin nhặt được', data: daily7d.found, backgroundColor: '#6EE7B7', borderRadius: 6, barPercentage: 0.65 },
                    { label: 'Bàn giao hoàn tất', data: daily7d.handovers, backgroundColor: '#F97316', borderRadius: 6, barPercentage: 0.65 },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, font: { size: 11, weight: '600' } } } },
                scales: {
                    y: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#F1F5F9' }, border: { display: false } },
                    x: { grid: { display: false }, border: { display: false } },
                },
            },
        });
    }
    const donutCanvas = root.querySelector('#adm-ov-chart-donut');
    if (donutCanvas) {
        charts.donut = new Chart(donutCanvas, {
            type: 'doughnut',
            data: {
                labels: ['Đang mở', 'Đang bàn giao', 'Đã tìm lại'],
                datasets: [{ data: [Number(ov.openPosts || 0), Number(ov.reservedPosts || 0), Number(ov.resolvedPosts || 0)], backgroundColor: ['#0D5C4D', '#F97316', '#34D399'], borderWidth: 0, hoverOffset: 6 }],
            },
            options: { responsive: true, maintainAspectRatio: false, cutout: '68%', plugins: { legend: { display: false } } },
        });
    }
}

export async function mountOverview(root, ctx) {
    const { toast } = ctx;
    let disposed = false;
    const charts = {};
    const destroyCharts = () => {
        for (const k of Object.keys(charts)) {
            try { charts[k]?.destroy(); } catch {}
            delete charts[k];
        }
    };

    root.innerHTML = renderOverviewShell();
    const userDlg = root.querySelector('#adm-user-dialog');
    const userForm = root.querySelector('#adm-user-form');

    async function loadOverview() {
        const [data, Chart] = await Promise.all([get('/admin/insights?range=7d'), loadChartJs()]);
        if (disposed) return;
        const ov = data.overview || {};
        const kpiEl = root.querySelector('#adm-ov-kpis');
        if (kpiEl) kpiEl.innerHTML = renderOverviewKpis(ov);
        const donutSub = root.querySelector('#adm-ov-donut-sub');
        if (donutSub) donutSub.textContent = `Tỷ trọng toàn bộ ${Number(ov.totalPosts || 0)} tin hiện có trên hệ thống`;
        const donutStats = root.querySelector('#adm-ov-donut-stats');
        if (donutStats) {
            donutStats.innerHTML = `
                <div class="adm-stat-mini"><span class="adm-legend-label"><span class="adm-dot adm-dot--brand"></span>Đang mở</span><strong>${Number(ov.openPosts || 0)}</strong></div>
                <div class="adm-stat-mini"><span class="adm-legend-label"><span class="adm-dot adm-dot--emerald"></span>Đã tìm lại</span><strong>${Number(ov.resolvedPosts || 0)}</strong></div>`;
        }
        const recent = Array.isArray(ov.recentReports) ? ov.recentReports : [];
        const reportsBox = root.querySelector('#adm-ov-reports');
        if (reportsBox) {
            reportsBox.innerHTML = recent.length
                ? recent.slice(0, 5).map(renderRecentReportRow).join('')
                : '<p class="adm-empty-inline">Chưa có báo cáo hay tranh chấp nào.</p>';
        }
        const logs = Array.isArray(ov.recentAudit) ? ov.recentAudit : [];
        const auditBox = root.querySelector('#adm-ov-audit');
        if (auditBox) {
            auditBox.innerHTML = logs.length
                ? logs.slice(0, 5).map(renderRecentAuditRow).join('')
                : '<p class="adm-empty-inline">Chưa có nhật ký quản trị.</p>';
        }
        destroyCharts();
        renderOverviewCharts(root, Chart, ov, charts);
    }

    root.addEventListener('click', (ev) => {
        if (ev.target.closest('#adm-ov-add-user')) {
            userForm?.reset();
            root.querySelector('#adm-ufm-pw-wrap').hidden = false;
            root.querySelector('#adm-ufm-pw').required = true;
            userDlg?.showModal();
        } else if (ev.target.closest('#adm-ufm-close') || ev.target.closest('#adm-ufm-cancel')) {
            userDlg?.close();
        }
    });
    userForm?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(userForm);
        const submitBtn = userForm.querySelector('button[type=submit]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            await post('/admin/users', {
                displayName: String(fd.get('displayName') || '').trim(),
                username: String(fd.get('username') || '').trim(),
                role: String(fd.get('role') || 'USER'),
                email: String(fd.get('email') || '').trim(),
                password: String(fd.get('password') || ''),
            });
            userDlg?.close();
            toast('Đã tạo tài khoản mới.');
            await loadOverview();
        } catch (err) {
            toast(err.message);
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    try { await loadOverview(); } catch (err) { if (!disposed) toast(err.message); }
    return () => { disposed = true; destroyCharts(); };
}
