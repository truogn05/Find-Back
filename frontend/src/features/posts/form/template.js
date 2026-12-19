import { esc } from '../../../components/ui.js';
import { categoryIcon, icon } from '../../../components/icons.js';
import { img } from '../../../components/post-card.js';
import { groupedAreaOptions } from '../../../components/ward-picker.js';
import { locationFields } from '../../map/map.js';

const DESC_HINTS = [
    { label: '+ Màu sắc', text: 'Màu sắc: ' },
    { label: '+ Nhãn hiệu', text: 'Nhãn hiệu / dòng máy: ' },
    { label: '+ Dấu hiệu ngoài', text: 'Dấu hiệu bên ngoài: ' },
    { label: '+ Phụ kiện', text: 'Phụ kiện đi kèm: ' },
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
    const rewardLabel = hasReward ? 'Có hậu tạ' : 'Không hậu tạ';

    return `<div class="pf-field">
        <label class="pf-label">Loại tin đăng <span class="pf-req">*</span></label>
        <input type="hidden" name="type" id="pf-type-input" value="${defaultType}">
        <div class="pf-type-grid" data-type-locked="${isEdit ? '1' : '0'}">
            <button type="button" class="pf-type-card${lostActive}" data-type-choice="LOST"${lostDis}>
                <span class="pf-type-ico is-lost">${icon('search', 'ico-md')}</span>
                <span class="pf-type-copy">
                    <strong>Tôi bị mất đồ</strong>
                    <span>Đăng tin tìm kiếm tài sản, giấy tờ hoặc thú cưng thất lạc</span>
                </span>
            </button>
            <button type="button" class="pf-type-card${foundActive}" data-type-choice="FOUND"${foundDis}>
                <span class="pf-type-ico is-found">${icon('checkSquare', 'ico-md')}</span>
                <span class="pf-type-copy">
                    <strong>Tôi nhặt được đồ</strong>
                    <span>Chia sẻ để giúp chủ nhân sớm nhận lại món đồ</span>
                </span>
            </button>
        </div>
        <label class="pf-reward-card${rewardActive}" id="publish-reward-wrap"${rewardHidden}>
            <span class="pf-reward-left">
                <span class="pf-reward-ico">${icon('gift', 'ico-sm')}</span>
                <span class="pf-reward-copy">
                    <strong>Hậu tạ cho người tìm thấy?</strong>
                    <span>Hiển thị nhãn Hậu tạ nổi bật trên thẻ bài đăng</span>
                </span>
            </span>
            <input type="checkbox" name="hasReward" id="pf-reward-check" class="pf-sr-only"${rewardChecked}>
            <span class="pf-reward-pill" id="pf-reward-status">${rewardLabel}</span>
        </label>
    </div>`;
}

function renderItemInfoCard(ctx) {
    const { p, cats, selectedCategoryId, titleVal, defaultDate, defaultTime } = ctx;
    const catPills = cats
        .map((c) => {
            const act = c.id === selectedCategoryId ? ' is-active' : '';
            return `<button type="button" class="pf-cat-pill${act}" data-cat-id="${esc(c.id)}">${categoryIcon(c.name, 'ico-xs')}<span>${esc(c.name)}</span></button>`;
        })
        .join('');
    const hintChips = DESC_HINTS.map(
        (h) =>
            `<button type="button" class="pf-hint-chip" data-append-hint="${esc(h.text)}">${esc(h.label)}</button>`
    ).join('');

    return `<section class="pf-card">
        <div class="pf-card-head">
            <span class="pf-step-num">1</span>
            <div><h2>Thông tin đồ vật</h2><p>Chọn loại tin, danh mục và mô tả ngắn gọn dễ tìm kiếm</p></div>
        </div>
        ${renderTypeSection(ctx)}
        <div class="pf-field">
            <label class="pf-label">Danh mục <span class="pf-req">*</span></label>
            <input type="hidden" name="categoryId" id="pf-category-input" value="${esc(selectedCategoryId)}">
            <div class="pf-cat-grid" id="pf-category-pills">${catPills}</div>
        </div>
        <div class="pf-field">
            <div class="pf-label-row">
                <label class="pf-label" for="pf-title-input">Tiêu đề tin đăng <span class="pf-req">*</span></label>
                <span class="pf-counter" id="pf-title-count">${titleVal.length} / 120</span>
            </div>
            <input id="pf-title-input" name="title" minlength="5" maxlength="120" required value="${esc(titleVal)}" placeholder="Thêm Tiêu đề cho bài đăng">
        </div>
        <div class="pf-field">
            <div class="pf-label-row">
                <label class="pf-label" for="pf-desc-input">Mô tả chi tiết <span class="pf-req">*</span></label>
                <span class="pf-sub-hint">Bấm gợi ý bên dưới để thêm nhanh</span>
            </div>
            <textarea id="pf-desc-input" name="description" minlength="10" maxlength="2000" required rows="4" placeholder="Màu sắc, nhãn hiệu, thời điểm rơi, tình trạng trầy xước hoặc phụ kiện đi kèm...">${esc(p?.description || '')}</textarea>
            <div class="pf-hint-chips">${hintChips}</div>
        </div>
        <div class="pf-row-2">
            <label class="pf-field"><span class="pf-label">Ngày<span class="pf-req">*</span></span><input type="date" name="eventDate" id="pf-event-date" required value="${esc(defaultDate)}"></label>
            <label class="pf-field"><span class="pf-label">Giờ <span class="pf-req">*</span></span><input type="time" name="eventTime" id="pf-event-time" required value="${esc(defaultTime)}"></label>
        </div>
    </section>`;
}

