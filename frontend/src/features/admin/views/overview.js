import { get, post } from '../../../services/api.js';
import { badge, esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { formatNumber, getTheme, t } from '../../../utils/preferences.js';
import { loadChartJs } from '../charts.js';
import { formatShortDate, formatDateTime, reportKindLabel, userModalMarkup } from './shared.js';

function renderOverviewShell() {
    return `<div class="adm-page">
        <div class="adm-head">
            <div>
                <div class="adm-status-pill"><span class="adm-status-dot"></span><span>${esc(t('admin.statusBanner'))}</span></div>
                <h1>${esc(t('admin.overviewTitle'))}</h1>
                <p>${esc(t('admin.overviewSub'))}</p>
            </div>
            <div class="adm-head-actions">
                <a href="/admin/insights" data-nav class="adm-btn">${icon('chart', 'ico-sm', '1.8')}<span>${esc(t('admin.btnInsights'))}</span></a>
                <button type="button" id="adm-ov-add-user" class="adm-btn adm-btn--primary">${icon('plus', 'ico-sm', '2.2')}<span>${esc(t('admin.btnAddUser'))}</span></button>
            </div>
        </div>
        <section class="adm-kpi-grid" id="adm-ov-kpis"></section>
        <section class="adm-grid-12">
            <div class="adm-card adm-col-8">
                <div class="adm-card-head">
                    <div><h2>${esc(t('admin.chartTrafficTitle'))}</h2><p>${esc(t('admin.chartTrafficSub'))}</p></div>
                    <a href="/admin/insights" data-nav class="adm-card-link">${esc(t('admin.openLongFilter'))}</a>
                </div>
                <div class="adm-chart-box"><canvas id="adm-ov-chart-main"></canvas></div>
            </div>
            <div class="adm-card adm-col-4 adm-card--between">
                <div class="adm-card-head"><div><h2>${esc(t('admin.chartStatusTitle'))}</h2><p id="adm-ov-donut-sub">${esc(t('admin.chartStatusSub'))}</p></div></div>
                <div class="adm-chart-box adm-chart-box--donut"><canvas id="adm-ov-chart-donut"></canvas></div>
                <div class="adm-stat-mini-grid" id="adm-ov-donut-stats"></div>
            </div>
        </section>
        <section class="adm-grid-12">
            <div class="adm-card adm-col-7">
                <div class="adm-card-head">
                    <div><h2>${esc(t('admin.recentReportsTitle'))}</h2><p>${esc(t('admin.recentReportsSub'))}</p></div>
                    <a href="/admin/reports" data-nav class="adm-card-link">${esc(t('admin.viewAll'))}</a>
                </div>
                <div id="adm-ov-reports"></div>
            </div>
            <div class="adm-card adm-col-5">
                <div class="adm-card-head">
                    <div><h2>${esc(t('admin.recentAuditTitle'))}</h2><p>${esc(t('admin.recentAuditSub'))}</p></div>
                    <a href="/admin/audit" data-nav class="adm-card-link">${esc(t('admin.viewAudit'))}</a>
                </div>
                <div id="adm-ov-audit" class="adm-audit-timeline"></div>
            </div>
        </section>
    </div>${userModalMarkup()}`;
}

function renderOverviewKpis(ov) {
    return `
        <a href="/admin/users" data-nav class="adm-kpi-card">
            <div class="adm-kpi-top"><span class="adm-kpi-label">${esc(t('admin.kpiTotalUsers'))}</span><span class="adm-kpi-icon is-brand">${icon('user', 'ico-sm')}</span></div>
            <div class="adm-kpi-mid"><span class="adm-kpi-val">${esc(formatNumber(ov.totalUsers || 0))}</span><span class="adm-kpi-badge">${esc(t('admin.kpiNewUsersWeek', { count: formatNumber(ov.newUsersWeek || 0) }))}</span></div>
            <p class="adm-kpi-sub">${esc(t('admin.kpiUsersSub', { active: formatNumber(ov.activeUsers || 0), locked: formatNumber(ov.lockedUsers || 0) }))}</p>
        </a>
        <a href="/admin/insights" data-nav class="adm-kpi-card">
            <div class="adm-kpi-top"><span class="adm-kpi-label">${esc(t('admin.kpiTotalPosts'))}</span><span class="adm-kpi-icon is-blue">${icon('fileText', 'ico-sm')}</span></div>
            <div class="adm-kpi-mid"><span class="adm-kpi-val">${esc(formatNumber(ov.totalPosts || 0))}</span><span class="adm-kpi-badge">${esc(t('admin.kpiNewPostsWeek', { count: formatNumber(ov.newPostsWeek || 0) }))}</span></div>
            <p class="adm-kpi-sub">${esc(t('admin.kpiPostsSub', { open: formatNumber(ov.openPosts || 0), resolved: formatNumber(ov.resolvedPosts || 0) }))}</p>
        </a>
        <a href="/admin/reports" data-nav class="adm-kpi-card">
            <div class="adm-kpi-top"><span class="adm-kpi-label">${esc(t('admin.kpiOpenReports'))}</span><span class="adm-kpi-icon is-amber">${icon('flag', 'ico-sm')}</span></div>
            <div class="adm-kpi-mid"><span class="adm-kpi-val is-accent">${esc(formatNumber(ov.openReportsTotal || 0))}</span><span class="adm-kpi-badge is-warn">${esc(ov.openReportsTotal > 0 ? t('admin.kpiNeedsAction') : t('admin.kpiAllClear'))}</span></div>
            <p class="adm-kpi-sub">${esc(t('admin.kpiOpenReportsSub'))}</p>
        </a>
        <a href="/admin/insights" data-nav class="adm-kpi-card">
            <div class="adm-kpi-top"><span class="adm-kpi-label">${esc(t('admin.kpiCompletedHandovers'))}</span><span class="adm-kpi-icon is-emerald">${icon('check', 'ico-sm', '2.1')}</span></div>
            <div class="adm-kpi-mid"><span class="adm-kpi-val">${esc(formatNumber(ov.completedHandoversTotal || 0))}</span><span class="adm-kpi-badge is-brand">${esc(t('admin.kpiMatchRate', { rate: formatNumber(ov.matchRate || 0) }))}</span></div>
            <p class="adm-kpi-sub">${esc(t('admin.kpiHandoversSub'))}</p>
        </a>`;
}

function renderRecentReportRow(r) {
    return `<div class="adm-list-row">
        <div class="adm-flex-min">
            <div class="adm-row-badge-line"><span class="adm-kind-pill">${esc(reportKindLabel(r.kind))}</span>${badge(r.status)}</div>
            <strong class="adm-row-title">${esc(r.title)}</strong>
            <small class="adm-row-meta">${esc(r.reason)} · ${esc(r.reporter || '')} · ${esc(formatShortDate(r.createdAt))}</small>
        </div>
        <a href="/admin/reports" data-nav class="adm-btn adm-btn--sm">${esc(t('admin.handleBtn'))}</a>
    </div>`;
}

function renderRecentAuditRow(a) {
    return `<div class="adm-audit-item">
        <span class="adm-audit-dot"></span>
        <div class="adm-min-0">
            <p class="adm-audit-title">${esc(a.reason || a.action)}</p>
            <small class="adm-audit-sub">${esc(a.actor_email || a.actor_name || t('admin.systemActor'))} · ${esc(formatDateTime(a.created_at))}</small>
        </div>
    </div>`;
}

function renderOverviewCharts(root, Chart, ov, charts) {
    const isDark = getTheme() === 'dark';
    const gridColor = isDark ? '#1f332e' : '#F1F5F9';
    const tickColor = isDark ? '#94a3b8' : '#64748b';
    const legendColor = isDark ? '#cbd5e1' : '#334155';
    const brandColor = isDark ? '#10B981' : '#0D5C4D';
    const daily7d = ov.daily7d || { labels: [], lost: [], found: [], handovers: [] };
    const mainCanvas = root.querySelector('#adm-ov-chart-main');
    if (mainCanvas) {
        charts.main = new Chart(mainCanvas, {
            type: 'bar',
            data: {
                labels: daily7d.labels,
                datasets: [
                    { label: t('admin.seriesLost'), data: daily7d.lost, backgroundColor: brandColor, borderRadius: 6, barPercentage: 0.65 },
                    { label: t('admin.seriesFound'), data: daily7d.found, backgroundColor: '#6EE7B7', borderRadius: 6, barPercentage: 0.65 },
                    { label: t('admin.seriesHandovers'), data: daily7d.handovers, backgroundColor: '#F97316', borderRadius: 6, barPercentage: 0.65 },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom', labels: { color: legendColor, usePointStyle: true, boxWidth: 8, font: { size: 11, weight: '600' } } } },
                scales: {
                    y: { beginAtZero: true, ticks: { precision: 0, color: tickColor }, grid: { color: gridColor }, border: { display: false } },
                    x: { ticks: { color: tickColor }, grid: { display: false }, border: { display: false } },
                },
            },
        });
    }
    const donutCanvas = root.querySelector('#adm-ov-chart-donut');
    if (donutCanvas) {
        charts.donut = new Chart(donutCanvas, {
            type: 'doughnut',
            data: {
                labels: [t('admin.donutOpen'), t('admin.donutReserved'), t('admin.donutResolved')],
                datasets: [{ data: [Number(ov.openPosts || 0), Number(ov.reservedPosts || 0), Number(ov.resolvedPosts || 0)], backgroundColor: [brandColor, '#F97316', '#34D399'], borderWidth: 0, hoverOffset: 6 }],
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
        if (donutSub) donutSub.textContent = t('admin.chartStatusSubTotal', { total: formatNumber(ov.totalPosts || 0) });
        const donutStats = root.querySelector('#adm-ov-donut-stats');
        if (donutStats) {
            donutStats.innerHTML = `
                <div class="adm-stat-mini"><span class="adm-legend-label"><span class="adm-dot adm-dot--brand"></span>${esc(t('admin.donutOpen'))}</span><strong>${esc(formatNumber(ov.openPosts || 0))}</strong></div>
                <div class="adm-stat-mini"><span class="adm-legend-label"><span class="adm-dot adm-dot--emerald"></span>${esc(t('admin.donutResolved'))}</span><strong>${esc(formatNumber(ov.resolvedPosts || 0))}</strong></div>`;
        }
        const recent = Array.isArray(ov.recentReports) ? ov.recentReports : [];
        const reportsBox = root.querySelector('#adm-ov-reports');
        if (reportsBox) {
            reportsBox.innerHTML = recent.length
                ? recent.slice(0, 5).map(renderRecentReportRow).join('')
                : `<p class="adm-empty-inline">${esc(t('admin.emptyReports'))}</p>`;
        }
        const logs = Array.isArray(ov.recentAudit) ? ov.recentAudit : [];
        const auditBox = root.querySelector('#adm-ov-audit');
        if (auditBox) {
            auditBox.innerHTML = logs.length
                ? logs.slice(0, 5).map(renderRecentAuditRow).join('')
                : `<p class="adm-empty-inline">${esc(t('admin.emptyAudit'))}</p>`;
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
            toast(t('admin.userCreated'));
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
