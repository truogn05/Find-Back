import { loadDetail, buildDetailContext, pageDataAttrs } from './detail/context.js';
import { renderTopbar, renderGallery } from './detail/gallery.js';
import { renderSpecs, renderRelatedSection } from './detail/specs.js';
import {
    renderActionCard,
    renderAuthorCard,
    renderMapCard,
    renderSafetyCard,
} from './detail/sidebar.js';
import { renderDialogs } from './detail/dialogs.js';

export { mountDetail } from './detail/mount.js';

export async function detail(pid, { signal } = {}) {
    const { p, ownLost } = await loadDetail(pid, signal);
    const ctx = buildDetailContext(p, ownLost, pid);

    return `
    <div class="fb-detail-page" ${pageDataAttrs(p, ctx)}>
        ${renderTopbar(p, ctx)}
        <div class="fb-detail-grid">
            <div class="fb-detail-col">
                ${renderGallery(p, ctx)}
                ${renderSpecs(p, ctx)}
            </div>
            <aside class="fb-detail-aside">
                ${renderActionCard(p, ctx)}
                ${renderAuthorCard(p, ctx)}
                ${renderMapCard(p, ctx)}
                ${renderSafetyCard()}
            </aside>
        </div>
        ${renderRelatedSection(p)}
        ${renderDialogs(p, ctx)}
    </div>`;
}
