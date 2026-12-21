import { get } from '../../../services/api.js';
import { head, badge, esc, date, btn, link } from '../../../components/ui.js';
import { t } from '../../../utils/preferences.js';
import { adminNav } from '../navigation.js';

function renderCaseBody(k, x) {
    if (k === 'disputes') {
        const msgs = x.messages
            .map((m) => `<div class="listrow">${esc(m.body)} <small>${esc(date(m.created_at))}</small></div>`)
            .join('');
        return `<h3>${esc(x.claim.foundTitle)}</h3><p class="description">${esc(x.claim.evidence)}</p><h3>${esc(t('admin.relatedDiscussion'))}</h3>${msgs}`;
    }
    if (x.target?.title) return link('/posts/' + x.target.id, x.target.title);
    return `<p class="description">${esc(x.target?.body)}</p>`;
}

function renderCaseActions(k, rid, status) {
    if (status !== 'OPEN') return '';
    const choices =
        k === 'disputes'
            ? [
                  ['RESUME', t('admin.actResumeHandover')],
                  ['CANCEL', t('admin.actCancelDeal')],
              ]
            : [
                  ['DISMISS', t('admin.actDismiss')],
                  ['ACTION', t('admin.actMarkActioned')],
              ];
    const buttons = choices
        .map(([a, label]) => btn(label, 'resolve-case', 'secondary', { kind: k, id: rid, action: a }))
        .join('');
    return `<div class="actions">${buttons}</div>`;
}

export async function caseDetail(k, rid) {
    const x = await get(`/admin/${k}/${rid}`);
    const title = t(k === 'reports' ? 'admin.reportDetailTitle' : 'admin.disputeDetailTitle');
    const resLine = x.resolution ? `<p>${esc(t('admin.resultLabel', { text: x.resolution }))}</p>` : '';
    return (
        head(title) +
        adminNav() +
        `<div class="panel">${badge(x.status)}<h2>${esc(t('admin.reasonTitle'))}</h2><p class="description">${esc(x.reason)}</p>${renderCaseBody(k, x)}${resLine}${renderCaseActions(k, rid, x.status)}</div>`
    );
}