function renderLocationCard(ctx) {
    const { p, areas, areaName } = ctx;
    const disabledAttr = p?.areaId ? '' : 'disabled';
    return `<section class="pf-card">
        <div class="pf-card-head">
            <span class="pf-step-num">2</span>
            <div><h2>Địa điểm & Vị trí</h2><p>Chọn Tỉnh/Thành phố và Xã/Phường</p></div>
        </div>
        <div class="pf-row-2">
            <label class="pf-field">
                <span class="pf-label">Tỉnh / Thành phố <span class="pf-req">*</span></span>
                <select name="areaId" id="post-area-select" required>${groupedAreaOptions(areas, p?.areaId)}</select>
            </label>
            <div class="pf-field ward-picker">
                <label class="pf-label" for="ward-search">Xã / Phường</label>
                <input type="text" id="ward-search" autocomplete="off" placeholder="Chọn Tỉnh/Thành trước, sau đó gõ để tìm…" value="${esc(p?.ward || '')}" ${disabledAttr}>
                <input type="hidden" name="ward" id="ward-value" value="${esc(p?.ward || '')}">
                <div class="ward-picker-list" id="ward-picker-list" hidden role="listbox" aria-label="Danh sách xã phường"></div>
            </div>
        </div>
        <label class="pf-field">
            <span class="pf-label">Địa chỉ chi tiết (tùy chọn)</span>
            <input name="locationDetail" maxlength="160" placeholder="Nhập địa chỉ chi tiết " value="${esc(p?.locationDetail || '')}">
        </label>
        ${locationFields(p ? { ...p, areaName } : null)}
    </section>`;
}

function renderImagesCard(p) {
    const existingHtml = p?.images?.length
        ? `<div class="pf-existing-grid" id="pf-existing-grid">${p.images
              .map(
                  (i) =>
                      `<label class="pf-existing-item">${img(p, i)}<span><input name="keep" type="checkbox" value="${esc(i.id)}" checked> Giữ ảnh</span></label>`
              )
              .join('')}</div>`
        : '';

    return `<section class="pf-card pf-aside-card">
        <div class="pf-aside-head">
            <h2>${icon('image', 'ico-sm')}<span>Hình ảnh đồ vật (AI hỗ trợ)</span></h2>
            <span class="pf-count-pill" id="pf-photo-count">0 / 3 ảnh</span>
        </div>
        ${existingHtml}
        <label class="pf-dropzone" id="pf-dropzone">
            <span class="pf-dropzone-ico">${icon('camera', 'ico-md')}</span>
            <strong>Chọn hoặc kéo thả ảnh vào đây</strong>
            <small>Tối đa 3 ảnh · 5MB/ảnh · JPEG, PNG, WebP</small>
            <input name="images" id="pf-images-input" type="file" accept="image/jpeg,image/png,image/webp" multiple>
        </label>
        <div class="pf-preview-grid" id="pf-image-previews" hidden></div>
        <div class="pf-ai-box">
            <label class="pf-check-row"><input type="checkbox" name="useAI" checked><span>Trích xuất đặc trưng hình ảnh bằng AI</span></label>
            <p class="pf-photo-hint" id="pf-photo-hint"></p>
            <p class="pf-ai-progress" id="ai-progress"></p>
        </div>
    </section>`;
}

