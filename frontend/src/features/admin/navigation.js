import { link } from '../../components/ui.js';

export function adminNav() {
    return `<div class="panel actions" style="margin-top:0">${[
        ['/admin', 'Tổng quan'],
        ['/admin/posts?status=PENDING', 'Kiểm duyệt'],
        ['/admin/reports', 'Báo cáo'],
        ['/admin/disputes', 'Tranh chấp'],
        ['/admin/users', 'Tài khoản'],
        ['/admin/audit', 'Nhật ký'],
    ]
        .map(([p, t]) => link(p, t, 'secondary'))
        .join('')}</div>`;
}
