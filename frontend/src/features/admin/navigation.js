import { link } from '../../components/ui.js';

export function adminNav() {
    return `<div class="panel actions adm-nav-bar">${[
        ['/admin', 'Tổng quan'],
        ['/admin/insights', 'Phân tích'],
        ['/admin/users', 'Tài khoản'],
        ['/admin/reports', 'Báo cáo & Tranh chấp'],
        ['/admin/audit', 'Nhật ký'],
    ]
        .map(([p, t]) => link(p, t, 'secondary'))
        .join('')}</div>`;
}
