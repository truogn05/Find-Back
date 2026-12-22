import {
    createReport,
    listCases,
    getCase,
    resolveCase,
    listUserReports,
    resolveUserReport,
    resolveAccountAppeal,
    listAllReports,
    listUsers,
    createAdminUser,
    updateAdminUser,
    deleteAdminUser,
    setUserStatus,
    getStats,
    listAudit,
} from './admin.controller.mjs';

export function register(route) {
    route('POST', '/reports', 'user', createReport);
    route('GET', '/admin/all-reports', 'admin', listAllReports);
    route('GET', '/admin/user-reports', 'admin', listUserReports);
    route('POST', '/admin/user-reports/:rid/resolve', 'admin', resolveUserReport);
    route('POST', '/admin/appeals/:rid/resolve', 'admin', resolveAccountAppeal);
    for (const table of ['reports', 'disputes']) {
        route('GET', '/admin/' + table, 'admin', (ctx) => listCases(ctx, table));
        route('GET', '/admin/' + table + '/:rid', 'admin', (ctx) => getCase(ctx, table));
        route('POST', '/admin/' + table + '/:rid/resolve', 'admin', (ctx) =>
            resolveCase(ctx, table)
        );
    }
    route('GET', '/admin/users', 'admin', listUsers);
    route('POST', '/admin/users', 'admin', createAdminUser);
    route('PATCH', '/admin/users/:uid', 'admin', updateAdminUser);
    route('DELETE', '/admin/users/:uid', 'admin', deleteAdminUser);
    route('PATCH', '/admin/users/:uid/status', 'admin', setUserStatus);
    route('GET', '/admin/stats', 'admin', getStats);
    route('GET', '/admin/audit', 'admin', listAudit);
}
