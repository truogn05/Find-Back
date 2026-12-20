import { get } from '../../services/api.js';
import { link, head, enums, opts, catOpts, esc } from '../../components/ui.js';
import { cards } from '../../components/post-card.js';
import { catalogs } from '../posts/catalogs.js';
import { t } from '../../utils/preferences.js';

export async function matches(pid) {
    const p = await get('/posts/' + pid),
        m = await get('/posts/' + pid + '/matches');
    return (
        link('/posts/' + pid, t('matching.backToDetail'), 'back') +
        head(t('matching.title'), p.title) +
        `<div class="notice">${esc(t('matching.notice'))}</div><div class="section-head"><h2>${esc(t('matching.aiSection'))}</h2></div>${cards(m.ai)}<div class="section-head"><h2>${esc(t('matching.metadataSection'))}</h2></div>${cards(m.metadata)}`
    );
}
export async function search() {
    const [cats, areas] = await catalogs();
    const allLabel = t('common.all');
    return (
        head(t('matching.searchTitle'), t('matching.searchLead')) +
        `<form class="panel formgrid" data-form="image-search"><label>${esc(t('explore.type'))}<select name="type">${enums(['FOUND', 'LOST'], 'FOUND')}</select></label><label>${esc(t('explore.category'))}<select name="categoryId">${catOpts(cats, '', allLabel)}</select></label><label>${esc(t('explore.area'))}<select name="areaId">${opts(areas, '', allLabel)}</select></label><label>${esc(t('matching.queryImage'))}<input name="images" type="file" accept="image/jpeg,image/png,image/webp" required></label><label>${esc(t('explore.fromDate'))}<input type="date" name="from"></label><label>${esc(t('explore.toDate'))}<input type="date" name="to"></label><div class="preview full" id="previews"></div><p class="full" id="ai-progress"></p><div class="actions full"><button class="primary">${esc(t('matching.searchBtn'))}</button>${link('/posts', t('matching.manualBtn'), 'secondary')}</div></form><div id="results"></div>`
    );
}
