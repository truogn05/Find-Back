import { api, post, user, setSession } from '../../services/api.js';
import { toast } from '../../components/toast.js';
import { ask } from '../../components/dialog.js';
import { openHandoverReviewModal } from '../../components/review-modal.js';
import { embed } from '../../features/matching/embedder.js';
import { clearSettingsCache, t } from '../../utils/preferences.js';
import { nav, render } from '../router.js';

const CLAIM_ACTION_KEYS = {
    accept: 'actions.claimAccept',
    reject: 'actions.claimReject',
    withdraw: 'actions.claimWithdraw',
    confirm: 'actions.claimConfirm',
    dispute: 'actions.claimDispute',
    'cancel-intent': 'actions.claimCancelIntent',
};

async function performLogout() {
    try {
        if ('serviceWorker' in navigator) {
            const reg = await navigator.serviceWorker.getRegistration();
            const sub = await reg?.pushManager?.getSubscription();
            if (sub) {
                await post('/push/unsubscribe', { endpoint: sub.endpoint });
                await sub.unsubscribe();
            }
        }
    } catch {}
    await post('/auth/logout');
    clearSettingsCache();
    setSession(null, null);
    nav('/');
}

async function performClaimAction(d) {
    const note = t(d.action === 'confirm' ? 'actions.claimConfirmNote' : 'actions.claimDefaultNote');
    const titleKey = CLAIM_ACTION_KEYS[d.action];
    const r = await ask(titleKey ? t(titleKey) : d.action, note, ['reject', 'dispute'].includes(d.action));
    if (!r) return false;
    const claimRes = await post('/claims/' + d.id + '/' + d.action, {
        ...r,
        agree: d.agree === 'true',
    });
    if (d.action === 'confirm' && claimRes?.status === 'COMPLETED') {
        toast(t('actions.handoverCompletedToast'));
        const peerName =
            user?.id === claimRes.finderId ? claimRes.claimantName : claimRes.finderName;
        openHandoverReviewModal({
            claimId: d.id,
            peerName: peerName || t('review.peerFallback'),
            autoSkipOnDismiss: true,
            onDone: () => render(),
        });
        return 'handled';
    }
    return true;
}

export async function dispatchDataAction(el) {
    const a = el.dataset.act;
    const d = el.dataset;
    if (a === 'v2-conversation') {
        const c = await post('/messenger/conversations', { postId: d.id });
        return nav('/messenger/' + c.id);
    }
    if (a === 'next') {
        const q = new URLSearchParams(location.search);
        q.set('cursor', d.cursor);
        return nav(location.pathname + '?' + q);
    }
    if (a === 'reload') return render();
    if (a === 'logout') return performLogout();

    let res = true;
    if (a === 'post-close') {
        const r = await ask(t('actions.closePostTitle'), t('actions.closePostNote'));
        if (!r) return;
        await post('/posts/' + d.id + '/close', { ...r, version: Number(d.version) });
    } else if (a === 'moderate') {
        const r = await ask(t('actions.moderateTitle'), t('actions.moderateNote'), d.action !== 'APPROVE');
        if (!r) return;
        await post('/admin/posts/' + d.id + '/moderate', { ...r, version: Number(d.version), action: d.action });
    } else if (a === 'claim-action') {
        res = await performClaimAction(d);
        if (!res || res === 'handled') return;
    } else if (a === 'report-post' || a === 'report-message') {
        const r = await ask(t('actions.reportTitle'));
        if (!r) return;
        await post('/reports', { ...r, [a === 'report-post' ? 'postId' : 'messageId']: d.id });
    } else if (a === 'read') {
        await api('/notifications/' + d.id + '/read', 'PATCH', { read: true });
    } else if (a === 'read-all') {
        await post('/notifications/read-all');
    } else if (a === 'user-status') {
        const r = await ask(t('actions.userStatusTitle'));
        if (!r) return;
        await api('/admin/users/' + d.id + '/status', 'PATCH', { ...r, status: d.status });
    } else if (a === 'resolve-case') {
        const r = await ask(t('actions.resolveCaseTitle'), t('actions.resolveCaseNote'));
        if (!r) return;
        await post('/admin/' + d.kind + '/' + d.id + '/resolve', { ...r, action: d.action });
    } else if (a === 'reembed') {
        toast(t('matching.extracting'));
        const b = await api(`/posts/${d.pid}/images/${d.iid}`, 'GET', undefined, true);
        await api(`/posts/${d.pid}/images/${d.iid}/embedding`, 'PUT', await embed(b));
    } else {
        return;
    }
    toast(t('common.actionSuccess'));
    render();
}
