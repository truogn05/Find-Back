import {
    createReportRecord,
    listCasesPage,
    getCaseDetail,
    resolveCaseRecord,
} from './admin-cases.service.mjs';
import {
    listUsersService,
    createAdminUserService,
    updateAdminUserService,
    deleteAdminUserService,
    setUserStatusService,
} from './admin-users.service.mjs';
import {
    listAuditService,
    listAllReportsService,
    listUserReportsService,
    resolveUserReportService,
} from './admin-reports.service.mjs';
import { resolveAccountAppealService } from './admin-appeals.service.mjs';

export const createReport = (ctx) => createReportRecord(ctx);
export const listCases = (ctx, table) => listCasesPage(ctx, table);
export const getCase = (ctx, table) => getCaseDetail(ctx, table);
export const resolveCase = (ctx, table) => resolveCaseRecord(ctx, table);

export const listUsers = (ctx) => listUsersService(ctx);
export const createAdminUser = (ctx) => createAdminUserService(ctx);
export const updateAdminUser = (ctx) => updateAdminUserService(ctx);
export const deleteAdminUser = (ctx) => deleteAdminUserService(ctx);
export const setUserStatus = (ctx) => setUserStatusService(ctx);

export const getStats = async ({ d }) => ({
    posts: await d.all('SELECT status,COUNT(*) AS count FROM posts GROUP BY status'),
    claims: await d.all('SELECT status,COUNT(*) AS count FROM claims GROUP BY status'),
    daily: await d.all(
        'SELECT substr(created_at,1,10) AS day,COUNT(*) AS count FROM posts GROUP BY substr(created_at,1,10) ORDER BY day DESC LIMIT 30'
    ),
    users: Number((await d.get('SELECT COUNT(*) AS count FROM users')).count),
});

export const listAudit = (ctx) => listAuditService(ctx);
export const listAllReports = (ctx) => listAllReportsService(ctx);
export const listUserReports = (ctx) => listUserReportsService(ctx);
export const resolveUserReport = (ctx) => resolveUserReportService(ctx);
export const resolveAccountAppeal = (ctx) => resolveAccountAppealService(ctx);
