import { api, get, post, user, setApiCache } from '../../services/api.js';
import { link, btn, opts, esc, date, names } from '../../components/ui.js';
import { icon, initials } from '../../components/icons.js';
import { img } from '../../components/post-card.js';
import { toast } from '../../components/toast.js';
import { library as loadLeaflet, attachTiles } from '../map/leaflet-runtime.js';
import { nav, render } from '../../app/router.js';

function relativeTime(iso) {
    if (!iso) return 'Vừa xong';
    const diffMs = Math.max(0, Date.now() - Date.parse(iso));
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1) return 'Vừa xong';
    if (mins < 60) return `${mins} phút trước`;
    const hours = Math.floor(mins / 60);
    if (hours < 24) return `${hours} giờ trước`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} ngày trước`;
    return new Date(iso).toLocaleDateString('vi-VN');
}

function formatPhoneDisplay(raw) {
    const digits = String(raw || '').trim();
    if (!digits) return '';
    if (/^0\d{9}$/.test(digits)) {
        return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
    }
    return digits;
}

function buildTags(p) {
    const tags = [
        { label: p.categoryName, neutral: false },
        p.ward ? { label: p.ward, neutral: false } : null,
        p.areaName ? { label: p.areaName, neutral: true } : null,
        p.type === 'LOST' && p.hasReward ? { label: 'Có hậu tạ', neutral: false } : null,
    ].filter(Boolean);
    return tags;
}

export async function detail(pid, { signal } = {}) {
    const [p, ownLost] = await Promise.all([
        get('/posts/' + pid, { signal }),
        user
            ? get('/me/posts?type=LOST&status=OPEN&limit=50', { signal }).catch(() => [])
            : Promise.resolve([]),
    ]);
    setApiCache('/posts/' + pid, { data: p });
    const own = user?.id === p.authorId;
    const adm = user?.role === 'ADMIN';

    let lostOptionsHtml = '';
    if (user && !own && p.type === 'FOUND' && p.status === 'OPEN') {
        const lost = (Array.isArray(ownLost) ? ownLost : []).map((x) => ({
            id: x.id,
            name: x.title,
        }));
        lostOptionsHtml = opts(lost, '', 'Không liên kết');
    }

    let ownerAdminActions = '';
    if (own && ['OPEN', 'PENDING', 'REJECTED'].includes(p.status)) {
        ownerAdminActions +=
            link(`/posts/${pid}/edit`, 'Sửa tin', 'secondary') +
            btn('Đóng tin', 'post-close', 'danger', { id: pid, version: p.version });
    }
    if (own && p.status === 'OPEN') {
        ownerAdminActions += link(`/me/posts/${pid}/matches`, 'Gợi ý đối ứng', 'secondary');
    }
    if (adm) {
        if (p.status === 'PENDING') {
            ownerAdminActions +=
                btn('Duyệt tin', 'moderate', 'primary', {
                    id: pid,
                    version: p.version,
                    action: 'APPROVE',
                }) +
                btn('Từ chối', 'moderate', 'danger', {
                    id: pid,
                    version: p.version,
                    action: 'REJECT',
                });
        }
        if (!['RESERVED', 'HIDDEN'].includes(p.status)) {
            ownerAdminActions += btn('Ẩn tin', 'moderate', 'danger', {
                id: pid,
                version: p.version,
                action: 'HIDE',
            });
        }
    }

    const areaText = [p.ward, p.areaName].filter(Boolean).join(', ') || 'Chưa cập nhật';
    const joinedYear = p.authorCreatedAt
        ? new Date(p.authorCreatedAt).getFullYear()
        : new Date().getFullYear();
    const authorHandle = p.authorUsername ? `@${p.authorUsername}` : '@thanhvien';
    const authorAvatarHtml = p.authorAvatar
        ? `<img src="${esc(p.authorAvatar)}" alt="${esc(p.authorName)}">`
        : `<span>${esc(initials(p.authorName || 'FB'))}</span>`;
    const effectivePhone = p.hideContact ? '' : p.contactPhone || p.authorPhone || '';
    const phoneDisplay = formatPhoneDisplay(effectivePhone);
    const hasImages = Array.isArray(p.images) && p.images.length > 0;
    const isPrivateGallery = !['OPEN', 'RESERVED'].includes(p.status);
    const firstImgHtml = hasImages
        ? isPrivateGallery
            ? `<img id="detail-main-photo" data-private="${esc(p.images[0].url)}" alt="${esc(p.title)}">`
            : `<img id="detail-main-photo" src="${esc(p.images[0].url)}" alt="${esc(p.title)}">`
        : `<div style="height:100%;display:grid;place-items:center;color:#94a3b8;font-size:13px">Tin đăng chưa có hình ảnh</div>`;

    const tags = buildTags(p);

    return `
    <div class="fb-detail-page" data-post-id="${esc(pid)}" data-post-type="${esc(p.type)}" data-post-title="${esc(p.title)}" data-post-private="${isPrivateGallery ? '1' : '0'}">
        <div class="fb-detail-topbar">
            <div class="fb-breadcrumb">
                <a href="/posts" data-nav>${icon('chevronLeft', 'ico-xs', '2')}<span>Danh sách tin</span></a>
                <span>/</span>
                <a href="/posts?categoryId=${esc(p.categoryId)}" data-nav>${esc(p.categoryName)}</a>
                <span>/</span>
                <span class="fb-breadcrumb-title">${esc(p.title)}</span>
            </div>
            <div class="fb-util-actions">
                <button type="button" id="detail-save-btn" class="fb-util-btn${p.isSaved ? ' is-saved' : ''}">
                    ${icon('bookmark', 'ico-sm', '1.8')}
                    <span id="detail-save-label">${p.isSaved ? 'Đã lưu' : 'Lưu tin'}</span>
                </button>
                <button type="button" id="detail-share-btn" class="fb-util-btn">
                    ${icon('share2', 'ico-sm', '1.8')}
                    <span>Chia sẻ</span>
                </button>
                ${
                    !own
                        ? `<button type="button" id="detail-report-btn" class="fb-util-btn is-danger">
                               ${icon('flag', 'ico-sm', '1.8')}
                               <span>Báo cáo</span>
                           </button>`
                        : ''
                }
            </div>
        </div>

        <div class="fb-detail-grid">
            <div class="fb-detail-col">
                <section class="fb-card">
                    <div class="fb-gallery-stage">
                        ${firstImgHtml}
                        <div class="fb-gallery-badges">
                            <span class="fb-pill-type ${p.type === 'FOUND' ? 'is-found' : 'is-lost'}">${p.type === 'FOUND' ? 'NHẶT ĐƯỢC' : 'MẤT ĐỒ'}</span>
                            <span class="fb-pill-status">${esc(names[p.status] || p.status)}</span>
                        </div>
                        ${
                            hasImages
                                ? `<button type="button" id="detail-zoom-btn" class="fb-gallery-zoom">
                                       ${icon('maximize2', 'ico-xs', '2')}
                                       <span>Phóng to</span>
                                   </button>`
                                : ''
                        }
                        ${
                            hasImages && p.images.length > 1
                                ? `<button type="button" id="detail-prev-photo" class="fb-gallery-arrow is-prev" aria-label="Ảnh trước">
                                       ${icon('chevronLeft', 'ico-sm', '2.2')}
                                   </button>
                                   <button type="button" id="detail-next-photo" class="fb-gallery-arrow is-next" aria-label="Ảnh sau">
                                       ${icon('chevronRight', 'ico-sm', '2.2')}
                                   </button>`
                                : ''
                        }
                        ${
                            hasImages
                                ? `<span id="detail-photo-counter" class="fb-gallery-counter">1 / ${p.images.length}</span>`
                                : ''
                        }
                    </div>
                    ${
                        hasImages
                            ? `<div class="fb-gallery-thumbs" id="detail-photo-thumbs">
                                   ${p.images
                                       .map(
                                           (im, idx) => `
                                           <button type="button" class="fb-gallery-thumb${idx === 0 ? ' is-active' : ''}" data-photo-idx="${idx}">
                                               <img ${isPrivateGallery ? `data-private="${esc(im.url)}"` : `src="${esc(im.url)}"`} alt="">
                                           </button>`
                                       )
                                       .join('')}
                               </div>`
                            : ''
                    }
                    ${
                        own && hasImages && p.images.some((i) => !i.hasEmbedding) && ['OPEN', 'PENDING', 'REJECTED'].includes(p.status)
                            ? `<div class="actions">${p.images
                                  .filter((i) => !i.hasEmbedding)
                                  .map((i) =>
                                      btn('Bổ sung đặc trưng AI', 'reembed', 'secondary', {
                                          pid,
                                          iid: i.id,
                                      })
                                  )
                                  .join('')}</div>`
                            : ''
                    }
                </section>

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
                                <span class="fb-spec-label">${p.type === 'FOUND' ? 'Thời điểm nhặt được' : 'Thời điểm thất lạc'}</span>
                                <span class="fb-spec-val">${esc(date(p.eventAt))}</span>
                            </div>
                        </div>
                        <div class="fb-spec-box">
                            <span class="fb-spec-ico">${icon('mapPin', 'ico-sm', '1.8')}</span>
                            <div>
                                <span class="fb-spec-label">Khu vực</span>
                                <span class="fb-spec-val">${esc(areaText)}</span>
                            </div>
                        </div>
                        ${
                            p.type === 'LOST'
                                ? `<div class="fb-spec-box${p.hasReward ? ' is-reward' : ''}">
                                       <span class="fb-spec-ico">${icon('gift', 'ico-sm', '1.8')}</span>
                                       <div>
                                           <span class="fb-spec-label">Hậu tạ</span>
                                           <span class="fb-spec-val">${p.hasReward ? 'Có hậu tạ khi nhận lại' : 'Không ghi nhận hậu tạ'}</span>
                                       </div>
                                   </div>`
                                : ''
                        }
                    </div>

                    <div class="fb-desc-block">
                        <h3>Mô tả sự việc</h3>
                        <p>${esc(p.description)}</p>
                        ${p.locationDetail ? `<p style="margin-top:8px"><strong>Chi tiết vị trí:</strong> ${esc(p.locationDetail)}</p>` : ''}
                    </div>

                    <div class="fb-tag-section">
                        <p class="fb-tag-heading">Đặc điểm nhận dạng nhanh</p>
                        <div class="fb-tag-pills">
                            ${tags
                                .map(
                                    (tg) =>
                                        `<span class="fb-tag-pill${tg.neutral ? ' is-neutral' : ''}">${esc(tg.label)}</span>`
                                )
                                .join('')}
                        </div>
                    </div>
                </section>
            </div>

            <aside class="fb-detail-aside">
                <section class="fb-card">
                    <div class="fb-action-badges">
                        <span class="fb-chip-badge ${p.type === 'FOUND' ? 'is-found' : 'is-lost'}">${esc(names[p.type] || p.type)}</span>
                        <span class="fb-chip-badge is-status">${esc(names[p.status] || p.status)}</span>
                        ${
                            p.hasReward
                                ? `<span class="fb-chip-badge is-reward">${icon('gift', 'ico-2xs', '2')}<span>Có hậu tạ</span></span>`
                                : ''
                        }
                    </div>

                    <h1 class="fb-detail-title">${esc(p.title)}</h1>
                    <div class="fb-detail-meta">
                        <span>${icon('eye', 'ico-xs', '1.8')}<span>${Number(p.viewCount || 0)} lượt xem</span></span>
                        <span>${icon('clock', 'ico-xs', '1.8')}<span>Đăng ${esc(relativeTime(p.createdAt))}</span></span>
                    </div>

                    ${p.moderationReason ? `<div class="notice warn">${esc(p.moderationReason)}</div>` : ''}
                    ${p.closeReason ? `<div class="notice">${esc(p.closeReason)}</div>` : ''}

                    <div class="fb-cta-stack">
                        ${
                            user && !own && ['OPEN', 'RESERVED'].includes(p.status)
                                ? `<button type="button" class="fb-btn-primary" data-act="v2-conversation" data-id="${esc(pid)}">
                                       ${icon('messageSquare', 'ico-sm', '2')}
                                       <span>Nhắn tin cho ${esc(p.authorName)}</span>
                                   </button>`
                                : ''
                        }
                        ${
                            user && !own && p.type === 'FOUND' && p.status === 'OPEN'
                                ? `<button type="button" id="detail-open-claim-btn" class="fb-btn-accent">
                                       ${icon('checkSquare', 'ico-sm', '2')}
                                       <span>Tôi là chủ món đồ này</span>
                                   </button>`
                                : ''
                        }
                        ${
                            user && !own && p.type === 'LOST' && ['OPEN', 'RESERVED'].includes(p.status)
                                ? `<button type="button" id="detail-found-chat-btn" class="fb-btn-accent">
                                       ${icon('checkSquare', 'ico-sm', '2')}
                                       <span>Tôi đã nhặt được món đồ này</span>
                                   </button>`
                                : ''
                        }
                        ${
                            !user
                                ? `<a href="/login?next=${encodeURIComponent('/posts/' + pid)}" data-nav class="fb-btn-primary">
                                       ${icon('messageSquare', 'ico-sm', '2')}
                                       <span>Đăng nhập để liên hệ & nhận đồ</span>
                                   </a>`
                                : ''
                        }
                        ${
                            phoneDisplay
                                ? `<button type="button" id="detail-phone-btn" class="fb-phone-btn" data-phone="${esc(effectivePhone)}">
                                       ${icon('phone', 'ico-sm', '1.8')}
                                       <span>${esc(phoneDisplay)}</span>
                                       <span class="fb-phone-hint">Bấm để sao chép</span>
                                   </button>`
                                : ''
                        }
                        ${
                            !p.hideContact && (p.contactName || p.contactNote)
                                ? `<div class="fb-detail-contact-box">
                                       ${p.contactName ? `<div><strong>Người liên hệ:</strong> ${esc(p.contactName)}</div>` : ''}
                                       ${p.contactNote ? `<div><strong>Liên hệ khác:</strong> ${esc(p.contactNote)}</div>` : ''}
                                   </div>`
                                : p.hideContact
                                  ? `<div class="fb-detail-contact-hidden">Thông tin liên hệ được ẩn — vui lòng nhắn tin trực tiếp qua FindBack.</div>`
                                  : ''
                        }
                    </div>

                    ${ownerAdminActions ? `<div class="actions" style="margin-top:14px">${ownerAdminActions}</div>` : ''}
                </section>

                <section class="fb-card">
                    <span class="fb-author-card-head">Thông tin người đăng</span>
                    <a href="/users/${esc(p.authorId)}" data-nav class="fb-author-link">
                        <div class="fb-avatar-box">
                            ${authorAvatarHtml}
                            <span class="fb-online-dot${p.authorOnline ? ' is-online' : ''}"></span>
                        </div>
                        <div class="fb-author-meta">
                            <span class="fb-author-name">
                                <span>${esc(p.authorName)}</span>
                                ${p.authorVerified ? icon('shieldCheck', 'ico-sm', '2') : ''}
                            </span>
                            <span class="fb-author-sub">${esc(authorHandle)} · ${p.authorOnline ? 'Đang hoạt động' : 'Ngoại tuyến'}</span>
                        </div>
                        ${icon('chevronRight', 'ico-sm', '2')}
                    </a>
                    <div class="fb-author-stats">
                        <div class="fb-author-stat">
                            <strong>${Number(p.authorStats?.postsCount || 0)}</strong>
                            <span>Tin đã đăng</span>
                        </div>
                        <div class="fb-author-stat">
                            <strong style="color:#047857">${Number(p.authorStats?.completedHandovers || 0)}</strong>
                            <span>Bàn giao tốt</span>
                        </div>
                        <div class="fb-author-stat">
                            <strong>${joinedYear}</strong>
                            <span>Tham gia</span>
                        </div>
                    </div>
                </section>

                ${
                    p.location
                        ? `<section class="fb-card">
                               <div class="fb-detail-topbar" style="margin-bottom:14px">
                                   <div>
                                       <h2 class="fb-section-title" style="margin:0">${icon('mapPin', 'ico-md', '1.8')}<span>Vị trí gần đúng</span></h2>
                                       <p style="font-size:12px;margin:4px 0 0">${esc(areaText)} · Bán kính hiển thị ±${Number(p.location.precision_m || 150)}m</p>
                                   </div>
                                   <a href="https://www.google.com/maps?q=${Number(p.location.lat)},${Number(p.location.lng)}" target="_blank" rel="noopener noreferrer" class="fb-util-btn">
                                       ${icon('externalLink', 'ico-xs', '2')}
                                       <span>Mở Google Maps</span>
                                   </a>
                               </div>
                               <div id="post-mini-map" class="fb-mini-map" data-lat="${Number(p.location.lat)}" data-lng="${Number(p.location.lng)}" data-radius="${Number(p.location.precision_m || 150)}"></div>
                           </section>`
                        : ''
                }

                <section class="fb-safety-card">
                    <h3>${icon('shieldCheck', 'ico-sm', '2')}<span>Bàn giao an toàn cùng FindBack</span></h3>
                    <ul class="fb-safety-list">
                        <li>${icon('check', 'ico-xs', '2.2')}<span>Kiểm tra số seri hoặc đặc điểm riêng tư trực tiếp khi gặp mặt để xác minh đúng món đồ.</span></li>
                        <li>${icon('check', 'ico-xs', '2.2')}<span>Ưu tiên hẹn tại nơi công cộng đông người hoặc Điểm tiếp nhận của FindBack.</span></li>
                        <li>${icon('check', 'ico-xs', '2.2')}<span>Tuyệt đối không chuyển tiền chuộc hoặc đặt cọc trước khi kiểm tra tận tay.</span></li>
                    </ul>
                </section>
            </aside>
        </div>

        <section class="fb-related-section">
            <div class="fb-related-head">
                <div>
                    <h2>Tin liên quan</h2>
                    <p>4 tin mới nhất ở gần khu vực và ưu tiên cùng danh mục</p>
                </div>
                <a href="/posts?areaId=${esc(p.areaId)}" data-nav style="font-size:12.5px;font-weight:700">Xem tất cả →</a>
            </div>
            <div id="detail-related-grid" class="fb-related-grid">
                <p style="font-size:13px">Đang tải tin liên quan…</p>
            </div>
        </section>

        <dialog id="detail-lightbox-dialog" class="fb-lightbox-dialog">
            <button type="button" id="detail-lightbox-close" class="fb-lightbox-close" aria-label="Đóng">${icon('x', 'ico-md', '2')}</button>
            <img id="detail-lightbox-img" src="" alt="${esc(p.title)}">
        </dialog>

        <dialog id="detail-claim-dialog">
            <h3 style="margin-bottom:4px">Gửi yêu cầu nhận lại đồ</h3>
            <p style="font-size:12.5px;margin-bottom:14px">Dấu hiệu nhận biết chỉ được chia sẻ riêng với người nhặt để đối chiếu bàn giao.</p>
            <form id="detail-claim-form" class="fb-cta-stack">
                <label>Tin mất đồ liên kết (tùy chọn)<select name="lostPostId">${lostOptionsHtml}</select></label>
                <label>Dấu hiệu nhận biết chi tiết<textarea name="evidence" rows="4" required minlength="10" maxlength="2000" placeholder="Mô tả đặc điểm riêng, vết xước, nội dung bên trong..."></textarea></label>
                <div class="actions" style="justify-content:flex-end">
                    <button type="button" class="secondary" id="detail-claim-cancel">Hủy</button>
                    <button type="submit" class="primary">Gửi yêu cầu bàn giao</button>
                </div>
            </form>
        </dialog>

        <dialog id="detail-report-dialog">
            <h3 style="margin-bottom:10px">Báo cáo tin đăng</h3>
            <form id="detail-report-form" class="fb-cta-stack">
                <label>Lý do báo cáo<select name="category">
                    <option value="Tin giả mạo / Lừa đảo">Tin giả mạo / Lừa đảo</option>
                    <option value="Chứa thông tin nhạy cảm">Chứa thông tin nhạy cảm (CCCD, thẻ ngân hàng)</option>
                    <option value="Nội dung spam / Trùng lặp">Nội dung spam / Trùng lặp</option>
                </select></label>
                <label>Mô tả chi tiết<textarea name="reason" rows="3" required minlength="10" maxlength="1000" placeholder="Mô tả thêm lý do báo cáo (tối thiểu 10 ký tự)..."></textarea></label>
                <div class="actions" style="justify-content:flex-end">
                    <button type="button" class="secondary" id="detail-report-cancel">Hủy</button>
                    <button type="submit" class="danger">Gửi báo cáo</button>
                </div>
            </form>
        </dialog>
    </div>`;
}

export function mountDetail(root, pid) {
    const pageEl = root.querySelector('.fb-detail-page');
    if (!pageEl) return () => {};

    let disposed = false;
    let mapInstance = null;
    let currentIdx = 0;
    const isPrivate = pageEl.dataset.postPrivate === '1';
    const postTitle = pageEl.dataset.postTitle || '';

    const thumbImgs = [...pageEl.querySelectorAll('#detail-photo-thumbs img')];
    const mainPhoto = pageEl.querySelector('#detail-main-photo');
    const counterEl = pageEl.querySelector('#detail-photo-counter');
    const thumbBtns = [...pageEl.querySelectorAll('[data-photo-idx]')];

    function setPhoto(idx) {
        if (!thumbBtns.length || !mainPhoto) return;
        currentIdx = (idx + thumbBtns.length) % thumbBtns.length;
        const activeImg = thumbImgs[currentIdx];
        if (activeImg?.src) mainPhoto.src = activeImg.src;
        else if (activeImg?.dataset?.private && isPrivate) {
            mainPhoto.dataset.private = activeImg.dataset.private;
        }
        if (counterEl) counterEl.textContent = `${currentIdx + 1} / ${thumbBtns.length}`;
        thumbBtns.forEach((b, i) => b.classList.toggle('is-active', i === currentIdx));
    }

    pageEl.addEventListener('click', async (ev) => {
        const thumbBtn = ev.target.closest('[data-photo-idx]');
        if (thumbBtn) {
            setPhoto(Number(thumbBtn.dataset.photoIdx));
            return;
        }
        if (ev.target.closest('#detail-prev-photo')) {
            setPhoto(currentIdx - 1);
            return;
        }
        if (ev.target.closest('#detail-next-photo')) {
            setPhoto(currentIdx + 1);
            return;
        }
        if (ev.target.closest('#detail-zoom-btn') && mainPhoto?.src) {
            const dlg = pageEl.querySelector('#detail-lightbox-dialog');
            const lbImg = pageEl.querySelector('#detail-lightbox-img');
            if (dlg && lbImg) {
                lbImg.src = mainPhoto.src;
                dlg.showModal();
            }
            return;
        }
        if (ev.target.closest('#detail-lightbox-close')) {
            pageEl.querySelector('#detail-lightbox-dialog')?.close();
            return;
        }
        const phoneBtn = ev.target.closest('#detail-phone-btn');
        if (phoneBtn) {
            const num = phoneBtn.dataset.phone || '';
            try {
                await navigator.clipboard?.writeText(num);
                toast(`Đã sao chép số điện thoại ${formatPhoneDisplay(num)}`);
            } catch {
                toast(`Số điện thoại: ${formatPhoneDisplay(num)}`);
            }
            return;
        }
        if (ev.target.closest('#detail-share-btn')) {
            try {
                await navigator.clipboard?.writeText(window.location.href);
                toast('Đã sao chép liên kết tin đăng');
            } catch {
                toast('Không thể sao chép tự động, vui lòng chép từ thanh địa chỉ.');
            }
            return;
        }
        const saveBtn = ev.target.closest('#detail-save-btn');
        if (saveBtn) {
            if (!user) {
                nav('/login?next=' + encodeURIComponent(location.pathname));
                return;
            }
            try {
                const res = await post(`/posts/${pid}/save`, {});
                saveBtn.classList.toggle('is-saved', !!res.saved);
                const lbl = pageEl.querySelector('#detail-save-label');
                if (lbl) lbl.textContent = res.saved ? 'Đã lưu' : 'Lưu tin';
                toast(res.saved ? 'Đã lưu tin vào danh sách theo dõi' : 'Đã bỏ lưu tin');
            } catch (err) {
                toast(err.message);
            }
            return;
        }
        if (ev.target.closest('#detail-open-claim-btn')) {
            pageEl.querySelector('#detail-claim-dialog')?.showModal();
            return;
        }
        if (ev.target.closest('#detail-claim-cancel')) {
            pageEl.querySelector('#detail-claim-dialog')?.close();
            return;
        }
        if (ev.target.closest('#detail-report-btn')) {
            if (!user) {
                nav('/login?next=' + encodeURIComponent(location.pathname));
                return;
            }
            pageEl.querySelector('#detail-report-dialog')?.showModal();
            return;
        }
        if (ev.target.closest('#detail-report-cancel')) {
            pageEl.querySelector('#detail-report-dialog')?.close();
            return;
        }
        const foundChatBtn = ev.target.closest('#detail-found-chat-btn');
        if (foundChatBtn) {
            foundChatBtn.disabled = true;
            try {
                const c = await post('/messenger/conversations', { postId: pid });
                sessionStorage.setItem(
                    'fb_prefill_chat:' + c.id,
                    `Chào bạn, mình đã nhặt được món đồ giống tin "${postTitle}" của bạn!`
                );
                nav('/messenger/' + c.id);
            } catch (err) {
                toast(err.message);
            } finally {
                foundChatBtn.disabled = false;
            }
        }
    });

    const lightboxDlg = pageEl.querySelector('#detail-lightbox-dialog');
    lightboxDlg?.addEventListener('click', (e) => {
        if (e.target === lightboxDlg) lightboxDlg.close();
    });

    const claimForm = pageEl.querySelector('#detail-claim-form');
    claimForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(claimForm);
        const btnSubmit = claimForm.querySelector('button[type=submit]');
        if (btnSubmit) btnSubmit.disabled = true;
        try {
            const payload = {
                foundPostId: pid,
                evidence: String(fd.get('evidence') || ''),
                ...(fd.get('lostPostId') ? { lostPostId: String(fd.get('lostPostId')) } : {}),
            };
            const r = await post('/claims', payload);
            pageEl.querySelector('#detail-claim-dialog')?.close();
            toast('Đã gửi yêu cầu nhận lại đồ!');
            nav('/claims/' + r.id);
        } catch (err) {
            toast(err.message);
        } finally {
            if (btnSubmit) btnSubmit.disabled = false;
        }
    });

    const reportForm = pageEl.querySelector('#detail-report-form');
    reportForm?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(reportForm);
        const btnSubmit = reportForm.querySelector('button[type=submit]');
        if (btnSubmit) btnSubmit.disabled = true;
        try {
            const cat = String(fd.get('category') || '').trim();
            const reasonText = String(fd.get('reason') || '').trim();
            await post('/reports', {
                postId: pid,
                reason: cat ? `[${cat}] ${reasonText}` : reasonText,
            });
            pageEl.querySelector('#detail-report-dialog')?.close();
            reportForm.reset();
            toast('Cảm ơn bạn, báo cáo đã được gửi tới quản trị viên.');
        } catch (err) {
            toast(err.message);
        } finally {
            if (btnSubmit) btnSubmit.disabled = false;
        }
    });

    // Fire-and-forget view count increment
    post(`/posts/${pid}/view`, {}).catch(() => {});

    // Hydrate mini-map if location present
    const mapBox = pageEl.querySelector('#post-mini-map');
    if (mapBox) {
        const lat = Number(mapBox.dataset.lat);
        const lng = Number(mapBox.dataset.lng);
        const radius = Number(mapBox.dataset.radius) || 150;
        loadLeaflet()
            .then((L) => {
                if (disposed || !mapBox.isConnected) return;
                mapInstance = L.map(mapBox, {
                    zoomControl: false,
                    dragging: false,
                    scrollWheelZoom: false,
                    doubleClickZoom: false,
                    boxZoom: false,
                    keyboard: false,
                    touchZoom: false,
                    tap: false,
                }).setView([lat, lng], 16);
                mapBox.style.cursor = 'default';
                attachTiles(L, mapInstance);
                L.circle([lat, lng], {
                    radius,
                    color: '#ef4444',
                    weight: 2,
                    dashArray: '6 6',
                    fillColor: '#ef4444',
                    fillOpacity: 0.14,
                    interactive: false,
                }).addTo(mapInstance);
                L.circleMarker([lat, lng], {
                    radius: 8,
                    color: '#ffffff',
                    weight: 3,
                    fillColor: '#ef4444',
                    fillOpacity: 1,
                    interactive: false,
                }).addTo(mapInstance);
                setTimeout(() => mapInstance?.invalidateSize(), 120);
            })
            .catch(() => {});
    }

    // Load 4 related posts
    const relGrid = pageEl.querySelector('#detail-related-grid');
    if (relGrid) {
        get(`/posts/${pid}/related`)
            .then((items) => {
                if (disposed || !relGrid.isConnected) return;
                if (!Array.isArray(items) || !items.length) {
                    relGrid.innerHTML =
                        '<p style="font-size:13px;color:#64748b">Chưa có tin liên quan phù hợp.</p>';
                    return;
                }
                relGrid.innerHTML = items
                    .slice(0, 4)
                    .map((r) => {
                        const loc = [r.ward, r.areaName].filter(Boolean).join(', ');
                        const thumb = r.images?.length
                            ? `<img src="${esc(r.images[0].url)}" alt="${esc(r.title)}" loading="lazy">`
                            : `<div style="height:100%;display:grid;place-items:center;color:#94a3b8;font-size:12px">Không có ảnh</div>`;
                        return `<a href="/posts/${esc(r.id)}" data-nav class="fb-related-card">
                            <div class="fb-related-thumb">
                                ${thumb}
                                <span class="fb-pill-type ${r.type === 'FOUND' ? 'is-found' : 'is-lost'}" style="position:absolute;top:10px;left:10px">${r.type === 'FOUND' ? 'NHẶT ĐƯỢC' : 'MẤT ĐỒ'}</span>
                            </div>
                            <div class="fb-related-body">
                                <h3>${esc(r.title)}</h3>
                                <small>${esc(loc)} · ${esc(relativeTime(r.createdAt))}</small>
                            </div>
                        </a>`;
                    })
                    .join('');
            })
            .catch(() => {
                if (!disposed && relGrid.isConnected) {
                    relGrid.innerHTML = '';
                }
            });
    }

    return () => {
        disposed = true;
        try {
            mapInstance?.remove();
        } catch {}
        mapInstance = null;
    };
}
