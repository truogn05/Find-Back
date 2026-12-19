import { user } from '../../../services/api.js';
import { esc, names, date, numberedPager } from '../../../components/ui.js';
import { icon, starIcon } from '../../../components/icons.js';

export const PROFILE_POSTS_PAGE_SIZE = 10;

function renderPostListItem(p) {
    const areaText = [p.ward, p.areaName].filter(Boolean).join(', ');
    const isFound = p.type === 'FOUND';
    const thumb = p.imageUrl
        ? `<img src="${esc(p.imageUrl)}" alt="${esc(p.title)}" loading="lazy">`
        : icon('image', 'ico-md', '1.6');
    const rewardTag = p.hasReward
        ? `<span class="listing-reward-tag">${icon('gift', 'ico-2xs')}<span>Có hậu tạ</span></span>`
        : '';

    return `<a href="/posts/${esc(p.id)}" data-nav class="fb-profile-list-item">
        <div class="fb-profile-list-thumb">${thumb}</div>
        <div class="fb-profile-post-copy">
            <div class="fb-profile-post-badges">
                <span class="fb-pill-type ${isFound ? 'is-found' : 'is-lost'}">${isFound ? 'NHẶT ĐƯỢC' : 'MẤT ĐỒ'}</span>
                <span class="badge ${esc((p.status || '').toLowerCase())}">${esc(names[p.status] || p.status)}</span>
                ${rewardTag}
            </div>
            <strong class="fb-profile-post-title">${esc(p.title)}</strong>
            <small class="fb-profile-post-meta">${esc(p.categoryName)} · ${esc(areaText)} · ${esc(date(p.createdAt))}</small>
        </div>
    </a>`;
}

export function renderPostsTab(posts, page = 1) {
    if (!posts.length) {
        return '<div class="fb-card fb-profile-empty">Người dùng này chưa có tin đăng nào.</div>';
    }
    const totalPages = Math.max(1, Math.ceil(posts.length / PROFILE_POSTS_PAGE_SIZE));
    const safePage = Math.min(Math.max(1, Math.floor(Number(page) || 1)), totalPages);
    const start = (safePage - 1) * PROFILE_POSTS_PAGE_SIZE;
    const items = posts.slice(start, start + PROFILE_POSTS_PAGE_SIZE).map(renderPostListItem).join('');
    return `<div class="fb-profile-list">${items}</div>${numberedPager({ page: safePage, totalPages, attr: 'data-profile-page' })}`;
}

function renderHandoverReview(review, peerLink) {
    if (!review) return '';
    const stars = [1, 2, 3, 4, 5].map((n) => starIcon(n <= review.rating, 'ico-2xs')).join('');
    const defaultTag = review.isDefault ? '<small class="fb-review-default-tag">Mặc định</small>' : '';
    const commentHtml = review.comment
        ? `<p class="fb-review-comment">${esc(review.comment)}</p>`
        : '<p class="fb-review-comment-empty">Không kèm nhận xét văn bản.</p>';
    return `<div class="fb-handover-review-box">
        <div class="fb-review-head">
            <span class="fb-fw-bold">Đánh giá từ ${peerLink}: <span class="fb-review-stars">${stars}</span> (${review.rating}/5)</span>
            ${defaultTag}
        </div>
        ${commentHtml}
    </div>`;
}

function renderHandoverItem(h, isOwn) {
    const peerLink = h.peer
        ? `<a href="/users/${esc(h.peer.id)}" data-nav class="fb-fw-bold">${esc(h.peer.displayName)}</a>`
        : 'Thành viên FindBack';
    const reviewLabel = h.review?.isDefault ? 'Viết đánh giá của bạn' : 'Đánh giá bàn giao';
    const actionBtn =
        h.canReview && !isOwn
            ? `<div class="fb-handover-action">
                   <button type="button" class="secondary fb-handover-review-btn" data-write-review="${esc(h.claimId)}" data-peer-name="${esc(h.peer?.displayName || '')}">
                       ${icon('edit', 'ico-xs', '1.8')}<span>${reviewLabel}</span>
                   </button>
               </div>`
            : '';

    return `<div>
        <div class="fb-handover-meta-row">
            <span class="fb-handover-done-pill">Hoàn tất xác minh 2 phía</span>
            <span class="fb-handover-role">${esc(h.role)} · ${esc(date(h.completedAt))}</span>
        </div>
        <a href="/posts/${esc(h.postId)}" data-nav class="fb-handover-post-link">${esc(h.postTitle)}</a>
        <p class="fb-handover-area">${esc(h.area)} · Đối tác: ${peerLink}</p>
        ${renderHandoverReview(h.review, peerLink)}
        ${actionBtn}
    </div>`;
}

