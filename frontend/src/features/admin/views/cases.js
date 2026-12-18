import { get } from '../../../services/api.js';
import { head, badge, esc, date, btn, link } from '../../../components/ui.js';
import { adminNav } from '../navigation.js';

function renderCaseBody(k, x) {
    if (k === 'disputes') {
        const msgs = x.messages
            .map((m) => `<div class="listrow">${esc(m.body)} <small>${date(m.created_at)}</small></div>`)
            .join('');
        return `<h3>${esc(x.claim.foundTitle)}</h3><p class="description">${esc(x.claim.evidence)}</p><h3>Trao đổi liên quan</h3>${msgs}`;
    }
    if (x.target?.title) return link('/posts/' + x.target.id, x.target.title);
    return `<p class="description">${esc(x.target?.body)}</p>`;
}

function renderCaseActions(k, rid, status) {
    if (status !== 'OPEN') return '';
    const choices =
        k === 'disputes'
            ? [
                  ['RESUME', 'Tiếp tục bàn giao'],
                  ['CANCEL', 'Hủy giao dịch'],
              ]
            : [
                  ['DISMISS', 'Bác báo cáo'],
                  ['ACTION', 'Đánh dấu đã xử lý'],
              ];
    const buttons = choices
        .map(([a, t]) => btn(t, 'resolve-case', 'secondary', { kind: k, id: rid, action: a }))
        .join('');
    return `<div class="actions">${buttons}</div>`;
}

export async function caseDetail(k, rid) {
    const x = await get(`/admin/${k}/${rid}`);
    const title = k === 'reports' ? 'Chi tiết báo cáo' : 'Chi tiết tranh chấp';
    const resLine = x.resolution ? `<p>Kết quả: ${esc(x.resolution)}</p>` : '';
    return (
        head(title) +
        adminNav() +
        `<div class="panel">${badge(x.status)}<h2>Lý do</h2><p class="description">${esc(x.reason)}</p>${renderCaseBody(k, x)}${resLine}${renderCaseActions(k, rid, x.status)}</div>`
    );
}
