import { link } from '../../components/ui.js';
import { t } from '../../utils/preferences.js';

export function adminNav() {
    return `<div class="panel actions adm-nav-bar">${[
        ['/admin', t('admin.navOverview')],
        ['/admin/insights', t('admin.navInsights')],
        ['/admin/users', t('admin.navUsers')],
        ['/admin/reports', t('admin.navReports')],
        ['/admin/audit', t('admin.navAudit')],
    ]
        .map(([p, label]) => link(p, label, 'secondary'))
        .join('')}</div>`;
}
