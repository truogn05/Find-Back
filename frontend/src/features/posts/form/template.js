import { esc } from '../../../components/ui.js';
import { categoryIcon, icon } from '../../../components/icons.js';
import { img } from '../../../components/post-card.js';
import { groupedAreaOptions } from '../../../components/ward-picker.js';
import { t, tCategory } from '../../../utils/preferences.js';
import { locationFields } from '../../map/map.js';

const DESC_HINTS = [
    ['postForm.hintColorLabel', 'postForm.hintColorText'],
    ['postForm.hintBrandLabel', 'postForm.hintBrandText'],
    ['postForm.hintMarksLabel', 'postForm.hintMarksText'],
    ['postForm.hintAccLabel', 'postForm.hintAccText'],
];

export function splitVnDateTime(isoOrMs) {
    const ms = isoOrMs ? Date.parse(isoOrMs) : Date.now();
    const validMs = Number.isFinite(ms) ? ms : Date.now();
    const vnIso = new Date(validMs + 7 * 3600000).toISOString();
    return { date: vnIso.slice(0, 10), time: vnIso.slice(11, 16) };
}

function renderTypeSection(ctx) {
    const { isEdit, defaultType, hasReward } = ctx;
    const lostActive = defaultType === 'LOST' ? ' is-active-lost' : '';
    const foundActive = defaultType === 'FOUND' ? ' is-active-found' : '';
    const lostDis = isEdit && defaultType !== 'LOST' ? ' disabled' : '';
    const foundDis = isEdit && defaultType !== 'FOUND' ? ' disabled' : '';
    const rewardHidden = defaultType === 'FOUND' ? ' hidden' : '';
    const rewardActive = hasReward ? ' is-checked' : '';
    const rewardChecked = hasReward ? ' checked' : '';
    const rewardLabel = t(hasReward ? 'postForm.rewardOn' : 'postForm.rewardOff');

    return `<div class="pf-field">
        <label class="pf-label">${esc(t('postForm.typeLabel'))} <span class="pf-req">*</span></label>
        <input type="hidden" name="type" id="pf-type-input" value="${defaultType}">
        <div class="pf-type-grid" data-type-locked="${isEdit ? '1' : '0'}">
            <button type="button" class="pf-type-card${lostActive}" data-type-choice="LOST"${lostDis}>
                <span class="pf-type-ico is-lost">${icon('search', 'ico-md')}</span>
                <span class="pf-type-copy"><strong>${esc(t('postForm.lostTitle'))}</strong><span>${esc(t('postForm.lostDesc'))}</span></span>
            </button>
            <button type="button" class="pf-type-card${foundActive}" data-type-choice="FOUND"${foundDis}>
                <span class="pf-type-ico is-found">${icon('checkSquare', 'ico-md')}</span>
                <span class="pf-type-copy"><strong>${esc(t('postForm.foundTitle'))}</strong><span>${esc(t('postForm.foundDesc'))}</span></span>
            </button>
        </div>
        <label class="pf-reward-card${rewardActive}" id="publish-reward-wrap"${rewardHidden}>
            <span class="pf-reward-left">
                <span class="pf-reward-ico">${icon('gift', 'ico-sm')}</span>
                <span class="pf-reward-copy"><strong>${esc(t('postForm.rewardTitle'))}</strong><span>${esc(t('postForm.rewardDesc'))}</span></span>
            </span>
            <input type="checkbox" name="hasReward" id="pf-reward-check" class="pf-sr-only"${rewardChecked}>
            <span class="pf-reward-pill" id="pf-reward-status">${esc(rewardLabel)}</span>
        </label>
    </div>`;
}

