import { get } from '../../services/api.js';
import { accountShell } from '../../components/account-shell.js';
import { renderInfoHtml } from './profile/info-view.js';
import { mountProfile } from './profile/mount-info.js';

export { mountProfile };

export async function profile() {
    const [u, areas] = await Promise.all([get('/me'), get('/areas').catch(() => [])]);
    return accountShell('info', u, renderInfoHtml(u, areas));
}

export async function mountInfoPanel(panelRoot, ctx, initialData = null) {
    const u = initialData?.me || (await get('/me'));
    const areas = initialData?.areas || (await get('/areas').catch(() => []));
    panelRoot.innerHTML = renderInfoHtml(u, areas);
    return mountProfile(panelRoot, ctx);
}