function renderContactAndPublishAside(ctx) {
    const { isEdit, initContactName, initContactPhone, initContactNote, initHideContact } = ctx;
    const hideClass = initHideContact ? ' is-hidden-contact' : '';
    const hideChecked = initHideContact ? ' checked' : '';
    const submitActions = isEdit
        ? '<button type="button" class="pf-cancel-btn is-full" id="post-cancel-btn">Hủy</button>'
        : '<div class="pf-btn-row-2"><button type="button" class="pf-draft-btn" id="post-save-draft-btn">Lưu bản nháp</button><button type="button" class="pf-cancel-btn" id="post-cancel-btn">Hủy</button></div>';

    return `<aside class="pf-aside">
        ${renderImagesCard(ctx.p)}
        <section class="pf-card pf-aside-card">
            <div class="pf-aside-head-stack">
                <h2>${icon('phone', 'ico-sm')}<span>Thông tin liên hệ</span></h2>
                <p>Tự điền sẵn từ hồ sơ cá nhân. Bạn có thể chỉnh sửa riêng cho tin này.</p>
            </div>
            <div class="pf-contact-fields${hideClass}" id="publish-contact-fields">
                <label class="pf-field"><span class="pf-label">Tên liên hệ</span><input name="contactName" maxlength="80" value="${esc(initContactName)}" placeholder="Họ tên hoặc biệt danh"></label>
                <label class="pf-field"><span class="pf-label">Số điện thoại</span><input name="contactPhone" type="tel" maxlength="30" value="${esc(initContactPhone)}" placeholder="Nhập số điện thoại"></label>
                <label class="pf-field"><span class="pf-label">Email / Zalo / Liên hệ khác</span><input name="contactNote" maxlength="160" value="${esc(initContactNote)}" placeholder="Nhập email, SĐT hoặc thông tin liên hệ khác"></label>
            </div>
            <label class="pf-check-row pf-hide-contact-row">
                <input type="checkbox" name="hideContact" id="post-hide-contact"${hideChecked}>
                <span>Ẩn thông tin liên hệ trên bài đăng (chỉ nhắn qua FindBack)</span>
            </label>
        </section>
        <section class="pf-card pf-aside-card pf-publish-card">
            <div class="pf-progress-wrap">
                <div class="pf-progress-head"><strong>Mức độ hoàn thiện tin</strong><span id="pf-progress-pct">15%</span></div>
                <div class="pf-progress-track"><div class="pf-progress-fill pf-progress-initial" id="pf-progress-bar"></div></div>
                <p class="pf-progress-hint" id="pf-progress-hint">Điền tiêu đề, mô tả và chọn khu vực để tăng tốc độ tìm lại đồ.</p>
            </div>
            <div class="pf-submit-stack">
                <button type="submit" class="pf-submit-btn">${icon('send', 'ico-sm')}<span>${isEdit ? 'Cập nhật tin' : 'Đăng tin ngay'}</span></button>
                ${submitActions}
            </div>
        </section>
    </aside>`;
}

export function renderPostFormMarkup(ctx) {
    const { p, isEdit } = ctx;
    return `<div class="pf-page">
        <div class="pf-page-head">
            <span class="pf-badge"><span class="pf-badge-dot"></span>${isEdit ? 'Chỉnh sửa bài đăng' : 'Tạo tin mới'}</span>
            <h1>${isEdit ? 'Chỉnh sửa bài đăng' : 'Đăng tin mới'}</h1>
            <p>Mô tả rõ đặc điểm và khu vực để nhanh chóng tìm kiếm.</p>
        </div>
        <form class="pf-grid" data-form="post" data-id="${p?.id || ''}" data-version="${p?.version || ''}" data-edit="${isEdit ? '1' : '0'}">
            <div class="pf-main">
                <div class="pf-notice" role="note">
                    <div class="pf-notice-ico">${icon('alertTriangle', 'ico-sm')}</div>
                    <div><strong>Lưu ý bảo mật thông tin</strong><p>Không đưa số CCCD, mã bảo mật thẻ ngân hàng hoặc dấu hiệu bí mật vào mô tả công khai.</p></div>
                </div>
                ${renderItemInfoCard(ctx)}
                ${renderLocationCard(ctx)}
            </div>
            ${renderContactAndPublishAside(ctx)}
        </form>
    </div>`;
}
