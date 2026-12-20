import { post } from '../services/api.js';
import { esc } from './ui.js';
import { starIcon, icon } from './icons.js';
import { toast } from './toast.js';
import { t } from '../utils/preferences.js';

export function openHandoverReviewModal({
    claimId,
    peerName,
    autoSkipOnDismiss = true,
    onDone = null,
}) {
    const resolvedPeer = peerName || t('review.peerFallback');
    const existing = document.getElementById('fb-review-dialog');
    existing?.remove();

    const dlg = document.createElement('dialog');
    dlg.id = 'fb-review-dialog';
    let rating = 5;

    dlg.innerHTML = `
        <div class="fb-review-head">
            <div>
                <h3 class="fb-review-title">${esc(t('review.title'))}</h3>
                <p class="fb-review-sub">${esc(t('review.subtitle', { name: resolvedPeer }))}</p>
            </div>
            <button type="button" id="rev-close-x" class="fb-icon-btn" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm', '2')}</button>
        </div>
        <form id="rev-form" class="fb-review-form">
            <div>
                <span class="fb-review-label">${esc(t('review.satisfaction'))}</span>
                <div class="fb-star-picker" id="rev-stars"></div>
            </div>
            <label>${esc(t('review.commentLabel'))}<textarea name="comment" rows="3" maxlength="500" placeholder="${esc(t('review.commentPh'))}"></textarea></label>
            <div class="actions fb-review-actions">
                <button type="button" id="rev-skip-btn" class="secondary">${esc(autoSkipOnDismiss ? t('review.skipBtn') : t('common.cancel'))}</button>
                <button type="submit" class="primary">${esc(t('review.submitBtn'))}</button>
            </div>
        </form>`;

    document.body.append(dlg);

    function renderStars() {
        const box = dlg.querySelector('#rev-stars');
        if (!box) return;
        box.innerHTML = [1, 2, 3, 4, 5]
            .map(
                (v) =>
                    `<button type="button" class="fb-star-btn" data-star="${v}" aria-label="${esc(t('review.starAria', { count: v }))}">${starIcon(v <= rating, 'ico-md')}</button>`
            )
            .join('');
    }
    renderStars();

    function cleanup() {
        if (dlg.open) dlg.close();
        dlg.remove();
    }

    async function handleSkip() {
        if (autoSkipOnDismiss) {
            try {
                await post(`/claims/${claimId}/review`, {
                    rating: 5,
                    comment: '',
                    skipped: true,
                });
                toast(t('review.skippedToast'));
            } catch {}
        }
        cleanup();
        if (typeof onDone === 'function') onDone();
    }

    dlg.querySelector('#rev-stars')?.addEventListener('click', (e) => {
        const b = e.target.closest('[data-star]');
        if (!b) return;
        rating = Number(b.dataset.star) || 5;
        renderStars();
    });

    dlg.querySelector('#rev-skip-btn')?.addEventListener('click', handleSkip);
    dlg.querySelector('#rev-close-x')?.addEventListener('click', handleSkip);
    dlg.addEventListener('cancel', (e) => {
        e.preventDefault();
        handleSkip();
    });

    dlg.querySelector('#rev-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = dlg.querySelector('button[type=submit]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            const comment = String(
                dlg.querySelector('textarea[name=comment]')?.value || ''
            ).trim();
            await post(`/claims/${claimId}/review`, { rating, comment });
            toast(t('review.thanksToast'));
            cleanup();
            if (typeof onDone === 'function') onDone();
        } catch (err) {
            toast(err.message);
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    dlg.showModal();
}
