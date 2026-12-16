import { get, user } from '../../services/api.js';
import { esc } from '../../components/ui.js';
import { categoryIcon, icon } from '../../components/icons.js';
import { img } from '../../components/post-card.js';
import { catalogs } from './catalogs.js';
import { locationFields } from '../map/map.js';

const DESC_HINTS = [
    { label: '+ Màu sắc', text: 'Màu sắc: ' },
    { label: '+ Nhãn hiệu', text: 'Nhãn hiệu / dòng máy: ' },
    { label: '+ Dấu hiệu ngoài', text: 'Dấu hiệu bên ngoài: ' },
    { label: '+ Phụ kiện', text: 'Phụ kiện đi kèm: ' },
];

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_IMAGES = 3;

function groupedAreaOptions(areas, selectedId) {
    const zones = ['Miền Bắc', 'Miền Trung', 'Miền Nam'];
    const byZone = new Map(zones.map((z) => [z, []]));
    const other = [];
    for (const a of areas) {
        if (byZone.has(a.zone)) byZone.get(a.zone).push(a);
        else other.push(a);
    }
    let html = '<option value="">Chọn Tỉnh / Thành phố</option>';
    for (const z of zones) {
        const list = byZone.get(z);
        if (!list.length) continue;
        html += `<optgroup label="${esc(z)}">${list
            .map(
                (a) =>
                    `<option value="${esc(a.id)}"${a.id === selectedId ? ' selected' : ''}>${esc(a.name)}</option>`
            )
            .join('')}</optgroup>`;
    }
    if (other.length) {
        html += other
            .map(
                (a) =>
                    `<option value="${esc(a.id)}"${a.id === selectedId ? ' selected' : ''}>${esc(a.name)}</option>`
            )
            .join('');
    }
    return html;
}

function splitVnDateTime(isoOrMs) {
    const ms = isoOrMs ? Date.parse(isoOrMs) : Date.now();
    const validMs = Number.isFinite(ms) ? ms : Date.now();
    const vnIso = new Date(validMs + 7 * 3600000).toISOString();
    return {
        date: vnIso.slice(0, 10),
        time: vnIso.slice(11, 16),
    };
}

