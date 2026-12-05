import { post } from '../services/api.js';
import { esc } from './ui.js';
import { starIcon, icon } from './icons.js';
import { toast } from './toast.js';

export function openHandoverReviewModal({
    claimId,
    peerName = 'đối phương',
    autoSkipOnDismiss = true,
    onDone = null,
}) {
    const existing = document.getElementById('fb-review-dialog');
    existing?.remove();

    const dlg = document.createElement('dialog');
    dlg.id = 'fb-review-dialog';
    let rating = 5;

    dlg.innerHTML = `
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:10px">
            <div>
                <h3 style="margin:0;font-size:18px;font-weight:800;color:#0f2924">Đánh giá sau bàn giao</h3>
                <p style="margin:4px 0 0;font-size:12.5px;color:#64748b">Chia sẻ trải nghiệm bàn giao với <strong>${esc(peerName)}</strong>. Nếu bỏ qua, hệ thống mặc định ghi nhận 5 sao.</p>
            </div>
            <button type="button" id="rev-close-x" class="fb-icon-btn" aria-label="Đóng">${icon('x', 'ico-sm', '2')}</button>
        </div>
        <form id="rev-form" style="display:grid;gap:14px">
            <div>
                <span style="display:block;font-size:12.5px;font-weight:700;margin-bottom:6px">Mức độ hài lòng</span>
                <div class="fb-star-picker" id="rev-stars"></div>
            </div>
            <label>Nhận xét (tùy chọn)<textarea name="comment" rows="3" maxlength="500" placeholder="VD: Bàn giao đúng hẹn, lịch sự và nhiệt tình..."></textarea></label>
            <div class="actions" style="justify-content:flex-end;margin-top:4px">
                <button type="button" id="rev-skip-btn" class="secondary">${autoSkipOnDismiss ? 'Bỏ qua (mặc định 5★)' : 'Hủy'}</button>
                <button type="submit" class="primary">Gửi đánh giá</button>
            </div>
        </form>`;

    document.body.append(dlg);

    function renderStars() {
        const box = dlg.querySelector('#rev-stars');
        if (!box) return;
        box.innerHTML = [1, 2, 3, 4, 5]
            .map(
                (v) =>
                    `<button type="button" class="fb-star-btn" data-star="${v}" aria-label="${v} sao">${starIcon(v <= rating, 'ico-md')}</button>`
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
                toast('Đã ghi nhận đánh giá mặc định 5 sao.');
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
            toast('Cảm ơn bạn đã gửi đánh giá!');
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
