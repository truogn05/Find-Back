import { mapPage } from './map/map.js';
import { messenger } from './messenger/messenger.js';
import { account } from './auth/account.js';
import { recover } from './auth/recovery.js';
import { watches } from './watches/page.js';
import { handover } from './handover/page.js';
import { centers } from './centers/page.js';
import { insights } from './admin/insights.js';
import { mountSettingsWorkspace } from './settings/page.js';
export { locationFields, mountPicker, readLocation } from './map/map.js';
export const publicV2 = (p) =>
    ['/map', '/centers', '/forgot-password', '/reset-password', '/verify-email'].includes(p);
export function isV2(p) {
    return (
        publicV2(p) ||
        ['/settings', '/account', '/watches', '/messenger', '/admin/insights'].includes(p) ||
        /^\/(messenger|handover)\/[^/]+$/.test(p)
    );
}
export async function mountV2(root, ctx, p) {
    if (p === '/map') return mapPage(root, ctx);
    if (p === '/settings') return mountSettingsWorkspace(root, ctx);
    if (p === '/account') return account(root, ctx);
    if (p === '/watches') return watches(root, ctx);
    if (p === '/centers') return centers(root, ctx);
    if (p === '/admin/insights') return insights(root, ctx);
    if (p === '/messenger' || p.startsWith('/messenger/'))
        return messenger(root, ctx, p.split('/')[2]);
    if (p.startsWith('/handover/')) return handover(root, ctx, p.split('/')[2]);
    return recover(root, ctx, p);
}