function renderItemInfoCard(ctx) {
    const { p, cats, selectedCategoryId, titleVal, defaultDate, defaultTime } = ctx;
    const catPills = cats
        .map((c) => {
            const act = c.id === selectedCategoryId ? ' is-active' : '';
            return `<button type="button" class="pf-cat-pill${act}" data-cat-id="${esc(c.id)}">${categoryIcon(c.name, 'ico-xs')}<span>${esc(tCategory(c.name))}</span></button>`;
        })
        .join('');
    const hintChips = DESC_HINTS.map(
        ([lk, tk]) =>
            `<button type="button" class="pf-hint-chip" data-append-hint="${esc(t(tk))}">${esc(t(lk))}</button>`
    ).join('');

    return `<section class="pf-card">
        <div class="pf-card-head">
            <span class="pf-step-num">1</span>
            <div><h2>${esc(t('postForm.step1Title'))}</h2><p>${esc(t('postForm.step1Sub'))}</p></div>
        </div>
        ${renderTypeSection(ctx)}
        <div class="pf-field">
            <label class="pf-label">${esc(t('postForm.categoryLabel'))} <span class="pf-req">*</span></label>
            <input type="hidden" name="categoryId" id="pf-category-input" value="${esc(selectedCategoryId)}">
            <div class="pf-cat-grid" id="pf-category-pills">${catPills}</div>
        </div>
        <div class="pf-field">
            <div class="pf-label-row">
                <label class="pf-label" for="pf-title-input">${esc(t('postForm.titleLabel'))} <span class="pf-req">*</span></label>
                <span class="pf-counter" id="pf-title-count">${titleVal.length} / 120</span>
            </div>
            <input id="pf-title-input" name="title" minlength="5" maxlength="120" required value="${esc(titleVal)}" placeholder="${esc(t('postForm.titlePh'))}">
        </div>
        <div class="pf-field">
            <div class="pf-label-row">
                <label class="pf-label" for="pf-desc-input">${esc(t('postForm.descLabel'))} <span class="pf-req">*</span></label>
                <span class="pf-sub-hint">${esc(t('postForm.descSubHint'))}</span>
            </div>
            <textarea id="pf-desc-input" name="description" minlength="10" maxlength="2000" required rows="4" placeholder="${esc(t('postForm.descPh'))}">${esc(p?.description || '')}</textarea>
            <div class="pf-hint-chips">${hintChips}</div>
        </div>
        <div class="pf-row-2">
            <label class="pf-field"><span class="pf-label">${esc(t('postForm.dateLabel'))} <span class="pf-req">*</span></span><input type="date" name="eventDate" id="pf-event-date" required value="${esc(defaultDate)}"></label>
            <label class="pf-field"><span class="pf-label">${esc(t('postForm.timeLabel'))} <span class="pf-req">*</span></span><input type="time" name="eventTime" id="pf-event-time" required value="${esc(defaultTime)}"></label>
        </div>
    </section>`;
}

function renderLocationCard(ctx) {
    const { p, areas, areaName } = ctx;
    const disabledAttr = p?.areaId ? '' : 'disabled';
    return `<section class="pf-card">
        <div class="pf-card-head">
            <span class="pf-step-num">2</span>
            <div><h2>${esc(t('postForm.step2Title'))}</h2><p>${esc(t('postForm.step2Sub'))}</p></div>
        </div>
        <div class="pf-row-2">
            <label class="pf-field">
                <span class="pf-label">${esc(t('postForm.provinceLabel'))} <span class="pf-req">*</span></span>
                <select name="areaId" id="post-area-select" required>${groupedAreaOptions(areas, p?.areaId)}</select>
            </label>
            <div class="pf-field ward-picker">
                <label class="pf-label" for="ward-search">${esc(t('postForm.wardLabel'))}</label>
                <input type="text" id="ward-search" autocomplete="off" placeholder="${esc(t('postForm.wardPh'))}" value="${esc(p?.ward || '')}" ${disabledAttr}>
                <input type="hidden" name="ward" id="ward-value" value="${esc(p?.ward || '')}">
                <div class="ward-picker-list" id="ward-picker-list" hidden role="listbox" aria-label="${esc(t('settings.wardListAria'))}"></div>
            </div>
        </div>
        <label class="pf-field">
            <span class="pf-label">${esc(t('postForm.locationDetailLabel'))}</span>
            <input name="locationDetail" maxlength="160" placeholder="${esc(t('postForm.locationDetailPh'))}" value="${esc(p?.locationDetail || '')}">
        </label>
        ${locationFields(p ? { ...p, areaName } : null)}
    </section>`;
}

function renderImagesCard(p) {
    const existingHtml = p?.images?.length
        ? `<div class="pf-existing-grid" id="pf-existing-grid">${p.images
              .map((i) => `<label class="pf-existing-item">${img(p, i)}<span><input name="keep" type="checkbox" value="${esc(i.id)}" checked> ${esc(t('postForm.keepPhoto'))}</span></label>`)
              .join('')}</div>`
        : '';

    return `<section class="pf-card pf-aside-card">
        <div class="pf-aside-head">
            <h2>${icon('image', 'ico-sm')}<span>${esc(t('postForm.imagesTitle'))}</span></h2>
            <span class="pf-count-pill" id="pf-photo-count">${esc(t('postForm.photoCount', { count: 0, max: 3 }))}</span>
        </div>
        ${existingHtml}
        <label class="pf-dropzone" id="pf-dropzone">
            <span class="pf-dropzone-ico">${icon('camera', 'ico-md')}</span>
            <strong>${esc(t('postForm.dropzoneTitle'))}</strong>
            <small>${esc(t('postForm.dropzoneHint'))}</small>
            <input name="images" id="pf-images-input" type="file" accept="image/jpeg,image/png,image/webp" multiple>
        </label>
        <div class="pf-preview-grid" id="pf-image-previews" hidden></div>
        <div class="pf-ai-box">
            <label class="pf-check-row"><input type="checkbox" name="useAI" checked><span>${esc(t('postForm.useAiLabel'))}</span></label>
            <p class="pf-photo-hint" id="pf-photo-hint"></p>
            <p class="pf-ai-progress" id="ai-progress"></p>
        </div>
    </section>`;
}