export async function postForm(pid) {
    const [cats, areas] = await catalogs();
    const p = pid ? await get('/posts/' + pid) : null;
    const isEdit = Boolean(p);
    const defaultType =
        p?.type ||
        (new URLSearchParams(location.search).get('type') === 'FOUND' ? 'FOUND' : 'LOST');
    const selectedCategoryId = p?.categoryId || '';
    const { date: defaultDate, time: defaultTime } = splitVnDateTime(p?.eventAt);

    const initContactName = p ? p.contactName || '' : user?.displayName || '';
    const initContactPhone = p ? p.contactPhone || '' : user?.phone || '';
    const initContactNote = p ? p.contactNote || '' : user?.email || '';
    const initHideContact = Boolean(p?.hideContact);
    const hasReward = defaultType === 'LOST' && Boolean(p?.hasReward);
    const titleVal = p?.title || '';
    const areaName = p ? areas.find((a) => a.id === p.areaId)?.name || '' : '';

    return `<div class="pf-page">
        <div class="pf-page-head">
            <span class="pf-badge">
                <span class="pf-badge-dot"></span>
                ${isEdit ? 'Chỉnh sửa bài đăng' : 'Tạo tin mới'}
            </span>
            <h1>${isEdit ? 'Chỉnh sửa bài đăng' : 'Đăng tin mới'}</h1>
            <p>Mô tả rõ đặc điểm và khu vực để nhanh chóng tìm kiếm.</p>
        </div>

        <form class="pf-grid" data-form="post" data-id="${p?.id || ''}" data-version="${p?.version || ''}" data-edit="${isEdit ? '1' : '0'}">
            <div class="pf-main">
                <div class="pf-notice" role="note">
                    <div class="pf-notice-ico">${icon('alertTriangle', 'ico-sm')}</div>
                    <div>
                        <strong>Lưu ý bảo mật thông tin</strong>
                        <p>Không đưa số CCCD, mã bảo mật thẻ ngân hàng hoặc dấu hiệu bí mật vào mô tả công khai.</p>
                    </div>
                </div>

                <section class="pf-card">
                    <div class="pf-card-head">
                        <span class="pf-step-num">1</span>
                        <div>
                            <h2>Thông tin đồ vật</h2>
                            <p>Chọn loại tin, danh mục và mô tả ngắn gọn dễ tìm kiếm</p>
                        </div>
                    </div>

                    <div class="pf-field">
                        <label class="pf-label">Loại tin đăng <span class="pf-req">*</span></label>
                        <input type="hidden" name="type" id="pf-type-input" value="${defaultType}">
                        <div class="pf-type-grid" data-type-locked="${isEdit ? '1' : '0'}">
                            <button type="button" class="pf-type-card${defaultType === 'LOST' ? ' is-active-lost' : ''}" data-type-choice="LOST"${isEdit && defaultType !== 'LOST' ? ' disabled' : ''}>
                                <span class="pf-type-ico is-lost">${icon('search', 'ico-md')}</span>
                                <span class="pf-type-copy">
                                    <strong>Tôi bị mất đồ</strong>
                                    <span>Đăng tin tìm kiếm tài sản, giấy tờ hoặc thú cưng thất lạc</span>
                                </span>
                            </button>

                            <button type="button" class="pf-type-card${defaultType === 'FOUND' ? ' is-active-found' : ''}" data-type-choice="FOUND"${isEdit && defaultType !== 'FOUND' ? ' disabled' : ''}>
                                <span class="pf-type-ico is-found">${icon('checkSquare', 'ico-md')}</span>
                                <span class="pf-type-copy">
                                    <strong>Tôi nhặt được đồ</strong>
                                    <span>Chia sẻ để giúp chủ nhân sớm nhận lại món đồ</span>
                                </span>
                            </button>
                        </div>

                        <label class="pf-reward-card${hasReward ? ' is-checked' : ''}" id="publish-reward-wrap"${defaultType === 'FOUND' ? ' hidden' : ''}>
                            <span class="pf-reward-left">
                                <span class="pf-reward-ico">${icon('gift', 'ico-sm')}</span>
                                <span class="pf-reward-copy">
                                    <strong>Hậu tạ cho người tìm thấy?</strong>
                                    <span>Hiển thị nhãn Hậu tạ nổi bật trên thẻ bài đăng</span>
                                </span>
                            </span>
                            <input type="checkbox" name="hasReward" id="pf-reward-check" class="pf-sr-only"${hasReward ? ' checked' : ''}>
                            <span class="pf-reward-pill" id="pf-reward-status">${hasReward ? 'Có hậu tạ' : 'Không hậu tạ'}</span>
                        </label>
                    </div>

                    <div class="pf-field">
                        <label class="pf-label">Danh mục <span class="pf-req">*</span></label>
                        <input type="hidden" name="categoryId" id="pf-category-input" value="${esc(selectedCategoryId)}">
                        <div class="pf-cat-grid" id="pf-category-pills">
                            ${cats
                                .map(
                                    (c) =>
                                        `<button type="button" class="pf-cat-pill${c.id === selectedCategoryId ? ' is-active' : ''}" data-cat-id="${esc(c.id)}">${categoryIcon(c.name, 'ico-xs')}<span>${esc(c.name)}</span></button>`
                                )
                                .join('')}
                        </div>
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
                        <div class="pf-hint-chips">
                            ${DESC_HINTS.map(
                                (h) =>
                                    `<button type="button" class="pf-hint-chip" data-append-hint="${esc(h.text)}">${esc(h.label)}</button>`
                            ).join('')}
                        </div>
                    </div>

                    <div class="pf-row-2">
                        <label class="pf-field">
                            <span class="pf-label">Ngày<span class="pf-req">*</span></span>
                            <input type="date" name="eventDate" id="pf-event-date" required value="${esc(defaultDate)}">
                        </label>
                        <label class="pf-field">
                            <span class="pf-label">Giờ <span class="pf-req">*</span></span>
                            <input type="time" name="eventTime" id="pf-event-time" required value="${esc(defaultTime)}">
                        </label>
                    </div>
                </section>

                <section class="pf-card">
                    <div class="pf-card-head">
                        <span class="pf-step-num">2</span>
                        <div>
                            <h2>Địa điểm & Vị trí</h2>
                            <p>Chọn Tỉnh/Thành phố và Xã/Phường</p>
                        </div>
                    </div>

                    <div class="pf-row-2">
                        <label class="pf-field">
                            <span class="pf-label">Tỉnh / Thành phố <span class="pf-req">*</span></span>
                            <select name="areaId" id="post-area-select" required>${groupedAreaOptions(areas, p?.areaId)}</select>
                        </label>

                        <div class="pf-field ward-picker">
                            <label class="pf-label" for="ward-search">Xã / Phường</label>
                            <input type="text" id="ward-search" autocomplete="off" placeholder="Chọn Tỉnh/Thành trước, sau đó gõ để tìm…" value="${esc(p?.ward || '')}" ${p?.areaId ? '' : 'disabled'}>
                            <input type="hidden" name="ward" id="ward-value" value="${esc(p?.ward || '')}">
                            <div class="ward-picker-list" id="ward-picker-list" hidden role="listbox" aria-label="Danh sách xã phường"></div>
                        </div>
                    </div>

                    <label class="pf-field">
                        <span class="pf-label">Địa chỉ chi tiết (tùy chọn)</span>
                        <input name="locationDetail" maxlength="160" placeholder="Nhập địa chỉ chi tiết " value="${esc(p?.locationDetail || '')}">
                    </label>

                    ${locationFields(p ? { ...p, areaName } : null)}
                </section>
            </div>

            <aside class="pf-aside">
                <section class="pf-card pf-aside-card">
                    <div class="pf-aside-head">
                        <h2>${icon('image', 'ico-sm')}<span>Hình ảnh đồ vật (AI hỗ trợ)</span></h2>
                        <span class="pf-count-pill" id="pf-photo-count">0 / 3 ảnh</span>
                    </div>

                    ${
                        p?.images?.length
                            ? `<div class="pf-existing-grid" id="pf-existing-grid">${p.images
                                  .map(
                                      (i) =>
                                          `<label class="pf-existing-item">${img(p, i)}<span><input name="keep" type="checkbox" value="${esc(i.id)}" checked> Giữ ảnh</span></label>`
                                  )
                                  .join('')}</div>`
                            : ''
                    }

                    <label class="pf-dropzone" id="pf-dropzone">
                        <span class="pf-dropzone-ico">${icon('camera', 'ico-md')}</span>
                        <strong>Chọn hoặc kéo thả ảnh vào đây</strong>
                        <small>Tối đa 3 ảnh · 5MB/ảnh · JPEG, PNG, WebP</small>
                        <input name="images" id="pf-images-input" type="file" accept="image/jpeg,image/png,image/webp" multiple>
                    </label>

                    <div class="pf-preview-grid" id="pf-image-previews" hidden></div>

                    <div class="pf-ai-box">
                        <label class="pf-check-row">
                            <input type="checkbox" name="useAI" checked>
                            <span>Trích xuất đặc trưng hình ảnh bằng AI</span>
                        </label>
                        <p class="pf-photo-hint" id="pf-photo-hint"></p>
                        <p class="pf-ai-progress" id="ai-progress"></p>
                    </div>
                </section>

                <section class="pf-card pf-aside-card">
                    <div class="pf-aside-head-stack">
                        <h2>${icon('phone', 'ico-sm')}<span>Thông tin liên hệ</span></h2>
                        <p>Tự điền sẵn từ hồ sơ cá nhân. Bạn có thể chỉnh sửa riêng cho tin này.</p>
                    </div>

                    <div class="pf-contact-fields${initHideContact ? ' is-hidden-contact' : ''}" id="publish-contact-fields">
                        <label class="pf-field">
                            <span class="pf-label">Tên liên hệ</span>
                            <input name="contactName" maxlength="80" value="${esc(initContactName)}" placeholder="Họ tên hoặc biệt danh">
                        </label>
                        <label class="pf-field">
                            <span class="pf-label">Số điện thoại</span>
                            <input name="contactPhone" type="tel" maxlength="30" value="${esc(initContactPhone)}" placeholder="Nhập số điện thoại">
                        </label>
                        <label class="pf-field">
                            <span class="pf-label">Email / Zalo / Liên hệ khác</span>
                            <input name="contactNote" maxlength="160" value="${esc(initContactNote)}" placeholder="Nhập email, SĐT hoặc thông tin liên hệ khác">
                        </label>
                    </div>

                    <label class="pf-check-row pf-hide-contact-row">
                        <input type="checkbox" name="hideContact" id="post-hide-contact"${initHideContact ? ' checked' : ''}>
                        <span>Ẩn thông tin liên hệ trên bài đăng (chỉ nhắn qua FindBack)</span>
                    </label>
                </section>

                <section class="pf-card pf-aside-card pf-publish-card">
                    <div class="pf-progress-wrap">
                        <div class="pf-progress-head">
                            <strong>Mức độ hoàn thiện tin</strong>
                            <span id="pf-progress-pct">15%</span>
                        </div>
                        <div class="pf-progress-track">
                            <div class="pf-progress-fill" id="pf-progress-bar" style="width:15%"></div>
                        </div>
                        <p class="pf-progress-hint" id="pf-progress-hint">Điền tiêu đề, mô tả và chọn khu vực để tăng tốc độ tìm lại đồ.</p>
                    </div>

                    <div class="pf-submit-stack">
                        <button type="submit" class="pf-submit-btn">
                            ${icon('send', 'ico-sm')}
                            <span>${isEdit ? 'Cập nhật tin' : 'Đăng tin ngay'}</span>
                        </button>
                        ${
                            isEdit
                                ? '<button type="button" class="pf-cancel-btn is-full" id="post-cancel-btn">Hủy</button>'
                                : `<div class="pf-btn-row-2">
                                    <button type="button" class="pf-draft-btn" id="post-save-draft-btn">Lưu bản nháp</button>
                                    <button type="button" class="pf-cancel-btn" id="post-cancel-btn">Hủy</button>
                                   </div>`
                        }
                    </div>
                </section>
            </aside>
        </form>
    </div>`;
}

