export { locationFields, mountPicker, readLocation } from './map/map.js';
export const publicV2 = (p) =>
    ['/map', '/centers', '/forgot-password', '/reset-password', '/verify-email'].includes(p);
export function isV2(p) {
    return (
        publicV2(p) ||
        [
            '/settings',
            '/account',
            '/watches',
            '/messenger',
            '/admin',
            '/admin/insights',
            '/admin/users',
            '/admin/reports',
            '/admin/disputes',
            '/admin/audit',
        ].includes(p) ||
        /^\/(messenger|handover)\/[^/]+$/.test(p)
    );
}
export async function mountV2(root, ctx, p) {
    if (p === '/map') return (await import('./map/map.js')).mapPage(root, ctx);
    if (p === '/settings') return (await import('./settings/page.js')).mountSettingsWorkspace(root, ctx);
    if (p === '/account') return (await import('./auth/account.js')).account(root, ctx);
    if (p === '/watches') return (await import('./watches/page.js')).watches(root, ctx);
    if (p === '/centers') return (await import('./centers/page.js')).centers(root, ctx);
    if (p === '/admin/insights') return (await import('./admin/insights.js')).insights(root, ctx);
    if (
        ['/admin', '/admin/users', '/admin/reports', '/admin/disputes', '/admin/audit'].includes(p)
    ) {
        return (await import('./admin/pages.js')).mountAdminView(root, ctx, p);
    }
    if (p === '/messenger' || p.startsWith('/messenger/'))
        return (await import('./messenger/messenger.js')).messenger(root, ctx, p.split('/')[2]);
    if (p.startsWith('/handover/'))
        return (await import('./handover/page.js')).handover(root, ctx, p.split('/')[2]);
    return (await import('./auth/recovery.js')).recover(root, ctx, p);
}
