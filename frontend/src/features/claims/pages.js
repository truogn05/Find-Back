import { api, get, user } from '../../services/api.js';
import { head, link, esc, date, badge, empty, pager, btn } from '../../components/ui.js';

function renderClaimRow(c) {
    const peer = c.finderId === user.id ? 'Từ ' + esc(c.claimantName) : 'Gửi cho ' + esc(c.finderName);
    return `<a class="listrow" data-nav href="/claims/${c.id}"><div><h3>${esc(c.foundTitle)}</h3><p>${peer} · ${date(c.createdAt)}</p></div>${badge(c.status)}</a>`;
}

export async function claims() {
    const r = await api('/me/claims?' + location.search.slice(1));
    const listHtml = r.data.length ? r.data.map(renderClaimRow).join('') : empty('Chưa có yêu cầu.');
    const filterBar = `<div class="actions fb-list-actions">${link('/me/claims', 'Tất cả', 'secondary')}${link('/me/claims?role=finder', 'Yêu cầu đến', 'secondary')}${link('/me/claims?role=claimant', 'Đã gửi', 'secondary')}</div>`;
    return (
        head('Yêu cầu nhận đồ', 'Theo dõi yêu cầu đã gửi và yêu cầu từ người khác.') +
        filterBar +
        `<div class="list">${listHtml}</div>${pager(r.meta)}`
    );
}

function renderMessageBubble(m) {
    const mineCls = m.sender_id === user.id ? 'mine' : '';
    const reportBtn = btn('Báo cáo', 'report-message', 'linkbtn', { id: m.id });
    return `<div class="bubble ${mineCls}"><small>${esc(m.sender_name)} · ${date(m.created_at)}</small>${esc(m.body)}<small>${reportBtn}</small></div>`;
}

export async function chat(cid) {
    const r = await api('/claims/' + cid + '/messages?limit=50');
    if (!r.data.length) return empty('Chưa có tin nhắn.');
    return r.data.slice().reverse().map(renderMessageBubble).join('');
}

function buildClaimActions(cid, c, finder, side) {
    const act = (t, a, cl = 'secondary', d = {}) =>
        btn(t, 'claim-action', cl, { id: cid, action: a, ...d });
    if (c.status === 'SUBMITTED') {
        return finder
            ? act('Chấp nhận', 'accept', 'primary') + act('Từ chối', 'reject', 'danger')
            : act('Rút yêu cầu', 'withdraw', 'danger');
    }
    if (c.status !== 'ACCEPTED') return '';
    let actions = '';
    if (!c[side + 'ConfirmedAt'] && !c.finderCancelAt && !c.claimantCancelAt) {
        actions += act('Xác nhận đã ' + (finder ? 'giao' : 'nhận') + ' đồ', 'confirm', 'primary');
    }
    if (!c.finderConfirmedAt && !c.claimantConfirmedAt) {
        const label = c[side + 'CancelAt'] ? 'Rút ý định hủy' : 'Đề nghị hủy';
        actions += act(label, 'cancel-intent', 'secondary', { agree: !c[side + 'CancelAt'] });
    }
    return actions + act('Mở tranh chấp', 'dispute', 'danger');
}

function renderChatComposer(cid, status) {
    if (!['SUBMITTED', 'ACCEPTED', 'DISPUTED'].includes(status)) {
        return '<div class="notice">Cuộc trò chuyện đã kết thúc.</div>';
    }
    return `<form data-form="message" data-id="${cid}"><label>Tin nhắn<textarea name="body" required maxlength="2000" class="claim-message-input"></textarea></label><div class="actions"><button class="primary">Gửi</button></div></form>`;
}

export async function claimDetail(cid) {
    const c = await get('/claims/' + cid);
    const finder = c.finderId === user.id;
    const side = finder ? 'finder' : 'claimant';
    const actions = buildClaimActions(cid, c, finder, side);
    const lostLink = c.lostPostId ? ' · ' + link('/posts/' + c.lostPostId, 'Tin mất đồ') : '';
    const decision = c.decisionReason ? `<div class="notice">${esc(c.decisionReason)}</div>` : '';
    const cancelWarn =
        c.finderCancelAt || c.claimantCancelAt
            ? '<div class="notice warn">Đang có ý định hủy. Chưa thể xác nhận bàn giao.</div>'
            : '';
    const finderConfirm = c.finderConfirmedAt ? 'Đã giao · ' + date(c.finderConfirmedAt) : 'Chưa xác nhận';
    const claimantConfirm = c.claimantConfirmedAt
        ? 'Đã nhận · ' + date(c.claimantConfirmedAt)
        : 'Chưa xác nhận';
    const chatHtml = await chat(cid);

    return (
        link('/me/claims', '← Yêu cầu nhận đồ', 'back') +
        head(c.foundTitle) +
        `<div class="detail"><div class="panel"><div class="row"><h2>Thông tin yêu cầu</h2>${badge(c.status)}</div><p>Người yêu cầu: ${esc(c.claimantName)}</p><p>Người nhặt: ${esc(c.finderName)}</p><p>${link('/posts/' + c.foundPostId, 'Tin nhặt được')}${lostLink}</p><h3>Dấu hiệu nhận biết riêng tư</h3><p class="description">${esc(c.evidence)}</p>${decision}<h3>Bàn giao</h3>${link('/handover/' + cid, 'Lịch hẹn, QR và đánh giá', 'secondary')}<p>Người nhặt: ${finderConfirm}</p><p>Người nhận: ${claimantConfirm}</p>${cancelWarn}<div class="actions">${actions}</div></div><div class="panel"><h2>Trao đổi riêng</h2><p>Hãy thống nhất nơi bàn giao công cộng.</p><div class="chat" id="chat" data-id="${cid}">${chatHtml}</div>${renderChatComposer(cid, c.status)}</div></div>`
    );
}