export function mountPostForm(root) {
    const form = root.querySelector('[data-form="post"]');
    const areaSelect = root.querySelector('#post-area-select');
    const searchInput = root.querySelector('#ward-search');
    const hiddenWardInput = root.querySelector('#ward-value');
    const listEl = root.querySelector('#ward-picker-list');
    if (!form || !areaSelect || !searchInput || !hiddenWardInput || !listEl) return () => {};

    const ac = new AbortController();
    const { signal } = ac;
    let wards = [];
    let selectedFiles = [];
    let previewUrls = [];

    const typeInput = form.querySelector('#pf-type-input');
    const typeCardsWrap = form.querySelector('.pf-type-grid');
    const typeButtons = [...form.querySelectorAll('[data-type-choice]')];
    const rewardWrap = form.querySelector('#publish-reward-wrap');
    const rewardInput = form.querySelector('#pf-reward-check');
    const rewardStatus = form.querySelector('#pf-reward-status');
    const categoryInput = form.querySelector('#pf-category-input');
    const catButtons = [...form.querySelectorAll('[data-cat-id]')];
    const titleInput = form.querySelector('#pf-title-input');
    const titleCount = form.querySelector('#pf-title-count');
    const descInput = form.querySelector('#pf-desc-input');
    const hideContactCheck = form.querySelector('#post-hide-contact');
    const contactFields = form.querySelector('#publish-contact-fields');
    const mapAreaLabel = form.querySelector('#pf-map-area-label');
    const latInput = form.querySelector('[name=lat]');
    const lngInput = form.querySelector('[name=lng]');

    const dropzone = form.querySelector('#pf-dropzone');
    const fileInput = form.querySelector('#pf-images-input');
    const previewGrid = form.querySelector('#pf-image-previews');
    const photoCountEl = form.querySelector('#pf-photo-count');
    const photoHintEl = form.querySelector('#pf-photo-hint');
    const keepChecks = [...form.querySelectorAll('input[name="keep"]')];

    const progressPct = form.querySelector('#pf-progress-pct');
    const progressBar = form.querySelector('#pf-progress-bar');
    const progressHint = form.querySelector('#pf-progress-hint');

    const revokePreviewUrls = () => {
        for (const u of previewUrls) URL.revokeObjectURL(u);
        previewUrls = [];
    };

    const getKeptExistingCount = () => keepChecks.filter((c) => c.checked).length;

    const getSelectedProvinceName = () => {
        const opt = areaSelect.selectedOptions?.[0];
        return opt && areaSelect.value ? opt.textContent.trim() : '';
    };

    const syncAreaPreviewLabel = () => {
        if (!mapAreaLabel) return;
        const prov = getSelectedProvinceName();
        const ward = hiddenWardInput.value.trim();
        const text = [ward, prov].filter(Boolean).join(', ');
        mapAreaLabel.textContent = text || 'Chọn Tỉnh / Thành phố trước để mở bản đồ';
    };

    const syncRewardVisual = () => {
        const active = Boolean(rewardInput?.checked);
        rewardWrap?.classList.toggle('is-checked', active);
        if (rewardStatus) {
            rewardStatus.textContent = active ? 'Có hậu tạ' : 'Không hậu tạ';
        }
    };

    const syncTypeAndReward = () => {
        const typeVal = typeInput?.value === 'FOUND' ? 'FOUND' : 'LOST';
        for (const btn of typeButtons) {
            const choice = btn.dataset.typeChoice;
            btn.classList.toggle('is-active-lost', choice === 'LOST' && typeVal === 'LOST');
            btn.classList.toggle('is-active-found', choice === 'FOUND' && typeVal === 'FOUND');
        }
        if (typeVal === 'FOUND' && searchInput.value.trim() === 'Không rõ' && !hiddenWardInput.value) {
            searchInput.value = '';
        }
        if (rewardWrap) {
            const isFound = typeVal === 'FOUND';
            rewardWrap.hidden = isFound;
            if (isFound && rewardInput) rewardInput.checked = false;
            syncRewardVisual();
        }
        if (photoHintEl) {
            photoHintEl.classList.toggle('is-required', typeVal === 'FOUND');
            photoHintEl.textContent =
                typeVal === 'FOUND'
                    ? 'Bắt buộc có ít nhất 1 ảnh chụp món đồ nhặt được.'
                    : 'Khuyên dùng ít nhất 1 ảnh rõ đồ vật để AI tự động tìm đối ứng.';
        }
        root.__refreshPinAppearance?.();
    };

    const syncCategoryPills = () => {
        const val = categoryInput?.value || '';
        for (const btn of catButtons) {
            btn.classList.toggle('is-active', btn.dataset.catId === val);
        }
    };

    const syncContactFields = () => {
        if (contactFields && hideContactCheck) {
            contactFields.classList.toggle('is-hidden-contact', hideContactCheck.checked);
        }
    };

    const syncPhotoMetaAndProgress = () => {
        const totalPhotos = Math.min(MAX_IMAGES, getKeptExistingCount() + selectedFiles.length);
        if (photoCountEl) photoCountEl.textContent = `${totalPhotos} / ${MAX_IMAGES} ảnh`;
        if (titleCount && titleInput) titleCount.textContent = `${titleInput.value.length} / 120`;

        let score = 15;
        if (categoryInput?.value) score += 15;
        if ((titleInput?.value.trim().length || 0) >= 5) score += 20;
        if ((descInput?.value.trim().length || 0) >= 15) score += 15;
        if (areaSelect.value) score += hiddenWardInput.value.trim() ? 15 : 10;
        if (latInput?.value && lngInput?.value) score += 10;
        if (totalPhotos > 0) score += 10;

        if (progressPct) progressPct.textContent = `${score}%`;
        if (progressBar) progressBar.style.width = `${score}%`;
        if (progressHint) {
            progressHint.textContent =
                score >= 85
                    ? 'Tuyệt vời! Tin đăng đã đầy đủ thông tin để AI đối chiếu chính xác.'
                    : 'Bổ sung đầy đủ danh mục, khu vực, ảnh hoặc ghim bản đồ để tìm lại nhanh hơn.';
        }
    };

    const syncFileInputAndPreviews = () => {
        if (fileInput) {
            const dt = new DataTransfer();
            for (const f of selectedFiles) dt.items.add(f);
            fileInput.files = dt.files;
        }
        revokePreviewUrls();
        if (!previewGrid) return;
        if (!selectedFiles.length) {
            previewGrid.innerHTML = '';
            previewGrid.hidden = true;
            syncPhotoMetaAndProgress();
            return;
        }
        previewGrid.hidden = false;
        previewGrid.innerHTML = selectedFiles
            .map((file, idx) => {
                const url = URL.createObjectURL(file);
                previewUrls.push(url);
                return `<div class="pf-preview-item">
                    <img src="${url}" alt="${esc(file.name)}">
                    <button type="button" class="pf-preview-rm" data-remove-img="${idx}" aria-label="Xóa ảnh">${icon('x', 'ico-xs')}</button>
                </div>`;
            })
            .join('');
        syncPhotoMetaAndProgress();
    };

    const addFiles = (fileList) => {
        const incoming = [...(fileList || [])];
        if (!incoming.length) return;
        for (const f of incoming) {
            if (selectedFiles.length >= MAX_IMAGES) break;
            if (!ACCEPTED_TYPES.has(f.type) || f.size > MAX_IMAGE_BYTES) continue;
            selectedFiles.push(f);
        }
        syncFileInputAndPreviews();
    };

    // Expose full UI sync hook for draft restore and map pin updates
    root.__syncPostFormUI = () => {
        syncTypeAndReward();
        syncCategoryPills();
        syncContactFields();
        syncAreaPreviewLabel();
        syncPhotoMetaAndProgress();
    };

    // Type selection
    for (const btn of typeButtons) {
        btn.addEventListener(
            'click',
            () => {
                if (typeCardsWrap?.dataset.typeLocked === '1' || btn.disabled) return;
                if (typeInput) typeInput.value = btn.dataset.typeChoice;
                syncTypeAndReward();
                syncPhotoMetaAndProgress();
            },
            { signal }
        );
    }

    rewardInput?.addEventListener('change', syncRewardVisual, { signal });

    // Category selection
    for (const btn of catButtons) {
        btn.addEventListener(
            'click',
            () => {
                if (categoryInput) categoryInput.value = btn.dataset.catId;
                syncCategoryPills();
                syncPhotoMetaAndProgress();
            },
            { signal }
        );
    }

    // Description quick hint chips
    for (const chip of form.querySelectorAll('[data-append-hint]')) {
        chip.addEventListener(
            'click',
            () => {
                if (!descInput) return;
                const snippet = chip.dataset.appendHint || '';
                descInput.value = descInput.value ? `${descInput.value}\n${snippet}` : snippet;
                descInput.focus();
                syncPhotoMetaAndProgress();
            },
            { signal }
        );
    }

    titleInput?.addEventListener('input', syncPhotoMetaAndProgress, { signal });
    descInput?.addEventListener('input', syncPhotoMetaAndProgress, { signal });
    for (const chk of keepChecks) {
        chk.addEventListener('change', syncPhotoMetaAndProgress, { signal });
    }
    hideContactCheck?.addEventListener('change', syncContactFields, { signal });

    // Image input & drag-drop
    fileInput?.addEventListener(
        'change',
        () => {
            addFiles(fileInput.files);
        },
        { signal }
    );

    if (dropzone) {
        dropzone.addEventListener(
            'dragover',
            (ev) => {
                ev.preventDefault();
                dropzone.classList.add('is-dragover');
            },
            { signal }
        );
        dropzone.addEventListener(
            'dragleave',
            () => dropzone.classList.remove('is-dragover'),
            { signal }
        );
        dropzone.addEventListener(
            'drop',
            (ev) => {
                ev.preventDefault();
                dropzone.classList.remove('is-dragover');
                addFiles(ev.dataTransfer?.files);
            },
            { signal }
        );
    }

    previewGrid?.addEventListener(
        'click',
        (ev) => {
            const rm = ev.target.closest('[data-remove-img]');
            if (!rm) return;
            const idx = Number(rm.dataset.removeImg);
            if (Number.isInteger(idx) && idx >= 0 && idx < selectedFiles.length) {
                selectedFiles.splice(idx, 1);
                syncFileInputAndPreviews();
            }
        },
        { signal }
    );

    // Ward picker & Province/Ward -> Map auto-zoom (never touches locationDetail)
    function renderWardList(query = '') {
        const q = query.trim().toLocaleLowerCase('vi');
        const matches = q ? wards.filter((w) => w.name.toLocaleLowerCase('vi').includes(q)) : wards;
        const limited = matches.slice(0, 60);
        const allowUnknown = typeInput?.value === 'LOST';
        const showUnknown =
            allowUnknown &&
            (!q || 'không rõ'.includes(q) || 'khong ro'.includes(q));
        const unknownHtml = showUnknown
            ? `<button type="button" class="ward-picker-option pf-ward-unknown${
                  searchInput.value.trim() === 'Không rõ' && !hiddenWardInput.value
                      ? ' is-selected'
                      : ''
              }" data-ward-unknown="1">Không rõ (chỉ chọn Tỉnh/Thành phố)</button>`
            : '';
        if (!limited.length && !unknownHtml) {
            listEl.innerHTML =
                '<div class="ward-picker-empty">Không tìm thấy Xã/Phường phù hợp.</div>';
        } else {
            listEl.innerHTML =
                unknownHtml +
                limited
                    .map(
                        (w) =>
                            `<button type="button" class="ward-picker-option${w.name === hiddenWardInput.value ? ' is-selected' : ''}" data-ward-name="${esc(w.name)}">${esc(w.name)}</button>`
                    )
                    .join('');
        }
        listEl.hidden = false;
    }

    async function loadWards(areaId, preserveCurrent = false) {
        if (!preserveCurrent) {
            hiddenWardInput.value = '';
            searchInput.value = '';
        }
        wards = [];
        listEl.hidden = true;
        if (!areaId) {
            searchInput.disabled = true;
            searchInput.placeholder = 'Chọn Tỉnh/Thành trước, sau đó gõ để tìm…';
            syncAreaPreviewLabel();
            syncPhotoMetaAndProgress();
            return;
        }
        searchInput.disabled = true;
        searchInput.placeholder = 'Đang tải danh sách Xã/Phường…';
        try {
            const rows = await get(`/areas/${areaId}/wards`);
            if (signal.aborted) return;
            wards = Array.isArray(rows) ? rows : [];
            searchInput.disabled = false;
            searchInput.placeholder = `Gõ để tìm trong ${wards.length} Xã/Phường…`;
            if (preserveCurrent && hiddenWardInput.value) {
                const valid = wards.some((w) => w.name === hiddenWardInput.value);
                if (!valid) {
                    hiddenWardInput.value = '';
                    searchInput.value = '';
                }
            }
            syncAreaPreviewLabel();
            syncPhotoMetaAndProgress();
        } catch {
            if (signal.aborted) return;
            searchInput.disabled = false;
            searchInput.placeholder = 'Không tải được danh sách Xã/Phường.';
        }
    }

    areaSelect.addEventListener(
        'change',
        () => {
            loadWards(areaSelect.value, false);
            syncAreaPreviewLabel();
            syncPhotoMetaAndProgress();
            if (!areaSelect.value) {
                root.__setMapOpen?.(false);
            }
            root.__panMapToArea?.(getSelectedProvinceName(), '');
        },
        { signal }
    );

    searchInput.addEventListener(
        'focus',
        () => {
            if (wards.length) renderWardList(searchInput.value);
        },
        { signal }
    );

    searchInput.addEventListener(
        'input',
        () => {
            const exact = wards.find((w) => w.name === searchInput.value.trim());
            const prevWard = hiddenWardInput.value;
            hiddenWardInput.value = exact ? exact.name : '';
            if (wards.length) renderWardList(searchInput.value);
            syncAreaPreviewLabel();
            syncPhotoMetaAndProgress();
            if (exact && exact.name !== prevWard) {
                root.__panMapToArea?.(getSelectedProvinceName(), exact.name);
            }
        },
        { signal }
    );

    listEl.addEventListener(
        'mousedown',
        (ev) => {
            const unknownBtn = ev.target.closest('[data-ward-unknown]');
            if (unknownBtn) {
                ev.preventDefault();
                hiddenWardInput.value = '';
                searchInput.value = 'Không rõ';
                listEl.hidden = true;
                syncAreaPreviewLabel();
                syncPhotoMetaAndProgress();
                root.__panMapToArea?.(getSelectedProvinceName(), '');
                return;
            }
            const btn = ev.target.closest('[data-ward-name]');
            if (!btn) return;
            ev.preventDefault();
            const chosen = btn.dataset.wardName;
            hiddenWardInput.value = chosen;
            searchInput.value = chosen;
            listEl.hidden = true;
            syncAreaPreviewLabel();
            syncPhotoMetaAndProgress();
            root.__panMapToArea?.(getSelectedProvinceName(), chosen);
        },
        { signal }
    );

    document.addEventListener(
        'click',
        (ev) => {
            if (!ev.target.closest('.ward-picker')) listEl.hidden = true;
        },
        { signal }
    );

    root.__reloadWards = (areaId, wardVal) => {
        hiddenWardInput.value = wardVal || '';
        searchInput.value = wardVal || '';
        return loadWards(areaId, true);
    };

    root.__syncPostFormUI();
    if (areaSelect.value) {
        loadWards(areaSelect.value, true);
    }

    return () => {
        revokePreviewUrls();
        delete root.__reloadWards;
        delete root.__syncPostFormUI;
        ac.abort();
    };
}