function renderContactAndPublishAside(ctx) {
    const { isEdit, initContactName, initContactPhone, initContactNote, initHideContact } = ctx;
    const hideClass = initHideContact ? ' is-hidden-contact' : '';
    const hideChecked = initHideContact ? ' checked' : '';
    const submitStack = isEdit
        ? `<div class="pf-btn-row-2"><button type="submit" class="pf-submit-btn">${icon('send', 'ico-sm')}<span>${esc(t('common.save'))}</span></button><button type="button" class="pf-cancel-btn" id="post-cancel-btn">${esc(t('common.cancel'))}</button></div><button type="button" class="pf-delete-btn is-full" id="post-delete-btn">${icon('trash', 'ico-sm', '1.9')}<span>${esc(t('postForm.deleteBtn'))}</span></button>`
        : `<button type="submit" class="pf-submit-btn">${icon('send', 'ico-sm')}<span>${esc(t('postForm.submitNew'))}</span></button><div class="pf-btn-row-2"><button type="button" class="pf-draft-btn" id="post-save-draft-btn">${esc(t('postForm.saveDraft'))}</button><button type="button" class="pf-cancel-btn" id="post-cancel-btn">${esc(t('common.cancel'))}</button></div>`;

    return `<aside class="pf-aside">
        ${renderImagesCard(ctx.p)}
        <section class="pf-card pf-aside-card">
            <div class="pf-aside-head-stack">
                <h2>${icon('phone', 'ico-sm')}<span>${esc(t('postForm.contactTitle'))}</span></h2>
                <p>${esc(t('postForm.contactSub'))}</p>
            </div>
            <div class="pf-contact-fields${hideClass}" id="publish-contact-fields">
                <label class="pf-field"><span class="pf-label">${esc(t('postForm.contactNameLabel'))}</span><input name="contactName" maxlength="80" value="${esc(initContactName)}" placeholder="${esc(t('postForm.contactNamePh'))}"></label>
                <label class="pf-field"><span class="pf-label">${esc(t('postForm.contactPhoneLabel'))}</span><input name="contactPhone" type="tel" maxlength="30" value="${esc(initContactPhone)}" placeholder="${esc(t('postForm.contactPhonePh'))}"></label>
                <label class="pf-field"><span class="pf-label">${esc(t('postForm.contactNoteLabel'))}</span><input name="contactNote" maxlength="160" value="${esc(initContactNote)}" placeholder="${esc(t('postForm.contactNotePh'))}"></label>
            </div>
            <label class="pf-check-row pf-hide-contact-row">
                <input type="checkbox" name="hideContact" id="post-hide-contact"${hideChecked}>
                <span>${esc(t('postForm.hideContactLabel'))}</span>
            </label>
        </section>
        <section class="pf-card pf-aside-card pf-publish-card">
            <div class="pf-progress-wrap">
                <div class="pf-progress-head"><strong>${esc(t('postForm.progressTitle'))}</strong><span id="pf-progress-pct">15%</span></div>
                <div class="pf-progress-track"><div class="pf-progress-fill pf-progress-initial" id="pf-progress-bar"></div></div>
                <p class="pf-progress-hint" id="pf-progress-hint">${esc(t('postForm.progressHintInit'))}</p>
            </div>
            <div class="pf-submit-stack">
                ${submitStack}
            </div>
        </section>
    </aside>`;
}

export function renderPostFormMarkup(ctx) {
    const { p, isEdit } = ctx;
    const title = t(isEdit ? 'postForm.titleEdit' : 'postForm.titleNew');
    return `<div class="pf-page">
        <div class="pf-page-head">
            <span class="pf-badge"><span class="pf-badge-dot"></span>${esc(t(isEdit ? 'postForm.badgeEdit' : 'postForm.badgeNew'))}</span>
            <h1>${esc(title)}</h1>
            <p>${esc(t('postForm.subtitle'))}</p>
        </div>
        <form class="pf-grid" data-form="post" data-id="${p?.id || ''}" data-version="${p?.version || ''}" data-edit="${isEdit ? '1' : '0'}">
            <div class="pf-main">
                <div class="pf-notice" role="note">
                    <div class="pf-notice-ico">${icon('alertTriangle', 'ico-sm')}</div>
                    <div><strong>${esc(t('postForm.privacyTitle'))}</strong><p>${esc(t('postForm.privacyDesc'))}</p></div>
                </div>
                ${renderItemInfoCard(ctx)}
                ${renderLocationCard(ctx)}
            </div>
            ${renderContactAndPublishAside(ctx)}
        </form>
    </div>`;
}
