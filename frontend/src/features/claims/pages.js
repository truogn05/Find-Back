import { api, get, user } from '../../services/api.js';
import { head, link, esc, date, badge, empty, pager, btn } from '../../components/ui.js';
import { t } from '../../utils/preferences.js';

function renderClaimRow(c) {
    const peer = c.finderId === user.id
        ? t('claims.fromPeer', { name: c.claimantName })
        : t('claims.toPeer', { name: c.finderName });
    return `<a class="listrow" data-nav href="/claims/${c.id}"><div><h3>${esc(c.foundTitle)}</h3><p>${esc(peer)} · ${esc(date(c.createdAt))}</p></div>${badge(c.status)}</a>`;
}

export async function claims() {
    const r = await api('/me/claims?' + location.search.slice(1));
    const listHtml = r.data.length ? r.data.map(renderClaimRow).join('') : empty(t('claims.empty'));
    const filterBar = `<div class="actions fb-list-actions">${link('/me/claims', t('claims.filterAll'), 'secondary')}${link('/me/claims?role=finder', t('claims.filterIncoming'), 'secondary')}${link('/me/claims?role=claimant', t('claims.filterSent'), 'secondary')}</div>`;
    return head(t('claims.title'), t('claims.subtitle')) + filterBar + `<div class="list">${listHtml}</div>${pager(r.meta)}`;
}

function renderMessageBubble(m) {
    const mineCls = m.sender_id === user.id ? 'mine' : '';
    const reportBtn = btn(t('claims.reportMsg'), 'report-message', 'linkbtn', { id: m.id });
    return `<div class="bubble ${mineCls}"><small>${esc(m.sender_name)} · ${esc(date(m.created_at))}</small>${esc(m.body)}<small>${reportBtn}</small></div>`;
}

export async function chat(cid) {
    const r = await api('/claims/' + cid + '/messages?limit=50');
    if (!r.data.length) return empty(t('claims.emptyChat'));
    return r.data.slice().reverse().map(renderMessageBubble).join('');
}

function buildClaimActions(cid, c, finder, side) {
    const act = (label, a, cl = 'secondary', d = {}) =>
        btn(label, 'claim-action', cl, { id: cid, action: a, ...d });
    if (c.status === 'SUBMITTED') {
        return finder
            ? act(t('claims.accept'), 'accept', 'primary') + act(t('claims.reject'), 'reject', 'danger')
            : act(t('claims.withdraw'), 'withdraw', 'danger');
    }
    if (c.status !== 'ACCEPTED') return '';
    let actions = '';
    if (!c[side + 'ConfirmedAt'] && !c.finderCancelAt && !c.claimantCancelAt) {
        actions += act(t(finder ? 'claims.confirmGiven' : 'claims.confirmReceived'), 'confirm', 'primary');
    }
    if (!c.finderConfirmedAt && !c.claimantConfirmedAt) {
        const label = t(c[side + 'CancelAt'] ? 'claims.withdrawCancelIntent' : 'claims.requestCancel');
        actions += act(label, 'cancel-intent', 'secondary', { agree: !c[side + 'CancelAt'] });
    }
    return actions + act(t('claims.openDispute'), 'dispute', 'danger');
}

function renderChatComposer(cid, status) {
    if (!['SUBMITTED', 'ACCEPTED', 'DISPUTED'].includes(status)) {
        return `<div class="notice">${esc(t('claims.chatEnded'))}</div>`;
    }
    return `<form data-form="message" data-id="${cid}"><label>${esc(t('claims.msgLabel'))}<textarea name="body" required maxlength="2000" class="claim-message-input"></textarea></label><div class="actions"><button class="primary">${esc(t('claims.send'))}</button></div></form>`;
}

export async function claimDetail(cid) {
    const c = await get('/claims/' + cid);
    const finder = c.finderId === user.id;
    const side = finder ? 'finder' : 'claimant';
    const actions = buildClaimActions(cid, c, finder, side);
    const lostLink = c.lostPostId ? ' · ' + link('/posts/' + c.lostPostId, t('claims.lostPostLink')) : '';
    const decision = c.decisionReason ? `<div class="notice">${esc(c.decisionReason)}</div>` : '';
    const cancelWarn =
        c.finderCancelAt || c.claimantCancelAt
            ? `<div class="notice warn">${esc(t('claims.cancelWarn'))}</div>`
            : '';
    const finderConfirm = c.finderConfirmedAt
        ? t('claims.givenAt', { time: date(c.finderConfirmedAt) })
        : t('claims.notConfirmed');
    const claimantConfirm = c.claimantConfirmedAt
        ? t('claims.receivedAt', { time: date(c.claimantConfirmedAt) })
        : t('claims.notConfirmed');
    const chatHtml = await chat(cid);

    return (
        link('/me/claims', t('claims.backToList'), 'back') +
        head(c.foundTitle) +
        `<div class="detail"><div class="panel"><div class="row"><h2>${esc(t('claims.infoHeading'))}</h2>${badge(c.status)}</div><p>${esc(t('claims.claimantLabel', { name: c.claimantName }))}</p><p>${esc(t('claims.finderLabel', { name: c.finderName }))}</p><p>${link('/posts/' + c.foundPostId, t('claims.foundPostLink'))}${lostLink}</p><h3>${esc(t('claims.evidenceHeading'))}</h3><p class="description">${esc(c.evidence)}</p>${decision}<h3>${esc(t('claims.handoverHeading'))}</h3>${link('/handover/' + cid, t('claims.handoverLink'), 'secondary')}<p>${esc(t('claims.finderStatus', { status: finderConfirm }))}</p><p>${esc(t('claims.receiverStatus', { status: claimantConfirm }))}</p>${cancelWarn}<div class="actions">${actions}</div></div><div class="panel"><h2>${esc(t('claims.privateChatHeading'))}</h2><p>${esc(t('claims.privateChatHint'))}</p><div class="chat" id="chat" data-id="${cid}">${chatHtml}</div>${renderChatComposer(cid, c.status)}</div></div>`
    );
}
