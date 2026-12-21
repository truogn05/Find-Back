import { esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { t } from '../../../utils/preferences.js';

export function renderDialogs(p, ctx) {
    return `
        <dialog id="detail-lightbox-dialog" class="fb-lightbox-dialog">
            <button type="button" id="detail-lightbox-close" class="fb-lightbox-close" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-md', '2')}</button>
            <img id="detail-lightbox-img" src="" alt="${esc(p.title)}">
        </dialog>

        <dialog id="detail-claim-dialog">
            <h3 class="fb-dialog-title">${esc(t('post.claimTitle'))}</h3>
            <p class="fb-dialog-lead">${esc(t('post.claimLead'))}</p>
            <form id="detail-claim-form" class="fb-cta-stack">
                <label>${esc(t('post.linkedLostLabel'))}<select name="lostPostId">${ctx.lostOptionsHtml}</select></label>
                <label>${esc(t('post.evidenceLabel'))}<textarea name="evidence" rows="4" required minlength="10" maxlength="2000" placeholder="${esc(t('post.evidencePh'))}"></textarea></label>
                <div class="actions fb-dialog-actions">
                    <button type="button" class="secondary" id="detail-claim-cancel">${esc(t('common.cancel'))}</button>
                    <button type="submit" class="primary">${esc(t('post.submitClaimBtn'))}</button>
                </div>
            </form>
        </dialog>

        <dialog id="detail-report-dialog">
            <h3 class="fb-dialog-title-spaced">${esc(t('post.reportTitle'))}</h3>
            <form id="detail-report-form" class="fb-cta-stack">
                <label>${esc(t('post.reportReasonLabel'))}<select name="category">
                    <option value="Tin giả mạo / Lừa đảo">${esc(t('post.reportCatFake'))}</option>
                    <option value="Chứa thông tin nhạy cảm">${esc(t('post.reportCatSensitive'))}</option>
                    <option value="Nội dung spam / Trùng lặp">${esc(t('post.reportCatSpam'))}</option>
                </select></label>
                <label>${esc(t('post.reportDetailLabel'))}<textarea name="reason" rows="3" required minlength="10" maxlength="1000" placeholder="${esc(t('post.reportDetailPh'))}"></textarea></label>
                <div class="actions fb-dialog-actions">
                    <button type="button" class="secondary" id="detail-report-cancel">${esc(t('common.cancel'))}</button>
                    <button type="submit" class="danger">${esc(t('post.submitReportBtn'))}</button>
                </div>
            </form>
        </dialog>`;
}