export function renderHandoversTab(handovers, isOwn) {
    if (!handovers.length) {
        return '<div class="fb-card fb-profile-empty">Chưa có giao dịch bàn giao hoàn tất nào.</div>';
    }
    const items = handovers.map((h) => renderHandoverItem(h, isOwn)).join('');
    return `<div class="fb-card">
        <p class="fb-handover-heading">Lịch sử bàn giao an toàn (${handovers.length} lần)</p>
        <div class="fb-handover-timeline">${items}</div>
    </div>`;
}

function renderReportItem(r, idx) {
    const borderClass = idx > 0 ? ' has-divider' : '';
    const statusClass = r.status === 'VERIFIED' ? 'hidden' : 'pending';
    const statusText = r.status === 'VERIFIED' ? 'Đã xác minh' : 'Đã gửi admin';
    return `<div class="fb-report-item${borderClass}">
        <div class="fb-report-item-head">
            <div class="fb-report-reporter">
                <strong class="fb-report-reporter-name">${esc(r.reporterName)}</strong>
                <span class="badge ${statusClass}">${statusText}</span>
            </div>
            <small class="fb-report-date">${esc(date(r.createdAt))}</small>
        </div>
        <p class="fb-report-category">${esc(r.category)}</p>
        <p class="fb-report-reason">${esc(r.reason)}</p>
    </div>`;
}

function renderReportForm(isOwn) {
    if (user && !isOwn) {
        return `<div class="fb-card fb-report-form-card">
            <h3 class="fb-report-form-title">Báo cáo hành vi tiêu cực tới quản trị viên</h3>
            <p class="fb-report-form-lead">Phản ánh hành vi gian lận, đòi tiền chuộc hoặc không trung thực để cảnh báo cộng đồng và gửi admin xem xét.</p>
            <form id="user-report-form" class="fb-report-form">
                <label>Phân loại hành vi
                    <select name="category">
                        <option value="Đòi tiền chuộc / Dấu hiệu lừa đảo">Đòi tiền chuộc / Dấu hiệu lừa đảo</option>
                        <option value="Không giữ đúng hẹn bàn giao">Không giữ đúng hẹn bàn giao</option>
                        <option value="Ngôn từ xúc phạm / Quấy rối">Ngôn từ xúc phạm / Quấy rối</option>
                        <option value="Hành vi tiêu cực khác">Hành vi tiêu cực khác</option>
                    </select>
                </label>
                <label>Mô tả chi tiết sự việc
                    <textarea name="reason" rows="3" required minlength="10" maxlength="1000" placeholder="Nêu rõ sự việc để admin kiểm chứng (tối thiểu 10 ký tự)..."></textarea>
                </label>
                <div class="fb-report-form-actions">
                    <button type="submit" class="danger">${icon('flag', 'ico-xs', '2')}<span>Gửi báo cáo cho admin</span></button>
                </div>
            </form>
        </div>`;
    }
    if (!user) {
        return `<div class="notice">Vui lòng <a href="/login?next=${encodeURIComponent(location.pathname)}" data-nav>đăng nhập</a> để gửi báo cáo hành vi tiêu cực tới quản trị viên.</div>`;
    }
    return '';
}

export function renderReportsTab(profile) {
    const reportsHtml = profile.reports.length
        ? `<div class="fb-card fb-report-list-card"><div class="fb-report-list">${profile.reports.map(renderReportItem).join('')}</div></div>`
        : '<div class="fb-card fb-profile-empty">Chưa có báo cáo vi phạm nào về tài khoản này.</div>';
    return renderReportForm(profile.isOwn) + reportsHtml;
}
