import { get, post, api, user as currentUser } from '../../services/api.js';
import { head, badge, esc, date, btn, empty, link, numberedPager } from '../../components/ui.js';
import { icon, initials } from '../../components/icons.js';
import { toast } from '../../components/toast.js';
import { ask } from '../../components/dialog.js';
import { header } from '../../layouts/header.js';
import { adminNav } from './navigation.js';
import { loadChartJs } from './charts.js';

function formatShortDate(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
}

function formatDateTime(iso) {
    if (!iso) return '—';
    return new Date(iso).toLocaleString('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

function auditTagLabel(targetType, action) {
    if (action === 'CREATE_USER' || action === 'DELETE_USER' || targetType === 'USER') {
        return action === 'UPDATE_USER' ? 'Phân quyền' : 'Tài khoản';
    }
    if (targetType === 'DISPUTE' || targetType === 'disputes') return 'Tranh chấp';
    if (targetType === 'USER_REPORT' || targetType === 'reports') return 'Báo cáo';
    if (targetType === 'POST') return 'Bài đăng';
    return targetType || 'Hệ thống';
}

function reportKindLabel(kind) {
    return (
        {
            USER_REPORT: 'Báo cáo người dùng',
            POST_REPORT: 'Báo cáo bài đăng',
            CHAT_REPORT: 'Báo cáo tin nhắn',
            DISPUTE: 'Tranh chấp bàn giao',
        }[kind] || kind
    );
}

function userModalMarkup() {
    return `<dialog id="adm-user-dialog" class="adm-dialog">
        <div class="adm-dialog-head">
            <div>
                <h3 id="adm-ufm-title">Thêm tài khoản mới</h3>
                <p>Cấp tài khoản và thiết lập vai trò quản trị trên hệ thống.</p>
            </div>
            <button type="button" id="adm-ufm-close" class="fb-icon-btn" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
        </div>
        <form id="adm-user-form" class="adm-dialog-form">
            <input type="hidden" id="adm-ufm-id" name="id">
            <label>Họ và tên
                <input id="adm-ufm-name" name="displayName" type="text" required minlength="2" maxlength="80" placeholder="VD: Nguyễn Minh Quân">
            </label>
            <div class="adm-dialog-grid-2">
                <label>Tên đăng nhập
                    <input id="adm-ufm-handle" name="username" type="text" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" placeholder="minhquan">
                </label>
                <label>Vai trò
                    <select id="adm-ufm-role" name="role">
                        <option value="USER">Thành viên</option>
                        <option value="ADMIN">Quản trị viên</option>
                    </select>
                </label>
            </div>
            <label>Email
                <input id="adm-ufm-email" name="email" type="email" required maxlength="254" placeholder="quan@findback.demo">
            </label>
            <label id="adm-ufm-pw-wrap">Mật khẩu khởi tạo
                <input id="adm-ufm-pw" name="password" type="password" minlength="8" maxlength="128" placeholder="Tối thiểu 8 ký tự">
            </label>
            <div class="actions" style="justify-content:flex-end;margin-top:4px">
                <button type="button" id="adm-ufm-cancel" class="adm-btn">Hủy</button>
                <button type="submit" class="adm-btn adm-btn--primary">Lưu tài khoản</button>
            </div>
        </form>
    </dialog>`;
}

function deleteModalMarkup() {
    return `<dialog id="adm-delete-dialog" class="adm-dialog">
        <div class="adm-dialog-head">
            <div>
                <h3>Xóa tài khoản?</h3>
                <p id="adm-del-desc">Tài khoản sẽ bị vô hiệu hóa vĩnh viễn và ẩn thông tin cá nhân.</p>
            </div>
            <button type="button" id="adm-del-close" class="fb-icon-btn" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
        </div>
        <div class="actions" style="justify-content:flex-end;margin-top:8px">
            <button type="button" id="adm-del-cancel" class="adm-btn">Hủy</button>
            <button type="button" id="adm-del-confirm" class="adm-btn adm-btn--danger">Xác nhận xóa</button>
        </div>
    </dialog>`;
}

async function mountOverview(root, ctx) {
    const { nav, toast } = ctx;
    let disposed = false;
    const charts = {};

    const destroyCharts = () => {
        for (const k of Object.keys(charts)) {
            try {
                charts[k]?.destroy();
            } catch {}
            delete charts[k];
        }
    };

    root.innerHTML = `<div class="adm-page">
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
                    <div>
                        <h2>Lưu lượng tin đăng &amp; Hoàn trả (7 ngày gần nhất)</h2>
                        <p>So sánh số tin báo mất, nhặt được và giao dịch bàn giao hoàn tất theo ngày</p>
                    </div>
                    <a href="/admin/insights" data-nav class="adm-card-link">Mở bộ lọc 28 / 100 ngày →</a>
                </div>
                <div class="adm-chart-box"><canvas id="adm-ov-chart-main"></canvas></div>
            </div>

            <div class="adm-card adm-col-4" style="justify-content:space-between">
                <div class="adm-card-head">
                    <div>
                        <h2>Trạng thái tin đăng</h2>
                        <p id="adm-ov-donut-sub">Tỷ trọng toàn bộ tin hiện có trên hệ thống</p>
                    </div>
                </div>
                <div class="adm-chart-box adm-chart-box--donut"><canvas id="adm-ov-chart-donut"></canvas></div>
                <div class="adm-stat-mini-grid" id="adm-ov-donut-stats"></div>
            </div>
        </section>

        <section class="adm-grid-12">
            <div class="adm-card adm-col-7">
                <div class="adm-card-head">
                    <div>
                        <h2>Báo cáo &amp; Tranh chấp mới nhất</h2>
                        <p>Các khiếu nại và báo cáo cần quản trị viên theo dõi xử lý</p>
                    </div>
                    <a href="/admin/reports" data-nav class="adm-card-link">Xem tất cả →</a>
                </div>
                <div id="adm-ov-reports"></div>
            </div>

            <div class="adm-card adm-col-5">
                <div class="adm-card-head">
                    <div>
                        <h2>Hoạt động quản trị gần đây</h2>
                        <p>Lưu vết các thao tác quản trị mới nhất</p>
                    </div>
                    <a href="/admin/audit" data-nav class="adm-card-link">Nhật ký →</a>
                </div>
                <div id="adm-ov-audit" class="adm-audit-timeline"></div>
            </div>
        </section>
    </div>${userModalMarkup()}`;

    const userDlg = root.querySelector('#adm-user-dialog');
    const userForm = root.querySelector('#adm-user-form');

    async function loadOverview() {
        const [data, Chart] = await Promise.all([
            get('/admin/insights?range=7d'),
            loadChartJs(),
        ]);
        if (disposed) return;

        const ov = data.overview || {};
        const kpiEl = root.querySelector('#adm-ov-kpis');
        if (kpiEl) {
            kpiEl.innerHTML = `
                <a href="/admin/users" data-nav class="adm-kpi-card">
                    <div class="adm-kpi-top">
                        <span class="adm-kpi-label">Tổng tài khoản</span>
                        <span class="adm-kpi-icon is-brand">${icon('user', 'ico-sm')}</span>
                    </div>
                    <div class="adm-kpi-mid">
                        <span class="adm-kpi-val">${Number(ov.totalUsers || 0)}</span>
                        <span class="adm-kpi-badge">+${Number(ov.newUsersWeek || 0)} tuần này</span>
                    </div>
                    <p class="adm-kpi-sub">${Number(ov.activeUsers || 0)} đang hoạt động · ${Number(ov.lockedUsers || 0)} đang bị khóa</p>
                </a>
                <a href="/admin/insights" data-nav class="adm-kpi-card">
                    <div class="adm-kpi-top">
                        <span class="adm-kpi-label">Tổng tin đăng</span>
                        <span class="adm-kpi-icon is-blue">${icon('fileText', 'ico-sm')}</span>
                    </div>
                    <div class="adm-kpi-mid">
                        <span class="adm-kpi-val">${Number(ov.totalPosts || 0)}</span>
                        <span class="adm-kpi-badge">+${Number(ov.newPostsWeek || 0)} tin tuần này</span>
                    </div>
                    <p class="adm-kpi-sub">${Number(ov.openPosts || 0)} đang mở · ${Number(ov.resolvedPosts || 0)} đã tìm lại</p>
                </a>
                <a href="/admin/reports" data-nav class="adm-kpi-card">
                    <div class="adm-kpi-top">
                        <span class="adm-kpi-label">Báo cáo đang mở</span>
                        <span class="adm-kpi-icon is-amber">${icon('flag', 'ico-sm')}</span>
                    </div>
                    <div class="adm-kpi-mid">
                        <span class="adm-kpi-val is-accent">${Number(ov.openReportsTotal || 0)}</span>
                        <span class="adm-kpi-badge is-warn">${ov.openReportsTotal > 0 ? 'Cần xử lý' : 'Đã sạch'}</span>
                    </div>
                    <p class="adm-kpi-sub">Bấm để mở danh sách báo cáo &amp; tranh chấp</p>
                </a>
                <a href="/admin/insights" data-nav class="adm-kpi-card">
                    <div class="adm-kpi-top">
                        <span class="adm-kpi-label">Bàn giao hoàn tất</span>
                        <span class="adm-kpi-icon is-emerald">${icon('check', 'ico-sm', '2.1')}</span>
                    </div>
                    <div class="adm-kpi-mid">
                        <span class="adm-kpi-val">${Number(ov.completedHandoversTotal || 0)}</span>
                        <span class="adm-kpi-badge is-brand">${Number(ov.matchRate || 0)}% tỷ lệ tìm lại</span>
                    </div>
                    <p class="adm-kpi-sub">100% có xác nhận bàn giao 2 phía</p>
                </a>`;
        }

        const donutSub = root.querySelector('#adm-ov-donut-sub');
        if (donutSub) {
            donutSub.textContent = `Tỷ trọng toàn bộ ${Number(ov.totalPosts || 0)} tin hiện có trên hệ thống`;
        }

        const donutStats = root.querySelector('#adm-ov-donut-stats');
        if (donutStats) {
            donutStats.innerHTML = `
                <div class="adm-stat-mini">
                    <span style="display:inline-flex;align-items:center;gap:6px;color:#475569;font-weight:600"><span class="adm-dot" style="background:#0D5C4D"></span>Đang mở</span>
                    <strong>${Number(ov.openPosts || 0)}</strong>
                </div>
                <div class="adm-stat-mini">
                    <span style="display:inline-flex;align-items:center;gap:6px;color:#475569;font-weight:600"><span class="adm-dot" style="background:#34D399"></span>Đã tìm lại</span>
                    <strong>${Number(ov.resolvedPosts || 0)}</strong>
                </div>`;
        }

        const reportsBox = root.querySelector('#adm-ov-reports');
        if (reportsBox) {
            const recent = Array.isArray(ov.recentReports) ? ov.recentReports : [];
            reportsBox.innerHTML = recent.length
                ? recent
                      .slice(0, 5)
                      .map(
                          (r) => `<div class="adm-list-row">
                              <div style="min-width:0;flex:1">
                                  <div style="display:flex;align-items:center;gap:8px;margin-bottom:3px">
                                      <span class="adm-kind-pill">${esc(reportKindLabel(r.kind))}</span>
                                      ${badge(r.status)}
                                  </div>
                                  <strong style="display:block;font-size:13.5px;color:#0f2924">${esc(r.title)}</strong>
                                  <small style="font-size:12px;color:#64748b">${esc(r.reason)} · ${esc(r.reporter || '')} · ${esc(formatShortDate(r.createdAt))}</small>
                              </div>
                              <a href="/admin/reports" data-nav class="adm-btn adm-btn--sm">Xử lý</a>
                          </div>`
                      )
                      .join('')
                : '<p style="text-align:center;color:#94a3b8;font-size:13px;padding:18px 0">Chưa có báo cáo hay tranh chấp nào.</p>';
        }

        const auditBox = root.querySelector('#adm-ov-audit');
        if (auditBox) {
            const logs = Array.isArray(ov.recentAudit) ? ov.recentAudit : [];
            auditBox.innerHTML = logs.length
                ? logs
                      .slice(0, 5)
                      .map(
                          (a) => `<div class="adm-audit-item">
                              <span class="adm-audit-dot"></span>
                              <div style="min-width:0">
                                  <p style="margin:0;font-size:12.5px;font-weight:700;color:#1e293b">${esc(a.reason || a.action)}</p>
                                  <small style="font-size:11.5px;color:#64748b">${esc(a.actor_email || a.actor_name || 'Hệ thống')} · ${esc(formatDateTime(a.created_at))}</small>
                              </div>
                          </div>`
                      )
                      .join('')
                : '<p style="text-align:center;color:#94a3b8;font-size:13px;padding:18px 0">Chưa có nhật ký quản trị.</p>';
        }

        destroyCharts();
        const daily7d = ov.daily7d || { labels: [], lost: [], found: [], handovers: [] };
        const mainCanvas = root.querySelector('#adm-ov-chart-main');
        if (mainCanvas) {
            charts.main = new Chart(mainCanvas, {
                type: 'bar',
                data: {
                    labels: daily7d.labels,
                    datasets: [
                        {
                            label: 'Tin mất đồ',
                            data: daily7d.lost,
                            backgroundColor: '#0D5C4D',
                            borderRadius: 6,
                            barPercentage: 0.65,
                        },
                        {
                            label: 'Tin nhặt được',
                            data: daily7d.found,
                            backgroundColor: '#6EE7B7',
                            borderRadius: 6,
                            barPercentage: 0.65,
                        },
                        {
                            label: 'Bàn giao hoàn tất',
                            data: daily7d.handovers,
                            backgroundColor: '#F97316',
                            borderRadius: 6,
                            barPercentage: 0.65,
                        },
                    ],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: { usePointStyle: true, boxWidth: 8, font: { size: 11, weight: '600' } },
                        },
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: { precision: 0 },
                            grid: { color: '#F1F5F9' },
                            border: { display: false },
                        },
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
                    datasets: [
                        {
                            data: [
                                Number(ov.openPosts || 0),
                                Number(ov.reservedPosts || 0),
                                Number(ov.resolvedPosts || 0),
                            ],
                            backgroundColor: ['#0D5C4D', '#F97316', '#34D399'],
                            borderWidth: 0,
                            hoverOffset: 6,
                        },
                    ],
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '68%',
                    plugins: { legend: { display: false } },
                },
            });
        }
    }

    root.addEventListener('click', (ev) => {
        if (ev.target.closest('#adm-ov-add-user')) {
            userForm?.reset();
            root.querySelector('#adm-ufm-pw-wrap').hidden = false;
            root.querySelector('#adm-ufm-pw').required = true;
            userDlg?.showModal();
            return;
        }
        if (ev.target.closest('#adm-ufm-close') || ev.target.closest('#adm-ufm-cancel')) {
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

    try {
        await loadOverview();
    } catch (err) {
        if (!disposed) toast(err.message);
    }

    return () => {
        disposed = true;
        destroyCharts();
    };
}

async function mountUsers(root, ctx) {
    const { toast } = ctx;
    let disposed = false;
    let currentPage = 1;
    let currentRows = [];
    let pendingDeleteUser = null;
    let searchTimer = null;

    root.innerHTML = `<div class="adm-page">
        <div class="adm-head">
            <div>
                <h1>Quản lý tài khoản</h1>
                <p>Thêm mới, phân quyền quản trị, xem trang cá nhân, khóa hoặc xóa tài khoản vi phạm.</p>
            </div>
            <div class="adm-head-actions">
                <button type="button" id="adm-add-user-btn" class="adm-btn adm-btn--primary">${icon('plus', 'ico-sm', '2.2')}<span>Thêm tài khoản mới</span></button>
            </div>
        </div>

        <div class="explore-layout">
            <aside class="explore-sidebar">
                <div class="explore-sidebar-head">
                    <h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>Bộ lọc tài khoản</span></h2>
                    <button type="button" class="explore-reset-btn" id="adm-users-reset">Xóa lọc</button>
                </div>

                <div class="explore-filter-group explore-filter-group--first">
                    <span class="explore-filter-label">Từ khóa</span>
                    <div class="explore-search-input-wrap">
                        ${icon('search', 'ico-sm')}
                        <input id="adm-u-q" type="text" placeholder="Tên, email hoặc @username...">
                    </div>
                </div>

                <div class="explore-filter-group">
                    <span class="explore-filter-label">Vai trò</span>
                    <select id="adm-u-role" aria-label="Lọc theo vai trò">
                        <option value="">Tất cả vai trò</option>
                        <option value="ADMIN">Quản trị viên</option>
                        <option value="USER">Thành viên</option>
                    </select>
                </div>

                <div class="explore-filter-group">
                    <span class="explore-filter-label">Trạng thái</span>
                    <select id="adm-u-status" aria-label="Lọc theo trạng thái">
                        <option value="">Tất cả trạng thái</option>
                        <option value="ACTIVE">Đang hoạt động</option>
                        <option value="LOCKED">Đã khóa</option>
                    </select>
                </div>
            </aside>

            <section style="min-width:0;display:grid;gap:14px;align-content:start">
                <div class="adm-table-card">
                    <div class="adm-table-meta">
                        <span id="adm-u-count">Đang tải danh sách tài khoản…</span>
                    </div>
                    <div class="adm-table-wrap">
                        <table class="adm-table">
                            <thead>
                                <tr>
                                    <th>Người dùng</th>
                                    <th>Vai trò</th>
                                    <th>Trạng thái</th>
                                    <th>Ngày tham gia</th>
                                    <th style="text-align:right">Thao tác</th>
                                </tr>
                            </thead>
                            <tbody id="adm-u-tbody"></tbody>
                        </table>
                    </div>
                </div>
                <div id="adm-u-pager"></div>
            </section>
        </div>
    </div>${userModalMarkup()}${deleteModalMarkup()}`;

    const qInput = root.querySelector('#adm-u-q');
    const roleSelect = root.querySelector('#adm-u-role');
    const statusSelect = root.querySelector('#adm-u-status');
    const countEl = root.querySelector('#adm-u-count');
    const tbody = root.querySelector('#adm-u-tbody');
    const pagerEl = root.querySelector('#adm-u-pager');
    const userDlg = root.querySelector('#adm-user-dialog');
    const userForm = root.querySelector('#adm-user-form');
    const delDlg = root.querySelector('#adm-delete-dialog');

    async function fetchUsers(page = 1) {
        currentPage = page;
        const p = new URLSearchParams();
        p.set('limit', '20');
        p.set('page', String(page));
        if (qInput?.value.trim()) p.set('q', qInput.value.trim());
        if (roleSelect?.value) p.set('role', roleSelect.value);
        if (statusSelect?.value) p.set('status', statusSelect.value);

        const res = await api('/admin/users?' + p.toString());
        if (disposed) return;
        currentRows = res.data || [];
        const meta = res.meta || { page: 1, totalPages: 1, total: currentRows.length };

        if (countEl) {
            countEl.textContent = `Hiển thị ${currentRows.length} / ${meta.total} tài khoản`;
        }
        if (tbody) {
            if (!currentRows.length) {
                tbody.innerHTML =
                    '<tr><td colspan="5" style="text-align:center;color:#64748b;padding:34px">Không tìm thấy tài khoản nào phù hợp.</td></tr>';
            } else {
                tbody.innerHTML = currentRows
                    .map((u) => {
                        const isLocked = u.status === 'LOCKED';
                        const isSelf = currentUser?.id === u.id;
                        const isAdmin = u.role === 'ADMIN';
                        const handleText = u.username ? `@${u.username}` : '';
                        const avatarHtml = u.avatar_key
                            ? `<img src="${esc(u.avatar_key)}" alt="">`
                            : esc(initials(u.display_name || 'FB'));
                        return `<tr>
                            <td>
                                <div class="adm-user-cell">
                                    <div class="adm-user-badge-avatar${isLocked ? ' is-locked' : ''}">${avatarHtml}</div>
                                    <div style="min-width:0">
                                        <strong style="display:block;color:#0f2924">${esc(u.display_name)}</strong>
                                        <small style="font-size:12px;color:#64748b">${handleText ? `${esc(handleText)} · ` : ''}${esc(u.email || '')}</small>
                                    </div>
                                </div>
                            </td>
                            <td>
                                <span class="adm-role-pill ${isAdmin ? 'is-admin' : 'is-user'}">${isAdmin ? 'Quản trị viên' : 'Thành viên'}</span>
                            </td>
                            <td>
                                <span class="adm-status-chip ${isLocked ? 'is-locked' : 'is-active'}">
                                    <span class="adm-dot" style="width:6px;height:6px;background:${isLocked ? '#ef4444' : '#10b981'}"></span>
                                    <span>${isLocked ? 'Đã khóa' : 'Hoạt động'}</span>
                                </span>
                            </td>
                            <td style="font-size:12px;color:#64748b">${esc(formatShortDate(u.created_at))}</td>
                            <td style="text-align:right">
                                <div class="adm-row-actions">
                                    <a href="/users/${esc(u.id)}" data-nav class="adm-btn adm-btn--sm" title="Xem trang cá nhân">Xem TCN</a>
                                    <button type="button" class="adm-btn adm-btn--sm" data-u-edit="${esc(u.id)}">Phân quyền</button>
                                    <button type="button" class="adm-btn adm-btn--sm ${isLocked ? 'adm-btn--ok' : 'adm-btn--warn'}" data-u-lock="${esc(u.id)}" ${isAdmin ? 'disabled' : ''}>${isLocked ? 'Mở khóa' : 'Khóa'}</button>
                                    <button type="button" class="adm-btn adm-btn--sm adm-btn--danger" data-u-del="${esc(u.id)}" ${isSelf || isAdmin ? 'disabled' : ''} title="Xóa tài khoản" aria-label="Xóa tài khoản">${icon('trash', 'ico-xs', '1.8')}</button>
                                </div>
                            </td>
                        </tr>`;
                    })
                    .join('');
            }
        }
        if (pagerEl) {
            pagerEl.innerHTML = numberedPager({
                page: meta.page || 1,
                totalPages: meta.totalPages || 1,
                attr: 'data-u-page',
            });
        }
    }

    root.addEventListener('input', (ev) => {
        if (ev.target === qInput) {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => fetchUsers(1).catch((e) => toast(e.message)), 240);
        }
    });

    root.addEventListener('change', (ev) => {
        if (ev.target === roleSelect || ev.target === statusSelect) {
            fetchUsers(1).catch((e) => toast(e.message));
        }
    });

    root.addEventListener('click', async (ev) => {
        if (ev.target.closest('#adm-users-reset')) {
            if (qInput) qInput.value = '';
            if (roleSelect) roleSelect.value = '';
            if (statusSelect) statusSelect.value = '';
            fetchUsers(1).catch((e) => toast(e.message));
            return;
        }
        if (ev.target.closest('#adm-add-user-btn')) {
            root.querySelector('#adm-ufm-title').textContent = 'Thêm tài khoản mới';
            userForm?.reset();
            root.querySelector('#adm-ufm-id').value = '';
            root.querySelector('#adm-ufm-pw-wrap').hidden = false;
            root.querySelector('#adm-ufm-pw').required = true;
            userDlg?.showModal();
            return;
        }
        const editBtn = ev.target.closest('[data-u-edit]');
        if (editBtn) {
            const target = currentRows.find((x) => x.id === editBtn.dataset.uEdit);
            if (!target) return;
            root.querySelector('#adm-ufm-title').textContent = `Phân quyền & Sửa: ${target.display_name}`;
            root.querySelector('#adm-ufm-id').value = target.id;
            root.querySelector('#adm-ufm-name').value = target.display_name || '';
            root.querySelector('#adm-ufm-handle').value = target.username || '';
            root.querySelector('#adm-ufm-email').value = target.email || '';
            root.querySelector('#adm-ufm-role').value = target.role || 'USER';
            root.querySelector('#adm-ufm-pw-wrap').hidden = true;
            root.querySelector('#adm-ufm-pw').required = false;
            userDlg?.showModal();
            return;
        }
        const lockBtn = ev.target.closest('[data-u-lock]');
        if (lockBtn && !lockBtn.disabled) {
            const target = currentRows.find((x) => x.id === lockBtn.dataset.uLock);
            if (!target) return;
            const nextStatus = target.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE';
            const r = await ask(
                nextStatus === 'LOCKED' ? 'Khóa tài khoản' : 'Mở khóa tài khoản',
                `Nhập lý do ${nextStatus === 'LOCKED' ? 'khóa' : 'mở khóa'} tài khoản ${target.display_name}.`
            );
            if (!r) return;
            try {
                await api(`/admin/users/${target.id}/status`, 'PATCH', {
                    ...r,
                    status: nextStatus,
                });
                toast(nextStatus === 'LOCKED' ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.');
                await fetchUsers(currentPage);
            } catch (err) {
                toast(err.message);
            }
            return;
        }
        const delBtn = ev.target.closest('[data-u-del]');
        if (delBtn && !delBtn.disabled) {
            const target = currentRows.find((x) => x.id === delBtn.dataset.uDel);
            if (!target) return;
            pendingDeleteUser = target;
            root.querySelector('#adm-del-desc').textContent =
                `Bạn có chắc muốn xóa tài khoản "${target.display_name}" (${target.email}) khỏi hệ thống?`;
            delDlg?.showModal();
            return;
        }
        if (ev.target.closest('#adm-del-confirm') && pendingDeleteUser) {
            const btnConfirm = ev.target.closest('#adm-del-confirm');
            btnConfirm.disabled = true;
            try {
                await api(`/admin/users/${pendingDeleteUser.id}`, 'DELETE');
                delDlg?.close();
                pendingDeleteUser = null;
                toast('Đã xóa tài khoản.');
                await fetchUsers(currentPage);
            } catch (err) {
                toast(err.message);
            } finally {
                btnConfirm.disabled = false;
            }
            return;
        }
        if (ev.target.closest('#adm-ufm-close') || ev.target.closest('#adm-ufm-cancel')) {
            userDlg?.close();
            return;
        }
        if (ev.target.closest('#adm-del-close') || ev.target.closest('#adm-del-cancel')) {
            pendingDeleteUser = null;
            delDlg?.close();
            return;
        }
        const pageBtn = ev.target.closest('[data-u-page]');
        if (pageBtn && !pageBtn.disabled) {
            const nextPage = Number(pageBtn.dataset.uPage);
            if (nextPage && nextPage !== currentPage) {
                fetchUsers(nextPage).catch((e) => toast(e.message));
            }
        }
    });

    userForm?.addEventListener('submit', async (ev) => {
        ev.preventDefault();
        const fd = new FormData(userForm);
        const uid = String(fd.get('id') || '').trim();
        const submitBtn = userForm.querySelector('button[type=submit]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            const payload = {
                displayName: String(fd.get('displayName') || '').trim(),
                username: String(fd.get('username') || '').trim(),
                role: String(fd.get('role') || 'USER'),
                email: String(fd.get('email') || '').trim(),
            };
            if (uid) {
                await api(`/admin/users/${uid}`, 'PATCH', payload);
                toast('Đã cập nhật thông tin & phân quyền tài khoản.');
            } else {
                payload.password = String(fd.get('password') || '');
                await post('/admin/users', payload);
                toast('Đã tạo tài khoản mới.');
            }
            userDlg?.close();
            await fetchUsers(currentPage);
        } catch (err) {
            toast(err.message);
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    try {
        await fetchUsers(1);
    } catch (err) {
        if (!disposed) toast(err.message);
    }

    return () => {
        disposed = true;
        clearTimeout(searchTimer);
    };
}

async function mountReports(root, ctx, defaultKind = '') {
    const { toast } = ctx;
    let disposed = false;
    let currentPage = 1;
    let currentRows = [];
    let searchTimer = null;

    root.innerHTML = `<div class="adm-page">
        <div class="adm-head">
            <div>
                <h1>Báo cáo vi phạm &amp; Tranh chấp</h1>
                <p>Xem xét báo cáo tài khoản, bài đăng, tin nhắn và xử lý tranh chấp hoặc khóa tài khoản vi phạm.</p>
            </div>
        </div>

        <div class="explore-layout">
            <aside class="explore-sidebar">
                <div class="explore-sidebar-head">
                    <h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>Bộ lọc xử lý</span></h2>
                    <button type="button" class="explore-reset-btn" id="adm-rep-reset">Xóa lọc</button>
                </div>

                <div class="explore-filter-group explore-filter-group--first">
                    <span class="explore-filter-label">Từ khóa</span>
                    <div class="explore-search-input-wrap">
                        ${icon('search', 'ico-sm')}
                        <input id="adm-r-q" type="text" placeholder="Tên người dùng, lý do, tiêu đề...">
                    </div>
                </div>

                <div class="explore-filter-group">
                    <span class="explore-filter-label">Phân loại</span>
                    <select id="adm-r-kind" aria-label="Phân loại báo cáo">
                        <option value="">Tất cả loại</option>
                        <option value="USER_REPORT"${defaultKind === 'USER_REPORT' ? ' selected' : ''}>Báo cáo người dùng</option>
                        <option value="POST_REPORT"${defaultKind === 'POST_REPORT' ? ' selected' : ''}>Báo cáo bài đăng</option>
                        <option value="CHAT_REPORT"${defaultKind === 'CHAT_REPORT' ? ' selected' : ''}>Báo cáo tin nhắn</option>
                        <option value="DISPUTE"${defaultKind === 'DISPUTE' ? ' selected' : ''}>Tranh chấp bàn giao</option>
                    </select>
                </div>

                <div class="explore-filter-group">
                    <span class="explore-filter-label">Trạng thái</span>
                    <select id="adm-r-status" aria-label="Trạng thái xử lý">
                        <option value="">Tất cả trạng thái</option>
                        <option value="OPEN">Đang mở (Chờ xử lý)</option>
                        <option value="CLOSED">Đã xử lý</option>
                    </select>
                </div>
            </aside>

            <section style="min-width:0;display:grid;gap:14px;align-content:start">
                <div id="adm-r-summary" style="font-size:13px;font-weight:700;color:#475569">Đang tải danh sách…</div>
                <div id="adm-r-list" class="adm-case-list"></div>
                <div id="adm-r-pager"></div>
            </section>
        </div>
    </div>`;

    const qInput = root.querySelector('#adm-r-q');
    const kindSelect = root.querySelector('#adm-r-kind');
    const statusSelect = root.querySelector('#adm-r-status');
    const summaryEl = root.querySelector('#adm-r-summary');
    const listEl = root.querySelector('#adm-r-list');
    const pagerEl = root.querySelector('#adm-r-pager');

    async function fetchReports(page = 1) {
        currentPage = page;
        const p = new URLSearchParams();
        p.set('limit', '20');
        p.set('page', String(page));
        if (qInput?.value.trim()) p.set('q', qInput.value.trim());
        if (kindSelect?.value) p.set('kind', kindSelect.value);
        if (statusSelect?.value) p.set('status', statusSelect.value);

        const res = await api('/admin/all-reports?' + p.toString());
        if (disposed) return;
        currentRows = res.data || [];
        const meta = res.meta || { page: 1, totalPages: 1, total: currentRows.length, openCount: 0 };

        if (summaryEl) {
            summaryEl.textContent = `Hiển thị ${currentRows.length} / ${meta.total} vụ việc (${meta.openCount || 0} đang mở)`;
        }
        if (listEl) {
            if (!currentRows.length) {
                listEl.innerHTML =
                    '<div class="adm-empty">Không có báo cáo hay tranh chấp nào khớp bộ lọc.</div>';
            } else {
                listEl.innerHTML = currentRows
                    .map((r) => {
                        const isLocked = r.targetUserStatus === 'LOCKED';
                        const canLockUser =
                            r.targetUserId && r.targetUserRole !== 'ADMIN' && r.targetUserId !== currentUser?.id;
                        let resolveButtons = '';
                        if (r.status === 'OPEN') {
                            if (r.kind === 'USER_REPORT') {
                                resolveButtons = `
                                    <button type="button" class="adm-btn adm-btn--sm adm-btn--primary" data-r-resolve="${esc(r.id)}" data-r-kind="USER_REPORT" data-r-act="VERIFY">Xác nhận vi phạm</button>
                                    <button type="button" class="adm-btn adm-btn--sm" data-r-resolve="${esc(r.id)}" data-r-kind="USER_REPORT" data-r-act="DISMISS">Bác báo cáo</button>`;
                            } else if (r.kind === 'POST_REPORT') {
                                resolveButtons = `
                                    <button type="button" class="adm-btn adm-btn--sm adm-btn--primary" data-r-resolve="${esc(r.id)}" data-r-kind="POST_REPORT" data-r-act="ACTION">Đánh dấu đã xử lý</button>
                                    <button type="button" class="adm-btn adm-btn--sm" data-r-resolve="${esc(r.id)}" data-r-kind="POST_REPORT" data-r-act="DISMISS">Bác báo cáo</button>`;
                            } else if (r.kind === 'CHAT_REPORT') {
                                resolveButtons = `
                                    <button type="button" class="adm-btn adm-btn--sm adm-btn--primary" data-r-resolve="${esc(r.id)}" data-r-kind="CHAT_REPORT" data-r-act="ACTIONED">Ghi nhận vi phạm</button>
                                    <button type="button" class="adm-btn adm-btn--sm" data-r-resolve="${esc(r.id)}" data-r-kind="CHAT_REPORT" data-r-act="DISMISSED">Bác bỏ</button>`;
                            } else if (r.kind === 'DISPUTE') {
                                resolveButtons = `
                                    <button type="button" class="adm-btn adm-btn--sm adm-btn--primary" data-r-resolve="${esc(r.id)}" data-r-kind="DISPUTE" data-r-act="RESUME">Tiếp tục bàn giao</button>
                                    <button type="button" class="adm-btn adm-btn--sm adm-btn--danger" data-r-resolve="${esc(r.id)}" data-r-kind="DISPUTE" data-r-act="CANCEL">Hủy giao dịch</button>`;
                            }
                        }

                        return `<article class="adm-case-card">
                            <div class="adm-case-top">
                                <div style="display:grid;gap:6px;min-width:0;flex:1">
                                    <div class="adm-case-badges">
                                        ${badge(r.status)}
                                        <span class="adm-kind-pill">${esc(r.category || reportKindLabel(r.kind))}</span>
                                        ${r.targetUserStatus === 'LOCKED' ? '<span class="adm-status-chip is-locked">Tài khoản đã khóa</span>' : ''}
                                    </div>
                                    <strong style="font-size:15px;color:#0f2924">${esc(r.title)}</strong>
                                    <p style="margin:0;font-size:13px;color:#334155;line-height:1.5">${esc(r.reason)}</p>
                                    ${r.messageBody ? `<div style="padding:8px 12px;border-radius:10px;background:#f8faf9;border:1px solid #e5ece9;font-size:12px;color:#475569"><strong>Nội dung tin nhắn:</strong> ${esc(r.messageBody)}</div>` : ''}
                                    ${r.resolution ? `<p style="margin:0;font-size:12px;color:#047857;font-weight:600">Kết luận: ${esc(r.resolution)}</p>` : ''}
                                    <small style="font-size:11.5px;color:#64748b">Người báo cáo: ${esc(r.reporterName || '—')} · ${esc(formatDateTime(r.createdAt))}</small>
                                </div>
                            </div>
                            <div class="adm-case-actions">
                                ${r.targetUserId ? `<a href="/users/${esc(r.targetUserId)}" data-nav class="adm-btn adm-btn--sm">${icon('user', 'ico-xs', '1.8')}<span>Xem trang cá nhân</span></a>` : ''}
                                ${r.postId ? `<a href="/posts/${esc(r.postId)}" data-nav class="adm-btn adm-btn--sm">${icon('externalLink', 'ico-xs', '1.8')}<span>Xem bài đăng</span></a>` : ''}
                                ${canLockUser ? `<button type="button" class="adm-btn adm-btn--sm ${isLocked ? 'adm-btn--ok' : 'adm-btn--warn'}" data-r-lock="${esc(r.targetUserId)}" data-r-next="${isLocked ? 'ACTIVE' : 'LOCKED'}" data-r-name="${esc(r.targetUserName || 'người dùng')}">${isLocked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}</button>` : ''}
                                ${resolveButtons}
                            </div>
                        </article>`;
                    })
                    .join('');
            }
        }
        if (pagerEl) {
            pagerEl.innerHTML = numberedPager({
                page: meta.page || 1,
                totalPages: meta.totalPages || 1,
                attr: 'data-r-page',
            });
        }
    }

    root.addEventListener('input', (ev) => {
        if (ev.target === qInput) {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => fetchReports(1).catch((e) => toast(e.message)), 240);
        }
    });

    root.addEventListener('change', (ev) => {
        if (ev.target === kindSelect || ev.target === statusSelect) {
            fetchReports(1).catch((e) => toast(e.message));
        }
    });

    root.addEventListener('click', async (ev) => {
        if (ev.target.closest('#adm-rep-reset')) {
            if (qInput) qInput.value = '';
            if (kindSelect) kindSelect.value = '';
            if (statusSelect) statusSelect.value = '';
            fetchReports(1).catch((e) => toast(e.message));
            return;
        }
        const lockBtn = ev.target.closest('[data-r-lock]');
        if (lockBtn) {
            const uid = lockBtn.dataset.rLock;
            const nextStatus = lockBtn.dataset.rNext;
            const name = lockBtn.dataset.rName || 'người dùng';
            const r = await ask(
                nextStatus === 'LOCKED' ? 'Khóa tài khoản vi phạm' : 'Mở khóa tài khoản',
                `Nhập lý do ${nextStatus === 'LOCKED' ? 'khóa' : 'mở khóa'} tài khoản ${name}.`
            );
            if (!r) return;
            try {
                await api(`/admin/users/${uid}/status`, 'PATCH', { ...r, status: nextStatus });
                toast(nextStatus === 'LOCKED' ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.');
                await fetchReports(currentPage);
            } catch (err) {
                toast(err.message);
            }
            return;
        }
        const resBtn = ev.target.closest('[data-r-resolve]');
        if (resBtn) {
            const rid = resBtn.dataset.rResolve;
            const kind = resBtn.dataset.rKind;
            const action = resBtn.dataset.rAct;
            const r = await ask('Xác nhận xử lý vụ việc', 'Ghi rõ kết luận xử lý (tối thiểu 10 ký tự).');
            if (!r) return;
            try {
                if (kind === 'USER_REPORT') {
                    await post(`/admin/user-reports/${rid}/resolve`, { ...r, action });
                } else if (kind === 'POST_REPORT') {
                    await post(`/admin/reports/${rid}/resolve`, { ...r, action });
                } else if (kind === 'CHAT_REPORT') {
                    await post(`/admin/chat-reports/${rid}/resolve`, {
                        status: action,
                        reason: r.reason,
                    });
                } else if (kind === 'DISPUTE') {
                    await post(`/admin/disputes/${rid}/resolve`, { ...r, action });
                }
                toast('Đã xử lý vụ việc.');
                header(null, { forceBell: true });
                await fetchReports(currentPage);
            } catch (err) {
                toast(err.message);
            }
            return;
        }
        const pageBtn = ev.target.closest('[data-r-page]');
        if (pageBtn && !pageBtn.disabled) {
            const nextPage = Number(pageBtn.dataset.rPage);
            if (nextPage && nextPage !== currentPage) {
                fetchReports(nextPage).catch((e) => toast(e.message));
            }
        }
    });

    try {
        await fetchReports(1);
    } catch (err) {
        if (!disposed) toast(err.message);
    }

    return () => {
        disposed = true;
        clearTimeout(searchTimer);
    };
}

async function mountAudit(root, ctx) {
    const { toast } = ctx;
    let disposed = false;
    let currentPage = 1;
    let searchTimer = null;

    root.innerHTML = `<div class="adm-page">
        <div class="adm-head">
            <div>
                <h1>Nhật ký hệ thống</h1>
                <p>Lưu vết toàn bộ thao tác phân quyền, khóa/xóa tài khoản và xử lý báo cáo của quản trị viên.</p>
            </div>
        </div>

        <div class="explore-layout">
            <aside class="explore-sidebar">
                <div class="explore-sidebar-head">
                    <h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>Bộ lọc nhật ký</span></h2>
                    <button type="button" class="explore-reset-btn" id="adm-audit-reset">Xóa lọc</button>
                </div>

                <div class="explore-filter-group explore-filter-group--first">
                    <span class="explore-filter-label">Từ khóa</span>
                    <div class="explore-search-input-wrap">
                        ${icon('search', 'ico-sm')}
                        <input id="adm-a-q" type="text" placeholder="Hành động, lý do, người thực hiện...">
                    </div>
                </div>

                <div class="explore-filter-group">
                    <span class="explore-filter-label">Nhóm đối tượng</span>
                    <select id="adm-a-type" aria-label="Nhóm đối tượng">
                        <option value="">Tất cả nhóm</option>
                        <option value="USER">Tài khoản &amp; Phân quyền</option>
                        <option value="USER_REPORT">Báo cáo người dùng</option>
                        <option value="reports">Báo cáo bài đăng</option>
                        <option value="disputes">Tranh chấp bàn giao</option>
                        <option value="POST">Bài đăng</option>
                    </select>
                </div>

                <div class="explore-filter-group">
                    <span class="explore-filter-label">Khoảng thời gian</span>
                    <div class="explore-date-stack">
                        <label>Từ ngày<input id="adm-a-from" type="date"></label>
                        <label>Đến ngày<input id="adm-a-to" type="date"></label>
                    </div>
                </div>
            </aside>

            <section style="min-width:0;display:grid;gap:14px;align-content:start">
                <div class="adm-table-card">
                    <div class="adm-table-meta">
                        <span id="adm-a-count">Đang tải nhật ký…</span>
                    </div>
                    <div id="adm-a-list"></div>
                </div>
                <div id="adm-a-pager"></div>
            </section>
        </div>
    </div>`;

    const qInput = root.querySelector('#adm-a-q');
    const typeSelect = root.querySelector('#adm-a-type');
    const fromInput = root.querySelector('#adm-a-from');
    const toInput = root.querySelector('#adm-a-to');
    const countEl = root.querySelector('#adm-a-count');
    const listEl = root.querySelector('#adm-a-list');
    const pagerEl = root.querySelector('#adm-a-pager');

    async function fetchAudit(page = 1) {
        currentPage = page;
        const p = new URLSearchParams();
        p.set('limit', '24');
        p.set('page', String(page));
        if (qInput?.value.trim()) p.set('q', qInput.value.trim());
        if (typeSelect?.value) p.set('targetType', typeSelect.value);
        if (fromInput?.value) p.set('from', fromInput.value);
        if (toInput?.value) p.set('to', toInput.value);

        const res = await api('/admin/audit?' + p.toString());
        if (disposed) return;
        const rows = res.data || [];
        const meta = res.meta || { page: 1, totalPages: 1, total: rows.length };

        if (countEl) countEl.textContent = `Hiển thị ${rows.length} / ${meta.total} bản ghi nhật ký`;
        if (listEl) {
            listEl.innerHTML = rows.length
                ? rows
                      .map(
                          (a) => `<div class="adm-audit-full-row">
                              <div style="display:grid;gap:4px;min-width:0;flex:1">
                                  <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px">
                                      <span class="adm-kind-pill">${esc(auditTagLabel(a.target_type, a.action))}</span>
                                      <strong style="font-size:13.5px;color:#0f2924">${esc(a.reason || a.action)}</strong>
                                  </div>
                                  <small style="font-size:12px;color:#64748b">Thực hiện bởi: ${esc(a.actor_email || a.actor_name || 'Hệ thống')} · Thao tác: ${esc(a.action)}</small>
                              </div>
                              <span style="font-size:12px;font-weight:600;color:#64748b;white-space:nowrap">${esc(formatDateTime(a.created_at))}</span>
                          </div>`
                      )
                      .join('')
                : '<div style="padding:36px 20px;text-align:center;font-size:13px;color:#64748b">Không có bản ghi nhật ký nào phù hợp.</div>';
        }
        if (pagerEl) {
            pagerEl.innerHTML = numberedPager({
                page: meta.page || 1,
                totalPages: meta.totalPages || 1,
                attr: 'data-a-page',
            });
        }
    }

    root.addEventListener('input', (ev) => {
        if (ev.target === qInput) {
            clearTimeout(searchTimer);
            searchTimer = setTimeout(() => fetchAudit(1).catch((e) => toast(e.message)), 240);
        }
    });

    root.addEventListener('change', (ev) => {
        if (ev.target === typeSelect || ev.target === fromInput || ev.target === toInput) {
            fetchAudit(1).catch((e) => toast(e.message));
        }
    });

    root.addEventListener('click', (ev) => {
        if (ev.target.closest('#adm-audit-reset')) {
            if (qInput) qInput.value = '';
            if (typeSelect) typeSelect.value = '';
            if (fromInput) fromInput.value = '';
            if (toInput) toInput.value = '';
            fetchAudit(1).catch((e) => toast(e.message));
            return;
        }
        const pageBtn = ev.target.closest('[data-a-page]');
        if (pageBtn && !pageBtn.disabled) {
            const nextPage = Number(pageBtn.dataset.aPage);
            if (nextPage && nextPage !== currentPage) {
                fetchAudit(nextPage).catch((e) => toast(e.message));
            }
        }
    });

    try {
        await fetchAudit(1);
    } catch (err) {
        if (!disposed) toast(err.message);
    }

    return () => {
        disposed = true;
        clearTimeout(searchTimer);
    };
}

export async function mountAdminView(root, ctx, path) {
    if (path === '/admin') return mountOverview(root, ctx);
    if (path === '/admin/users') return mountUsers(root, ctx);
    if (path === '/admin/reports') return mountReports(root, ctx, '');
    if (path === '/admin/disputes') return mountReports(root, ctx, 'DISPUTE');
    if (path === '/admin/audit') return mountAudit(root, ctx);
    return () => {};
}

export async function adminHome() {
    return '';
}

export async function adminList() {
    return '';
}

export async function caseDetail(k, rid) {
    const x = await get(`/admin/${k}/${rid}`);
    return (
        head(k === 'reports' ? 'Chi tiết báo cáo' : 'Chi tiết tranh chấp') +
        adminNav() +
        `<div class="panel">${badge(x.status)}<h2>Lý do</h2><p class="description">${esc(x.reason)}</p>${k === 'disputes' ? `<h3>${esc(x.claim.foundTitle)}</h3><p class="description">${esc(x.claim.evidence)}</p><h3>Trao đổi liên quan</h3>${x.messages.map((m) => `<div class="listrow">${esc(m.body)} <small>${date(m.created_at)}</small></div>`).join('')}` : x.target?.title ? link('/posts/' + x.target.id, x.target.title) : `<p class="description">${esc(x.target?.body)}</p>`}${x.resolution ? `<p>Kết quả: ${esc(x.resolution)}</p>` : ''}${
            x.status === 'OPEN'
                ? `<div class="actions">${(k === 'disputes'
                      ? [
                            ['RESUME', 'Tiếp tục bàn giao'],
                            ['CANCEL', 'Hủy giao dịch'],
                        ]
                      : [
                            ['DISMISS', 'Bác báo cáo'],
                            ['ACTION', 'Đánh dấu đã xử lý'],
                        ]
                  )
                      .map(([a, t]) =>
                          btn(t, 'resolve-case', 'secondary', { kind: k, id: rid, action: a })
                      )
                      .join('')}</div>`
                : ''
        }</div>`
    );
}
