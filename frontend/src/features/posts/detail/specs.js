import { esc, date } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { t, tCategory } from '../../../utils/preferences.js';

function renderRewardBox(p) {
    if (p.type !== 'LOST') return '';
    const rewardClass = p.hasReward ? ' is-reward' : '';
    const rewardText = t(p.hasReward ? 'post.rewardYes' : 'post.rewardNo');
    return `
        <div class="fb-spec-box${rewardClass}">
            <span class="fb-spec-ico">${icon('gift', 'ico-sm', '1.8')}</span>
            <div>
                <span class="fb-spec-label">${esc(t('post.rewardLabel'))}</span>
                <span class="fb-spec-val">${esc(rewardText)}</span>
            </div>
        </div>`;
}

function renderTagPill(tg) {
    const neutralClass = tg.neutral ? ' is-neutral' : '';
    return `<span class="fb-tag-pill${neutralClass}">${esc(tg.label)}</span>`;
}

export function renderSpecs(p, ctx) {
    const timeLabel = t(p.type === 'FOUND' ? 'post.timeFound' : 'post.timeLost');
    const locationDetailHtml = p.locationDetail
        ? `<p class="fb-location-detail"><strong>${esc(t('post.locationDetailLabel'))}</strong> ${esc(p.locationDetail)}</p>`
        : '';
    const tagPills = ctx.tags.map(renderTagPill).join('');

    return `
        <section class="fb-card">
            <h2 class="fb-section-title">${icon('fileText', 'ico-md', '1.8')}<span>${esc(t('post.specsTitle'))}</span></h2>
            <div class="fb-spec-grid">
                <div class="fb-spec-box">
                    <span class="fb-spec-ico">${icon('grid', 'ico-sm', '1.8')}</span>
                    <div>
                        <span class="fb-spec-label">${esc(t('post.categoryLabel'))}</span>
                        <span class="fb-spec-val">${esc(tCategory(p.categoryName))}</span>
                    </div>
                </div>
                <div class="fb-spec-box">
                    <span class="fb-spec-ico">${icon('clock', 'ico-sm', '1.8')}</span>
                    <div>
                        <span class="fb-spec-label">${esc(timeLabel)}</span>
                        <span class="fb-spec-val">${esc(date(p.eventAt))}</span>
                    </div>
                </div>
                <div class="fb-spec-box">
                    <span class="fb-spec-ico">${icon('mapPin', 'ico-sm', '1.8')}</span>
                    <div>
                        <span class="fb-spec-label">${esc(t('post.areaLabel'))}</span>
                        <span class="fb-spec-val">${esc(ctx.areaText)}</span>
                    </div>
                </div>
                ${renderRewardBox(p)}
            </div>
            <div class="fb-desc-block">
                <h3>${esc(t('post.descriptionTitle'))}</h3>
                <p>${esc(p.description)}</p>
                ${locationDetailHtml}
            </div>
            <div class="fb-tag-section">
                <p class="fb-tag-heading">${esc(t('post.traitsTitle'))}</p>
                <div class="fb-tag-pills">${tagPills}</div>
            </div>
        </section>`;
}

export function renderRelatedSection(p) {
    return `
        <section class="fb-related-section">
            <div class="fb-related-head">
                <div>
                    <h2>${esc(t('post.relatedTitle'))}</h2>
                    <p>${esc(t('post.relatedSub'))}</p>
                </div>
                <a href="/posts?areaId=${esc(p.areaId)}" data-nav class="fb-related-all-link">${esc(t('post.relatedAll'))}</a>
            </div>
            <div id="detail-related-grid" class="fb-related-grid">
                <p class="fb-related-loading">${esc(t('post.relatedLoading'))}</p>
            </div>
        </section>`;
}
