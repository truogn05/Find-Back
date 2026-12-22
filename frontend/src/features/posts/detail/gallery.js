import { btn, esc, names } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { renderCategoryFallback } from '../../../components/category-fallback.js';
import { t, tCategory } from '../../../utils/preferences.js';

function renderOwnerMenu(ctx) {
    if (!ctx.own || (!ctx.canEditOrClose && !ctx.canDelete)) return '';
    const editItem = ctx.canEditOrClose
        ? `<a href="/posts/${esc(ctx.pid)}/edit" data-nav class="fb-owner-menu-item" role="menuitem">
               ${icon('edit', 'ico-sm', '1.8')}
               <span>${esc(t('common.edit'))}</span>
           </a>`
        : '';
    const deleteItem = ctx.canDelete
        ? `<button type="button" id="detail-delete-post-btn" class="fb-owner-menu-item is-danger" role="menuitem">
               ${icon('trash', 'ico-sm', '1.8')}
               <span>${esc(t('post.deletePost'))}</span>
           </button>`
        : '';
    return `<div class="fb-owner-menu-wrap" id="detail-owner-menu-wrap">
        <button type="button" id="detail-owner-menu-btn" class="fb-util-btn fb-util-icon-btn" aria-haspopup="menu" aria-expanded="false" aria-label="${esc(t('post.ownerMenuAria'))}" title="${esc(t('post.ownerMenuAria'))}">
            ${icon('moreVertical', 'ico-sm', '1.9')}
        </button>
        <div class="fb-owner-dropdown" id="detail-owner-menu" hidden role="menu">
            ${editItem}
            ${deleteItem}
        </div>
    </div>`;
}

export function renderTopbar(p, ctx) {
    const reportBtn = !ctx.own
        ? `<button type="button" id="detail-report-btn" class="fb-util-btn is-danger">
               ${icon('flag', 'ico-sm', '1.8')}
               <span>${esc(t('post.report'))}</span>
           </button>`
        : '';
    const saveClass = p.isSaved ? ' is-saved' : '';
    const saveLabel = t(p.isSaved ? 'post.saved' : 'post.savePost');

    return `
        <div class="fb-detail-topbar">
            <div class="fb-breadcrumb">
                <a href="/posts" data-nav>${icon('chevronLeft', 'ico-xs', '2')}<span>${esc(t('post.backToList'))}</span></a>
                <span>/</span>
                <a href="/posts?categoryId=${esc(p.categoryId)}" data-nav>${esc(tCategory(p.categoryName))}</a>
                <span>/</span>
                <span class="fb-breadcrumb-title">${esc(p.title)}</span>
            </div>
            <div class="fb-util-actions">
                <button type="button" id="detail-save-btn" class="fb-util-btn${saveClass}">
                    ${icon('bookmark', 'ico-sm', '1.8')}
                    <span id="detail-save-label">${esc(saveLabel)}</span>
                </button>
                <button type="button" id="detail-share-btn" class="fb-util-btn">
                    ${icon('share2', 'ico-sm', '1.8')}
                    <span>${esc(t('post.share'))}</span>
                </button>
                ${reportBtn}
                ${renderOwnerMenu(ctx)}
            </div>
        </div>`;
}

function renderMainPhoto(p, ctx) {
    if (!ctx.hasImages) {
        return renderCategoryFallback(p.categoryName, { size: 'lg', extraClass: 'fb-gallery-fallback' });
    }
    const srcAttr = ctx.isPrivateGallery
        ? `data-private="${esc(p.images[0].url)}"`
        : `src="${esc(p.images[0].url)}"`;
    return `<img id="detail-main-photo" ${srcAttr} alt="${esc(p.title)}">`;
}

function renderThumbButton(im, idx, isPrivate) {
    const active = idx === 0 ? ' is-active' : '';
    const srcAttr = isPrivate ? `data-private="${esc(im.url)}"` : `src="${esc(im.url)}"`;
    return `<button type="button" class="fb-gallery-thumb${active}" data-photo-idx="${idx}">
        <img ${srcAttr} alt="">
    </button>`;
}

function renderThumbs(p, ctx) {
    if (!ctx.hasImages) return '';
    const items = p.images
        .map((im, idx) => renderThumbButton(im, idx, ctx.isPrivateGallery))
        .join('');
    return `<div class="fb-gallery-thumbs" id="detail-photo-thumbs">${items}</div>`;
}

function renderReembedActions(p, ctx) {
    if (!ctx.canReembed) return '';
    const buttons = p.images
        .filter((i) => !i.hasEmbedding)
        .map((i) => btn(t('post.reembedBtn'), 'reembed', 'secondary', { pid: ctx.pid, iid: i.id }))
        .join('');
    return `<div class="actions">${buttons}</div>`;
}

export function renderGallery(p, ctx) {
    const isFound = p.type === 'FOUND';
    const typeClass = isFound ? 'is-found' : 'is-lost';
    const typeLabel = t(isFound ? 'post.typeFoundUpper' : 'post.typeLostUpper');
    const zoomBtn = ctx.hasImages
        ? `<button type="button" id="detail-zoom-btn" class="fb-gallery-zoom">
               ${icon('maximize2', 'ico-xs', '2')}<span>${esc(t('post.zoom'))}</span>
           </button>`
        : '';
    const navArrows =
        ctx.hasImages && p.images.length > 1
            ? `<button type="button" id="detail-prev-photo" class="fb-gallery-arrow is-prev" aria-label="${esc(t('post.prevPhoto'))}">
                   ${icon('chevronLeft', 'ico-sm', '2.2')}
               </button>
               <button type="button" id="detail-next-photo" class="fb-gallery-arrow is-next" aria-label="${esc(t('post.nextPhoto'))}">
                   ${icon('chevronRight', 'ico-sm', '2.2')}
               </button>`
            : '';
    const counter = ctx.hasImages
        ? `<span id="detail-photo-counter" class="fb-gallery-counter">1 / ${p.images.length}</span>`
        : '';

    return `
        <section class="fb-card">
            <div class="fb-gallery-stage">
                ${renderMainPhoto(p, ctx)}
                <div class="fb-gallery-badges">
                    <span class="fb-pill-type ${typeClass}">${esc(typeLabel)}</span>
                    <span class="fb-pill-status">${esc(names[p.status] || p.status)}</span>
                </div>
                ${zoomBtn}
                ${navArrows}
                ${counter}
            </div>
            ${renderThumbs(p, ctx)}
            ${renderReembedActions(p, ctx)}
        </section>`;
}
