import { icon } from '../../components/icons.js';

export function renderMessengerShell() {
    return `
    <div class="fb-msg-shell">
        <aside class="fb-msg-inbox">
            <div class="fb-msg-inbox-head">
                <h1>Tin nhắn</h1>
                <div class="fb-msg-search-wrap">
                    ${icon('search', 'ico-sm', '1.8')}
                    <input id="inbox-search" type="text" placeholder="Tìm người dùng..." autocomplete="off">
                </div>
                <div class="fb-msg-tabs">
                    <button type="button" class="fb-msg-tab is-active" data-itab="all">Tất cả</button>
                    <button type="button" class="fb-msg-tab" data-itab="pending">Chờ xác nhận</button>
                    <button type="button" class="fb-msg-tab" data-itab="archived">Lưu trữ</button>
                </div>
            </div>
            <div id="inbox-list" class="fb-msg-list"></div>
        </aside>

        <section class="fb-msg-thread">
            <div id="thread-head" class="fb-msg-thread-head"></div>
            <div id="thread-search-bar" class="fb-thread-search-bar" hidden>
                ${icon('search', 'ico-sm', '1.8')}
                <input id="thread-search-input" type="text" placeholder="Tìm trong tin nhắn gần nhất...">
                <button type="button" id="thread-search-close" class="linkbtn fb-msg-search-close">Đóng</button>
            </div>
            <div id="pending-banner" class="fb-pending-banner" hidden></div>
            <div id="handover-banner" class="fb-handover-banner" hidden></div>
            <div id="thread-messages" class="fb-msg-messages">
                <div class="fb-msg-empty-center">Chọn một cuộc trò chuyện để bắt đầu trao đổi.</div>
            </div>
            <div id="thread-typing" class="v2-muted fb-msg-typing"></div>
            <div id="thread-quick-chips" class="fb-quick-chips" hidden>
                <button type="button" class="fb-quick-chip" data-quick="Chào bạn, mình liên hệ để trao đổi xác minh món đồ nhé!">Mình có thông tin về món đồ</button>
                <button type="button" class="fb-quick-chip" data-quick="Bạn mô tả chi tiết hơn để mình đối chiếu nhé?">Xác minh đặc điểm</button>
                <button type="button" class="fb-quick-chip is-accent" id="chat-location">${icon('calendar', 'ico-xs', '2')}<span>Đề xuất lịch bàn giao</span></button>
            </div>
            <form id="thread-compose" class="fb-msg-compose" hidden>
                <label title="Đính kèm ảnh" class="fb-icon-btn fb-msg-attach-btn">
                    ${icon('image', 'ico-sm', '1.8')}
                    <input name="image" type="file" accept="image/jpeg,image/png,image/webp" hidden>
                </label>
                <div class="fb-msg-compose-input-col">
                    <div id="reply-preview" class="fb-reply-preview" hidden></div>
                    <input name="body" id="msg-body-input" type="text" placeholder="Nhập tin nhắn trao đổi..." maxlength="2000" autocomplete="off">
                </div>
                <button type="submit" class="primary fb-msg-send-btn">
                    <span>Gửi</span>${icon('send', 'ico-xs', '2.2')}
                </button>
            </form>
        </section>

        <aside id="right-context" class="fb-msg-right"></aside>
    </div>

    <dialog id="msg-location-dialog">
        <h3 class="fb-msg-dlg-title">Đề xuất lịch hẹn bàn giao</h3>
        <p class="fb-msg-dlg-lead">Ưu tiên chọn địa điểm công cộng đông người hoặc Điểm tiếp nhận FindBack.</p>
        <form id="msg-location-form" class="fb-msg-dlg-form">
            <label>Địa điểm công cộng<input name="place" required minlength="3" maxlength="160" placeholder="Nhập địa điểm công cộng"></label>
            <label>Thời gian dự kiến<input name="time" required maxlength="80" placeholder="Nhập thời gian dự kiến"></label>
            <div class="actions fb-msg-dlg-actions">
                <button type="button" class="secondary" id="msg-location-cancel">Hủy</button>
                <button type="submit" class="primary">Chèn vào tin nhắn</button>
            </div>
        </form>
    </dialog>

    <dialog id="msg-report-dialog">
        <h3 class="fb-msg-dlg-title-lg">Báo cáo tin nhắn vi phạm</h3>
        <form id="msg-report-form" class="fb-msg-dlg-form">
            <label>Lý do báo cáo<textarea name="reason" rows="3" required minlength="10" maxlength="1000" placeholder="Mô tả lý do báo cáo (tối thiểu 10 ký tự)..."></textarea></label>
            <div class="actions fb-msg-dlg-actions">
                <button type="button" class="secondary" id="msg-report-cancel">Hủy</button>
                <button type="submit" class="danger">Gửi báo cáo</button>
            </div>
        </form>
    </dialog>

    <dialog id="msg-lightbox-dialog" class="fb-lightbox-dialog">
        <button type="button" id="msg-lightbox-close" class="fb-lightbox-close" aria-label="Đóng">${icon('x', 'ico-md', '2')}</button>
        <img id="msg-lightbox-img" src="" alt="Ảnh đính kèm">
    </dialog>`;
}
