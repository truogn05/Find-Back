import { esc, date } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';

function renderRewardBox(p) {
    if (p.type !== 'LOST') return '';
    const rewardClass = p.hasReward ? ' is-reward' : '';
    const rewardText = p.hasReward ? 'Có hậu tạ khi nhận lại' : 'Không ghi nhận hậu tạ';
    return `
        <div class="fb-spec-box${rewardClass}">
            <span class="fb-spec-ico">${icon('gift', 'ico-sm', '1.8')}</span>
            <div>
                <span class="fb-spec-label">Hậu tạ</span>
                <span class="fb-spec-val">${rewardText}</span>
            </div>
        </div>`;
}

function renderTagPill(tg) {
    const neutralClass = tg.neutral ? ' is-neutral' : '';
    return `<span class="fb-tag-pill${neutralClass}">${esc(tg.label)}</span>`;
}

export function renderSpecs(p, ctx) {
    const timeLabel = p.type === 'FOUND' ? 'Thời điểm nhặt được' : 'Thời điểm thất lạc';
    const locationDetailHtml = p.locationDetail
        ? `<p class="fb-location-detail"><strong>Chi tiết vị trí:</strong> ${esc(p.locationDetail)}</p>`
        : '';
    const tagPills = ctx.tags.map(renderTagPill).join('');

    return `
        <section class="fb-card">
            <h2 class="fb-section-title">${icon('fileText', 'ico-md', '1.8')}<span>Thông tin chi tiết</span></h2>
            <div class="fb-spec-grid">
                <div class="fb-spec-box">
                    <span class="fb-spec-ico">${icon('grid', 'ico-sm', '1.8')}</span>
                    <div>
                        <span class="fb-spec-label">Danh mục</span>
                        <span class="fb-spec-val">${esc(p.categoryName)}</span>
                    </div>
                </div>
                <div class="fb-spec-box">
                    <span class="fb-spec-ico">${icon('clock', 'ico-sm', '1.8')}</span>
                    <div>
                        <span class="fb-spec-label">${timeLabel}</span>
                        <span class="fb-spec-val">${esc(date(p.eventAt))}</span>
                    </div>
                </div>
                <div class="fb-spec-box">
                    <span class="fb-spec-ico">${icon('mapPin', 'ico-sm', '1.8')}</span>
                    <div>
                        <span class="fb-spec-label">Khu vực</span>
                        <span class="fb-spec-val">${esc(ctx.areaText)}</span>
                    </div>
                </div>
                ${renderRewardBox(p)}
            </div>
            <div class="fb-desc-block">
                <h3>Mô tả sự việc</h3>
                <p>${esc(p.description)}</p>
                ${locationDetailHtml}
            </div>
            <div class="fb-tag-section">
                <p class="fb-tag-heading">Đặc điểm nhận dạng nhanh</p>
                <div class="fb-tag-pills">${tagPills}</div>
            </div>
        </section>`;
}

export function renderRelatedSection(p) {
    return `
        <section class="fb-related-section">
            <div class="fb-related-head">
                <div>
                    <h2>Tin liên quan</h2>
                    <p>4 tin mới nhất ở gần khu vực và ưu tiên cùng danh mục</p>
                </div>
                <a href="/posts?areaId=${esc(p.areaId)}" data-nav class="fb-related-all-link">Xem tất cả →</a>
            </div>
            <div id="detail-related-grid" class="fb-related-grid">
                <p class="fb-related-loading">Đang tải tin liên quan…</p>
            </div>
        </section>`;
}
