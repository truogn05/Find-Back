import { mountOverview } from './views/overview.js';
import { mountUsers } from './views/users.js';
import { mountReports } from './views/reports.js';
import { mountAudit } from './views/audit.js';

export { caseDetail } from './views/cases.js';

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
