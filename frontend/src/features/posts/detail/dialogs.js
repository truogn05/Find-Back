import { esc } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';

export function renderDialogs(p, ctx) {
    return `
        <dialog id="detail-lightbox-dialog" class="fb-lightbox-dialog">
            <button type="button" id="detail-lightbox-close" class="fb-lightbox-close" aria-label="Đóng">${icon('x', 'ico-md', '2')}</button>
            <img id="detail-lightbox-img" src="" alt="${esc(p.title)}">
        </dialog>

        <dialog id="detail-claim-dialog">
            <h3 class="fb-dialog-title">Gửi yêu cầu nhận lại đồ</h3>
            <p class="fb-dialog-lead">Dấu hiệu nhận biết chỉ được chia sẻ riêng với người nhặt để đối chiếu bàn giao.</p>
            <form id="detail-claim-form" class="fb-cta-stack">
                <label>Tin mất đồ liên kết (tùy chọn)<select name="lostPostId">${ctx.lostOptionsHtml}</select></label>
                <label>Dấu hiệu nhận biết chi tiết<textarea name="evidence" rows="4" required minlength="10" maxlength="2000" placeholder="Mô tả đặc điểm riêng, vết xước, nội dung bên trong..."></textarea></label>
                <div class="actions fb-dialog-actions">
                    <button type="button" class="secondary" id="detail-claim-cancel">Hủy</button>
                    <button type="submit" class="primary">Gửi yêu cầu bàn giao</button>
                </div>
            </form>
        </dialog>

        <dialog id="detail-report-dialog">
            <h3 class="fb-dialog-title-spaced">Báo cáo tin đăng</h3>
            <form id="detail-report-form" class="fb-cta-stack">
                <label>Lý do báo cáo<select name="category">
                    <option value="Tin giả mạo / Lừa đảo">Tin giả mạo / Lừa đảo</option>
                    <option value="Chứa thông tin nhạy cảm">Chứa thông tin nhạy cảm (CCCD, thẻ ngân hàng)</option>
                    <option value="Nội dung spam / Trùng lặp">Nội dung spam / Trùng lặp</option>
                </select></label>
                <label>Mô tả chi tiết<textarea name="reason" rows="3" required minlength="10" maxlength="1000" placeholder="Mô tả thêm lý do báo cáo (tối thiểu 10 ký tự)..."></textarea></label>
                <div class="actions fb-dialog-actions">
                    <button type="button" class="secondary" id="detail-report-cancel">Hủy</button>
                    <button type="submit" class="danger">Gửi báo cáo</button>
                </div>
            </form>
        </dialog>`;
}
