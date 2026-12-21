import { user } from '../../../services/api.js';
import { esc, names, date, numberedPager } from '../../../components/ui.js';
import { icon, starIcon } from '../../../components/icons.js';
import { formatNumber, t, tCategory } from '../../../utils/preferences.js';

export const PROFILE_POSTS_PAGE_SIZE = 10;

function renderPostListItem(p) {
    const areaText = [p.ward, p.areaName].filter(Boolean).join(', ');
    const isFound = p.type === 'FOUND';
    const thumb = p.imageUrl
        ? `<img src="${esc(p.imageUrl)}" alt="${esc(p.title)}" loading="lazy">`
        : icon('image', 'ico-md', '1.6');
    const rewardTag = p.hasReward
        ? `<span class="listing-reward-tag">${icon('gift', 'ico-2xs')}<span>${esc(t('profile.hasReward'))}</span></span>`
        : '';

    return `<a href="/posts/${esc(p.id)}" data-nav class="fb-profile-list-item">
        <div class="fb-profile-list-thumb">${thumb}</div>
        <div class="fb-profile-post-copy">
            <div class="fb-profile-post-badges">
                <span class="fb-pill-type ${isFound ? 'is-found' : 'is-lost'}">${esc(isFound ? t('profile.badgeFound') : t('profile.badgeLost'))}</span>
                <span class="badge ${esc((p.status || '').toLowerCase())}">${esc(names[p.status] || p.status)}</span>
                ${rewardTag}
            </div>
            <strong class="fb-profile-post-title">${esc(p.title)}</strong>
            <small class="fb-profile-post-meta">${esc(tCategory(p.categoryName))} · ${esc(areaText)} · ${esc(date(p.createdAt))}</small>
        </div>
    </a>`;
}

export function renderPostsTab(posts, page = 1) {
    if (!posts.length) {
        return `<div class="fb-card fb-profile-empty">${esc(t('profile.emptyPosts'))}</div>`;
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
    const defaultTag = review.isDefault ? `<small class="fb-review-default-tag">${esc(t('profile.defaultReview'))}</small>` : '';
    const commentHtml = review.comment
        ? `<p class="fb-review-comment">${esc(review.comment)}</p>`
        : `<p class="fb-review-comment-empty">${esc(t('profile.noReviewComment'))}</p>`;
    const reviewFromHtml = esc(t('profile.reviewFrom', { peer: '__PEER__' })).replace('__PEER__', peerLink);
    return `<div class="fb-handover-review-box">
        <div class="fb-review-head">
            <span class="fb-fw-bold">${reviewFromHtml} <span class="fb-review-stars">${stars}</span> (${Number(review.rating)}/5)</span>
            ${defaultTag}
        </div>
        ${commentHtml}
    </div>`;
}

function renderHandoverItem(h, isOwn) {
    const peerLink = h.peer
        ? `<a href="/users/${esc(h.peer.id)}" data-nav class="fb-fw-bold">${esc(h.peer.displayName)}</a>`
        : esc(t('profile.findbackMember'));
    const reviewLabel = h.review?.isDefault ? t('profile.writeReview') : t('profile.rateHandover');
    const actionBtn =
        h.canReview && !isOwn
            ? `<div class="fb-handover-action">
                   <button type="button" class="secondary fb-handover-review-btn" data-write-review="${esc(h.claimId)}" data-peer-name="${esc(h.peer?.displayName || '')}">
                       ${icon('edit', 'ico-xs', '1.8')}<span>${esc(reviewLabel)}</span>
                   </button>
               </div>`
            : '';
    const partnerHtml = esc(t('profile.partnerLabel', { peer: '__PEER__' })).replace('__PEER__', peerLink);

    return `<div>
        <div class="fb-handover-meta-row">
            <span class="fb-handover-done-pill">${esc(t('profile.handoverDone'))}</span>
            <span class="fb-handover-role">${esc(h.role)} · ${esc(date(h.completedAt))}</span>
        </div>
        <a href="/posts/${esc(h.postId)}" data-nav class="fb-handover-post-link">${esc(h.postTitle)}</a>
        <p class="fb-handover-area">${esc(h.area)} · ${partnerHtml}</p>
        ${renderHandoverReview(h.review, peerLink)}
        ${actionBtn}
    </div>`;
}

export function renderHandoversTab(handovers, isOwn) {
    if (!handovers.length) {
        return `<div class="fb-card fb-profile-empty">${esc(t('profile.emptyHandovers'))}</div>`;
    }
    const items = handovers.map((h) => renderHandoverItem(h, isOwn)).join('');
    return `<div class="fb-card">
        <p class="fb-handover-heading">${esc(t('profile.handoverHistoryCount', { count: formatNumber(handovers.length) }))}</p>
        <div class="fb-handover-timeline">${items}</div>
    </div>`;
}

function renderReportItem(r, idx) {
    const borderClass = idx > 0 ? ' has-divider' : '';
    const statusClass = r.status === 'VERIFIED' ? 'hidden' : 'pending';
    const statusText = r.status === 'VERIFIED' ? t('profile.reportVerified') : t('profile.reportSentAdmin');
    return `<div class="fb-report-item${borderClass}">
        <div class="fb-report-item-head">
            <div class="fb-report-reporter">
                <strong class="fb-report-reporter-name">${esc(r.reporterName)}</strong>
                <span class="badge ${statusClass}">${esc(statusText)}</span>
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
            <h3 class="fb-report-form-title">${esc(t('profile.reportFormTitle'))}</h3>
            <p class="fb-report-form-lead">${esc(t('profile.reportFormLead'))}</p>
            <form id="user-report-form" class="fb-report-form">
                <label>${esc(t('profile.reportCategoryLabel'))}
                    <select name="category">
                        <option value="Đòi tiền chuộc / Dấu hiệu lừa đảo">${esc(t('profile.reportCatScam'))}</option>
                        <option value="Không giữ đúng hẹn bàn giao">${esc(t('profile.reportCatNoShow'))}</option>
                        <option value="Ngôn từ xúc phạm / Quấy rối">${esc(t('profile.reportCatHarass'))}</option>
                        <option value="Hành vi tiêu cực khác">${esc(t('profile.reportCatOther'))}</option>
                    </select>
                </label>
                <label>${esc(t('profile.reportReasonLabel'))}
                    <textarea name="reason" rows="3" required minlength="10" maxlength="1000" placeholder="${esc(t('profile.reportReasonPh'))}"></textarea>
                </label>
                <div class="fb-report-form-actions">
                    <button type="submit" class="danger">${icon('flag', 'ico-xs', '2')}<span>${esc(t('profile.sendReportBtn'))}</span></button>
                </div>
            </form>
        </div>`;
    }
    if (!user) {
        const loginAnchor = `<a href="/login?next=${encodeURIComponent(location.pathname)}" data-nav>${esc(t('profile.loginLink'))}</a>`;
        const noticeHtml = esc(t('profile.loginToReport', { link: '__LINK__' })).replace('__LINK__', loginAnchor);
        return `<div class="notice">${noticeHtml}</div>`;
    }
    return '';
}

export function renderReportsTab(profile) {
    const reportsHtml = profile.reports.length
        ? `<div class="fb-card fb-report-list-card"><div class="fb-report-list">${profile.reports.map(renderReportItem).join('')}</div></div>`
        : `<div class="fb-card fb-profile-empty">${esc(t('profile.emptyReports'))}</div>`;
    return renderReportForm(profile.isOwn) + reportsHtml;
}
