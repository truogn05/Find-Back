import { icon } from '../../components/icons.js';
import { openHandoverReviewModal } from '../../components/review-modal.js';
import { choose } from '../../components/dialog.js';
import { t } from '../../utils/preferences.js';

export function startMessengerSync({ ctx, controller, isDisposed, onEvent }) {
    const timer = setInterval(() => {
        if (!document.hidden) onEvent();
    }, 4000);

    (async () => {
        while (!isDisposed()) {
            try {
                const r = await fetch('/api/v1/messenger/events', {
                    headers: { Authorization: 'Bearer ' + ctx.token() },
                    signal: controller.signal,
                });
                if (!r.ok) throw Error('stream unavailable');
                const reader = r.body.getReader();
                while (!isDisposed()) {
                    const { done } = await reader.read();
                    if (done) break;
                    await onEvent();
                }
            } catch {}
            if (!isDisposed()) await new Promise((r) => setTimeout(r, 3000));
        }
    })();

    return () => clearInterval(timer);
}

export async function runChatAction(el, state, { ctx, root, $, esc, closeMoreMenus, update }) {
    const { get, post, api, toast } = ctx;
    const a = el.dataset.chatAction;
    if (a === 'reply') {
        closeMoreMenus();
        state.replyId = el.dataset.message;
        const preview = $('#reply-preview');
        preview.innerHTML = `<span>${esc(t('messenger.replyingPrefix', { text: el.dataset.msgBody || t('messenger.msgFallback') }))}</span><button type="button" id="cancel-reply-btn" aria-label="${esc(t('messenger.cancelReplyAria'))}">${icon('x', 'ico-2xs', '2.2')}</button>`;
        preview.hidden = false;
        return $('#msg-body-input')?.focus();
    }
    if (a === 'report') {
        closeMoreMenus();
        state.reportTargetMid = el.dataset.message;
        return $('#msg-report-dialog')?.showModal();
    }
    if (a === 'recall') {
        closeMoreMenus();
        await post('/messenger/messages/' + el.dataset.message + '/recall');
        toast(t('messenger.recalledToast'));
        state.signature = '';
        return update();
    }
    const base = '/messenger/conversations/' + state.active;
    if (a === 'accept' || a === 'decline') {
        await post(base + '/decision', { status: a === 'accept' ? 'ACTIVE' : 'DECLINED' });
        toast(t(a === 'accept' ? 'messenger.acceptedToast' : 'messenger.declinedToast'));
        if (a === 'accept') {
            state.inboxTab = 'all';
            root.querySelectorAll('[data-itab]').forEach((b) =>
                b.classList.toggle('is-active', b.dataset.itab === 'all')
            );
        }
    } else if (a === 'confirm-handover') {
        const ok = await choose(
            t('messenger.confirmHandoverTitle'),
            t('messenger.confirmHandoverNote'),
            [
                { label: t('messenger.confirmHandoverCancel'), value: false, cls: 'secondary' },
                { label: t('messenger.confirmHandoverOk'), value: true, cls: 'primary' },
            ]
        );
        if (!ok) return;
        const updated = await post(base + '/handover/confirm', {});
        state.signature = '';
        await update();
        if (updated?.handover?.completed) {
            toast(t('messenger.handoverDoneToast'));
            if (updated.handover.claimId && updated.handover.canReview) {
                openHandoverReviewModal({
                    claimId: updated.handover.claimId,
                    peerName: updated.peer?.display_name || t('review.peerFallback'),
                    autoSkipOnDismiss: true,
                    onDone: () => {
                        state.signature = '';
                        update().catch(() => {});
                    },
                });
            }
        } else {
            toast(t('messenger.handoverHalfToast'));
        }
        return;
    } else if (a === 'review-handover') {
        const h = state.activeConv?.handover;
        if (!h?.claimId) return;
        return openHandoverReviewModal({
            claimId: h.claimId,
            peerName: state.activeConv?.peer?.display_name || t('review.peerFallback'),
            autoSkipOnDismiss: false,
            onDone: () => {
                state.signature = '';
                update().catch(() => {});
            },
        });
    } else if (['pin', 'archive', 'mute'].includes(a)) {
        const conv = state.activeConv || (await get(base));
        const key = { pin: 'pinned', archive: 'archived', mute: 'muted' }[a];
        await api(base + '/settings', 'PATCH', { [key]: !conv.own[key] });
        toast(t('messenger.convUpdatedToast'));
    } else if (a === 'block' || a === 'unblock') {
        const conv = state.activeConv || (await get(base));
        await api('/messenger/blocks/' + conv.peer.id, 'PUT', { blocked: a === 'block' });
        toast(t(a === 'block' ? 'messenger.blockedToast' : 'messenger.unblockedToast'));
    }
    state.signature = '';
    await update();
}

export function bindMessengerForms({ $, state, ctx, safe, applySearch, renderInbox, sendOptimistic }) {
    const { post, toast } = ctx;
    let lastTyping = 0;

    $('#msg-lightbox-dialog')?.addEventListener('click', (e) => {
        if (e.target.id === 'msg-lightbox-dialog') e.target.close();
    });
    $('#msg-location-form')?.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const input = $('#msg-body-input');
        if (input) {
            input.value = t('messenger.handoverProposalText', {
                time: String(fd.get('time') || '').trim(),
                place: String(fd.get('place') || '').trim(),
            });
            input.focus();
        }
        e.target.reset();
        $('#msg-location-dialog')?.close();
    });
    $('#msg-report-form')?.addEventListener(
        'submit',
        safe(async (e) => {
            e.preventDefault();
            if (!state.reportTargetMid) return;
            await post('/messenger/messages/' + state.reportTargetMid + '/report', {
                reason: String(new FormData(e.target).get('reason') || '').trim(),
            });
            e.target.reset();
            state.reportTargetMid = null;
            $('#msg-report-dialog')?.close();
            toast(t('messenger.reportSentToast'));
        })
    );
    $('#inbox-search').oninput = () => renderInbox();
    $('#thread-search-input').oninput = applySearch;
    $('#thread-compose').oninput = () => {
        if (state.active && Date.now() - lastTyping > 3500) {
            lastTyping = Date.now();
            post('/messenger/conversations/' + state.active + '/typing').catch(() => {});
        }
    };
    $('#thread-compose').onsubmit = (e) => {
        e.preventDefault();
        if (!state.active) return;
        const f = e.target;
        const file = f.image.files[0] || null;
        const bodyText = f.body.value.trim();
        if (!file && !bodyText) return;
        const currentReplyId = state.replyId;
        f.reset();
        state.replyId = null;
        const preview = $('#reply-preview');
        if (preview) {
            preview.hidden = true;
            preview.textContent = '';
        }
        sendOptimistic({ bodyText, file, replyToId: currentReplyId });
    };
    $('#thread-compose input[name=image]')?.addEventListener('change', (e) => {
        if (e.target.files?.[0] && state.active) $('#thread-compose').requestSubmit();
    });
}
