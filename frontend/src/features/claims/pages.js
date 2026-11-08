import { api, get, user } from '../../services/api.js';
import { head, link, esc, date, badge, empty, pager, btn } from '../../components/ui.js';

export async function claims() {
    const r = await api('/me/claims?' + location.search.slice(1));
    return (
        head('Yêu cầu nhận đồ', 'Theo dõi yêu cầu đã gửi và yêu cầu từ người khác.') +
        `<div class="actions" style="margin-bottom:15px">${link('/me/claims', 'Tất cả', 'secondary')}${link('/me/claims?role=finder', 'Yêu cầu đến', 'secondary')}${link('/me/claims?role=claimant', 'Đã gửi', 'secondary')}</div><div class="list">${r.data.length ? r.data.map((c) => `<a class="listrow" data-nav href="/claims/${c.id}"><div><h3>${esc(c.foundTitle)}</h3><p>${c.finderId === user.id ? 'Từ ' + esc(c.claimantName) : 'Gửi cho ' + esc(c.finderName)} · ${date(c.createdAt)}</p></div>${badge(c.status)}</a>`).join('') : empty('Chưa có yêu cầu.')}</div>${pager(r.meta)}`
    );
}
export async function chat(cid) {
    const r = await api('/claims/' + cid + '/messages?limit=50');
    return r.data.length
        ? r.data
              .slice()
              .reverse()
              .map(
                  (m) =>
                      `<div class="bubble ${m.sender_id === user.id ? 'mine' : ''}"><small>${esc(m.sender_name)} · ${date(m.created_at)}</small>${esc(m.body)}<small>${btn('Báo cáo', 'report-message', 'linkbtn', { id: m.id })}</small></div>`
              )
              .join('')
        : empty('Chưa có tin nhắn.');
}
export async function claimDetail(cid) {
    const c = await get('/claims/' + cid),
        finder = c.finderId === user.id,
        side = finder ? 'finder' : 'claimant',
        act = (t, a, cl = 'secondary', d = {}) =>
            btn(t, 'claim-action', cl, { id: cid, action: a, ...d });
    let actions = '';
    if (c.status === 'SUBMITTED')
        actions = finder
            ? act('Chấp nhận', 'accept', 'primary') + act('Từ chối', 'reject', 'danger')
            : act('Rút yêu cầu', 'withdraw', 'danger');
    if (c.status === 'ACCEPTED') {
        if (!c[side + 'ConfirmedAt'] && !c.finderCancelAt && !c.claimantCancelAt)
            actions += act(
                'Xác nhận đã ' + (finder ? 'giao' : 'nhận') + ' đồ',
                'confirm',
                'primary'
            );
        if (!c.finderConfirmedAt && !c.claimantConfirmedAt)
            actions += act(
                c[side + 'CancelAt'] ? 'Rút ý định hủy' : 'Đề nghị hủy',
                'cancel-intent',
                'secondary',
                { agree: !c[side + 'CancelAt'] }
            );
        actions += act('Mở tranh chấp', 'dispute', 'danger');
    }
    return (
        link('/me/claims', '← Yêu cầu nhận đồ', 'back') +
        head(c.foundTitle) +
        `<div class="detail"><div class="panel"><div class="row"><h2>Thông tin yêu cầu</h2>${badge(c.status)}</div><p>Người yêu cầu: ${esc(c.claimantName)}</p><p>Người nhặt: ${esc(c.finderName)}</p><p>${link('/posts/' + c.foundPostId, 'Tin nhặt được')}${c.lostPostId ? ' · ' + link('/posts/' + c.lostPostId, 'Tin mất đồ') : ''}</p><h3>Dấu hiệu nhận biết riêng tư</h3><p class="description">${esc(c.evidence)}</p>${c.decisionReason ? `<div class="notice">${esc(c.decisionReason)}</div>` : ''}<h3>Bàn giao</h3>${link('/handover/' + cid, 'Lịch hẹn, QR và đánh giá', 'secondary')}<p>Người nhặt: ${c.finderConfirmedAt ? 'Đã giao · ' + date(c.finderConfirmedAt) : 'Chưa xác nhận'}</p><p>Người nhận: ${c.claimantConfirmedAt ? 'Đã nhận · ' + date(c.claimantConfirmedAt) : 'Chưa xác nhận'}</p>${c.finderCancelAt || c.claimantCancelAt ? '<div class="notice warn">Đang có ý định hủy. Chưa thể xác nhận bàn giao.</div>' : ''}<div class="actions">${actions}</div></div><div class="panel"><h2>Trao đổi riêng</h2><p>Hãy thống nhất nơi bàn giao công cộng.</p><div class="chat" id="chat" data-id="${cid}">${await chat(cid)}</div>${['SUBMITTED', 'ACCEPTED', 'DISPUTED'].includes(c.status) ? `<form data-form="message" data-id="${cid}"><label>Tin nhắn<textarea name="body" required maxlength="2000" style="min-height:65px"></textarea></label><div class="actions"><button class="primary">Gửi</button></div></form>` : '<div class="notice">Cuộc trò chuyện đã kết thúc.</div>'}</div></div>`
    );
}
