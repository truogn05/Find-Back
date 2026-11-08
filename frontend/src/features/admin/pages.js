import { get, api } from '../../services/api.js';
import { head, badge, esc, date, btn, empty, pager, link } from '../../components/ui.js';
import { adminNav } from './navigation.js';

export async function adminHome() {
    const s = await get('/admin/stats'),
        sum = (x) => x.reduce((a, b) => a + Number(b.count), 0),
        count = (x, k) => Number(x.find((y) => y.status === k)?.count || 0);
    return (
        head('Quản trị hệ thống', 'Kiểm duyệt, quản lý tài khoản và theo dõi bàn giao.') +
        adminNav() +
        `<div class="metrics">${[
            ['Tài khoản', s.users],
            ['Tin đăng', sum(s.posts)],
            ['Chờ duyệt', count(s.posts, 'PENDING')],
            ['Hoàn tất', count(s.claims, 'COMPLETED')],
        ]
            .map(([t, v]) => `<div class="metric"><small>${t}</small><b>${v}</b></div>`)
            .join('')}</div><div class="detail" style="margin-top:18px">${[
            ['Trạng thái tin', s.posts],
            ['Trạng thái yêu cầu', s.claims],
        ]
            .map(
                ([t, x]) =>
                    `<div class="panel"><h2>${t}</h2>${x.map((y) => `<div class="row">${badge(y.status)}<b>${y.count}</b></div>`).join('') || '<p>Chưa có dữ liệu.</p>'}</div>`
            )
            .join(
                ''
            )}</div><div class="panel"><h2>Tin theo ngày</h2>${s.daily.map((x) => `<div class="row"><span>${esc(x.day)}</span><b>${x.count}</b></div><div class="bar" style="margin-bottom:12px"><span style="width:${(100 * Number(x.count)) / Math.max(1, ...s.daily.map((y) => Number(y.count)))}%"></span></div>`).join('')}</div>`
    );
}
export async function adminList(k) {
    const r = await api('/admin/' + k + '?' + location.search.slice(1));
    const title = {
        users: 'Tài khoản',
        reports: 'Báo cáo vi phạm',
        disputes: 'Tranh chấp',
        audit: 'Nhật ký quản trị',
    }[k];
    return (
        head(title) +
        adminNav() +
        `<div class="list">${r.data.map((x) => (k === 'users' ? `<div class="listrow"><div><h3>${esc(x.display_name)}</h3><p>${esc(x.email)}</p>${badge(x.status)}</div>${x.role !== 'ADMIN' ? btn(x.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa', 'user-status', 'secondary', { id: x.id, status: x.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE' }) : 'Quản trị viên'}</div>` : k === 'audit' ? `<div class="listrow"><div><h3>${esc(x.action)}</h3><p>${esc(x.target_type)} · ${esc(x.target_id)}</p><p>${esc(x.reason)}</p></div><small>${date(x.created_at)}</small></div>` : `<a class="listrow" data-nav href="/admin/${k}/${x.id}"><div><h3>${esc(x.reason)}</h3><p>${date(x.created_at)}</p></div>${badge(x.status)}</a>`)).join('') || empty('Chưa có dữ liệu.')}</div>${pager(r.meta)}`
    );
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
