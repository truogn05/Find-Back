import { api, get, post, refresh, setUser, user, setApiCache } from '../../services/api.js';
import { esc, names, date, numberedPager } from '../../components/ui.js';
import { icon, initials, starIcon } from '../../components/icons.js';
import { toast } from '../../components/toast.js';
import { header } from '../../layouts/header.js';
import { nav, render } from '../../app/router.js';
import { openHandoverReviewModal } from '../../components/review-modal.js';
import { writeSettingsCache } from '../../utils/preferences.js';

function formatJoined(iso) {
    if (!iso) return 'Gần đây';
    const d = new Date(iso);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `Tháng ${m}/${d.getFullYear()}`;
}

function avatarHtml(avatarUrl, name) {
    if (avatarUrl) return `<img src="${esc(avatarUrl)}" alt="${esc(name)}">`;
    return `<span>${esc(initials(name || 'FB'))}</span>`;
}

async function compressAvatar(file) {
    const objectUrl = URL.createObjectURL(file);
    try {
        const img = await new Promise((resolve, reject) => {
            const el = new Image();
            el.onload = () => resolve(el);
            el.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
            el.src = objectUrl;
        });
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx2d = canvas.getContext('2d');
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx2d.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        return canvas.toDataURL('image/jpeg', 0.85);
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

const PROFILE_POSTS_PAGE_SIZE = 10;
let activeProfilePosts = [];
let activeProfilePostsPage = 1;

function renderPostsTab(posts, page = 1) {
    if (!posts.length) {
        return '<div class="fb-card" style="text-align:center;color:#94a3b8;font-size:13px">Người dùng này chưa có tin đăng nào.</div>';
    }
    const totalPages = Math.max(1, Math.ceil(posts.length / PROFILE_POSTS_PAGE_SIZE));
    const safePage = Math.min(Math.max(1, Math.floor(Number(page) || 1)), totalPages);
    const start = (safePage - 1) * PROFILE_POSTS_PAGE_SIZE;
    const slice = posts.slice(start, start + PROFILE_POSTS_PAGE_SIZE);
    return `<div class="fb-profile-list">
        ${slice
            .map((p) => {
                const areaText = [p.ward, p.areaName].filter(Boolean).join(', ');
                const thumb = p.imageUrl
                    ? `<img src="${esc(p.imageUrl)}" alt="${esc(p.title)}" loading="lazy">`
                    : icon('image', 'ico-md', '1.6');
                return `<a href="/posts/${esc(p.id)}" data-nav class="fb-profile-list-item">
                    <div class="fb-profile-list-thumb">${thumb}</div>
                    <div style="flex:1;min-width:0;display:grid;gap:5px">
                        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">
                            <span class="fb-pill-type ${p.type === 'FOUND' ? 'is-found' : 'is-lost'}">${p.type === 'FOUND' ? 'NHẶT ĐƯỢC' : 'MẤT ĐỒ'}</span>
                            <span class="badge ${esc((p.status || '').toLowerCase())}">${esc(names[p.status] || p.status)}</span>
                            ${p.hasReward ? `<span class="listing-reward-tag">${icon('gift', 'ico-2xs')}<span>Có hậu tạ</span></span>` : ''}
                        </div>
                        <strong style="font-size:14.5px;color:#0f2924;overflow-wrap:anywhere">${esc(p.title)}</strong>
                        <small style="font-size:12px;color:#64748b">${esc(p.categoryName)} · ${esc(areaText)} · ${esc(date(p.createdAt))}</small>
                    </div>
                </a>`;
            })
            .join('')}
    </div>${numberedPager({ page: safePage, totalPages, attr: 'data-profile-page' })}`;
}

function renderHandoversTab(handovers, isOwn) {
    if (!handovers.length) {
        return '<div class="fb-card" style="text-align:center;color:#94a3b8;font-size:13px">Chưa có giao dịch bàn giao hoàn tất nào.</div>';
    }
    return `<div class="fb-card">
        <p style="font-size:14.5px;font-weight:800;color:#0f2924;margin-bottom:16px">Lịch sử bàn giao an toàn (${handovers.length} lần)</p>
        <div class="fb-handover-timeline">
            ${handovers
                .map((h) => {
                    const peerLink = h.peer
                        ? `<a href="/users/${esc(h.peer.id)}" data-nav style="font-weight:700">${esc(h.peer.displayName)}</a>`
                        : 'Thành viên FindBack';
                    const stars = h.review
                        ? `<span style="display:inline-flex;align-items:center;gap:2px;vertical-align:middle">${[1, 2, 3, 4, 5].map((n) => starIcon(n <= h.review.rating, 'ico-2xs')).join('')}</span>`
                        : '';
                    const reviewBlock = h.review
                        ? `<div class="fb-handover-review-box">
                               <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px">
                                   <span style="font-weight:700">Đánh giá từ ${peerLink}: ${stars} (${h.review.rating}/5)</span>
                                   ${h.review.isDefault ? '<small style="color:#92400e">Mặc định</small>' : ''}
                               </div>
                               ${h.review.comment ? `<p style="margin:0;color:#451a03;line-height:1.5">${esc(h.review.comment)}</p>` : '<p style="margin:0;color:#92400e;font-style:italic">Không kèm nhận xét văn bản.</p>'}
                           </div>`
                        : '';
                    const actionBtn =
                        h.canReview && !isOwn
                            ? `<div style="margin-top:8px">
                                   <button type="button" class="secondary" style="padding:6px 12px;font-size:12px" data-write-review="${esc(h.claimId)}" data-peer-name="${esc(h.peer?.displayName || '')}">
                                       ${icon('edit', 'ico-xs', '1.8')}
                                       <span>${h.review?.isDefault ? 'Viết đánh giá của bạn' : 'Đánh giá bàn giao'}</span>
                                   </button>
                               </div>`
                            : '';
                    return `<div>
                        <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px">
                            <span style="font-size:11px;font-weight:700;color:#047857;background:#ecfdf5;padding:2px 8px;border-radius:6px">Hoàn tất xác minh 2 phía</span>
                            <span style="font-size:11.5px;color:#64748b">${esc(h.role)} · ${esc(date(h.completedAt))}</span>
                        </div>
                        <a href="/posts/${esc(h.postId)}" data-nav style="display:block;font-size:14px;font-weight:700;color:#0f2924;margin-top:5px">${esc(h.postTitle)}</a>
                        <p style="font-size:12px;color:#64748b;margin:2px 0 0">${esc(h.area)} · Đối tác: ${peerLink}</p>
                        ${reviewBlock}
                        ${actionBtn}
                    </div>`;
                })
                .join('')}
        </div>
    </div>`;
}

function renderReportsTab(profile) {
    const reportsHtml = profile.reports.length
        ? `<div class="fb-card" style="padding:0;overflow:hidden">
               <div style="display:grid">
                   ${profile.reports
                       .map(
                           (r, idx) => `
                           <div style="padding:16px 20px;${idx > 0 ? 'border-top:1px solid #f1f5f9;' : ''}">
                               <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px">
                                   <div style="display:flex;align-items:center;gap:8px">
                                       <strong style="font-size:13px;color:#0f2924">${esc(r.reporterName)}</strong>
                                       <span class="badge ${r.status === 'VERIFIED' ? 'hidden' : 'pending'}">${r.status === 'VERIFIED' ? 'Đã xác minh' : 'Đã gửi admin'}</span>
                                   </div>
                                   <small style="font-size:11.5px;color:#94a3b8">${esc(date(r.createdAt))}</small>
                               </div>
                               <p style="font-size:12px;font-weight:700;color:#b91c1c;margin:0 0 4px">${esc(r.category)}</p>
                               <p style="font-size:13px;color:#475569;margin:0;line-height:1.55">${esc(r.reason)}</p>
                           </div>`
                       )
                       .join('')}
               </div>
           </div>`
        : '<div class="fb-card" style="text-align:center;color:#94a3b8;font-size:13px">Chưa có báo cáo vi phạm nào về tài khoản này.</div>';

    const formHtml =
        user && !profile.isOwn
            ? `<div class="fb-card" style="margin-bottom:14px">
                   <h3 style="margin:0 0 6px;font-size:15px;font-weight:800;color:#0f2924">Báo cáo hành vi tiêu cực tới quản trị viên</h3>
                   <p style="font-size:12.5px;color:#64748b;margin:0 0 12px">Phản ánh hành vi gian lận, đòi tiền chuộc hoặc không trung thực để cảnh báo cộng đồng và gửi admin xem xét.</p>
                   <form id="user-report-form" style="display:grid;gap:10px">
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
                       <div style="display:flex;justify-content:flex-end">
                           <button type="submit" class="danger">${icon('flag', 'ico-xs', '2')}<span>Gửi báo cáo cho admin</span></button>
                       </div>
                   </form>
               </div>`
            : !user
              ? `<div class="notice">Vui lòng <a href="/login?next=${encodeURIComponent(location.pathname)}" data-nav>đăng nhập</a> để gửi báo cáo hành vi tiêu cực tới quản trị viên.</div>`
              : '';

    return formHtml + reportsHtml;
}

export async function publicProfile(uid, { signal } = {}) {
    const cacheKey =
        uid === 'me' ? '/me/profile' : `/users/${encodeURIComponent(uid)}/profile`;
    let p = await get(cacheKey, { signal });
    if (uid !== 'me' && user && !p.isOwn && user.id === p.id && (await refresh())) {
        p = await get(cacheKey, { signal });
    }
    setApiCache(cacheKey, { data: p });
    const isOwn = uid === 'me' || Boolean(p.isOwn || (user && user.id === p.id));
    const repDisplay =
        p.stats.reputationAverage !== null ? `${Number(p.stats.reputationAverage).toFixed(1)} / 5` : 'Chưa có';
    const handle = p.username ? `@${p.username}` : '@thanhvien';
    const userInitials = initials(p.displayName || p.username || 'FB');
    activeProfilePosts = Array.isArray(p.posts) ? p.posts : [];
    activeProfilePostsPage = 1;

    return `
    <div class="fb-profile-page" data-profile-id="${esc(p.id)}" data-is-own="${isOwn ? '1' : '0'}" data-current-avatar="${esc(p.avatarDataUrl || '')}" data-initials="${esc(userInitials)}">
        <section class="fb-profile-hero">
            <div class="fb-profile-cover">
                <svg viewBox="0 0 1200 160" preserveAspectRatio="none" fill="none" aria-hidden="true">
                    <defs>
                        <linearGradient id="fbCoverGrad" x1="0" y1="0" x2="1" y2="1">
                            <stop offset="0%" stop-color="#0D5C4D"/>
                            <stop offset="55%" stop-color="#136F5E"/>
                            <stop offset="100%" stop-color="#0A473B"/>
                        </linearGradient>
                    </defs>
                    <rect width="1200" height="160" fill="url(#fbCoverGrad)"/>
                    <path d="M-40 120 C200 30, 380 150, 640 70 C880 -5, 1020 110, 1240 45" stroke="#A7F3D0" stroke-opacity="0.22" stroke-width="1.5"/>
                    <path d="M-40 145 C240 60, 440 165, 700 95 C920 35, 1080 135, 1240 80" stroke="#6EE7B7" stroke-opacity="0.18" stroke-width="1.2"/>
                    <path d="M0 40 C260 110, 520 15, 780 90 C980 145, 1100 35, 1240 20" stroke="#ECFDF5" stroke-opacity="0.14" stroke-width="1"/>
                    <circle cx="980" cy="75" r="78" stroke="#A7F3D0" stroke-opacity="0.2" stroke-width="1.2" stroke-dasharray="5 5"/>
                    <circle cx="980" cy="75" r="46" stroke="#A7F3D0" stroke-opacity="0.28" stroke-width="1.2"/>
                    <circle cx="980" cy="75" r="18" fill="#34D399" fill-opacity="0.18"/>
                    <circle cx="980" cy="75" r="5" fill="#F97316"/>
                </svg>
            </div>

            <div class="fb-profile-head-inner">
                <div class="fb-profile-top-row">
                    <div class="fb-profile-id">
                        <div class="fb-profile-avatar-lg">
                            ${avatarHtml(p.avatarDataUrl, p.displayName)}
                            <span class="fb-online-dot${p.online ? ' is-online' : ''}" style="width:15px;height:15px;bottom:2px;right:2px"></span>
                        </div>
                        <div style="padding-bottom:4px">
                            <div class="fb-profile-name-row">
                                <h1>${esc(p.displayName)}</h1>
                            </div>
                            <p style="font-size:12.5px;color:#64748b;margin:4px 0 0">${esc(handle)} · Tham gia ${esc(formatJoined(p.joinedAt))}</p>
                        </div>
                    </div>

                    <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding-bottom:4px">
                        ${
                            isOwn
                                ? `<button type="button" id="profile-edit-btn" class="primary" style="height:40px;border-radius:12px;font-size:13px">
                                       ${icon('edit', 'ico-xs', '2')}
                                       <span>Chỉnh sửa trang cá nhân</span>
                                   </button>`
                                : user
                                  ? `<button type="button" id="profile-chat-btn" class="primary" style="height:40px;border-radius:12px;font-size:13px">
                                         ${icon('messageSquare', 'ico-xs', '2')}
                                         <span>Nhắn tin ngay</span>
                                     </button>`
                                  : `<a href="/login?next=${encodeURIComponent(location.pathname)}" data-nav class="primary" style="height:40px;border-radius:12px;font-size:13px">
                                         ${icon('messageSquare', 'ico-xs', '2')}
                                         <span>Đăng nhập để nhắn tin</span>
                                     </a>`
                        }
                        <button type="button" id="profile-share-btn" class="fb-util-btn" style="height:40px;border-radius:12px">
                            ${icon('share2', 'ico-xs', '2')}
                            <span>Chia sẻ</span>
                        </button>
                    </div>
                </div>

                <div class="fb-profile-stats">
                    <div class="fb-stat-box">
                        <div class="fb-stat-val" style="font-size:14.5px">${esc(p.stats.address)}</div>
                        <span class="fb-stat-label">Địa chỉ</span>
                    </div>
                    <div class="fb-stat-box">
                        <div class="fb-stat-val is-handover">${Number(p.stats.completedHandovers)}</div>
                        <span class="fb-stat-label">Số lần bàn giao thành công</span>
                    </div>
                    <div class="fb-stat-box">
                        <div class="fb-stat-val is-star">${starIcon(true, 'ico-sm')}<span>${esc(repDisplay)}</span></div>
                        <span class="fb-stat-label">Điểm uy tín</span>
                    </div>
                    <div class="fb-stat-box">
                        <div class="fb-stat-val is-report">${Number(p.stats.reportCount)}</div>
                        <span class="fb-stat-label">Số lần bị báo cáo</span>
                    </div>
                </div>
            </div>
        </section>

        <div class="fb-profile-body">
            <aside style="display:grid;gap:16px">
                <div class="fb-card">
                    <h2 style="font-size:15px;font-weight:800;margin:0 0 8px;color:#0f2924">Giới thiệu</h2>
                    <p style="font-size:13px;line-height:1.6;color:#475569;margin:0;white-space:pre-line">${esc(p.bio || 'Thành viên chưa thêm mô tả giới thiệu.')}</p>
                </div>
                <div class="fb-card">
                    <h2 style="font-size:15px;font-weight:800;margin:0 0 10px;color:#0f2924">Huy hiệu tin cậy</h2>
                    <div class="fb-tag-pills">
                        ${
                            p.badges.length
                                ? p.badges
                                      .map((b) => `<span class="fb-tag-pill">${esc(b)}</span>`)
                                      .join('')
                                : '<span class="fb-tag-pill is-neutral">Thành viên cộng đồng</span>'
                        }
                    </div>
                </div>
            </aside>

            <section style="display:grid;gap:14px">
                <div class="fb-profile-tabs" role="tablist">
                    <button type="button" class="fb-profile-tab is-active" data-ptab="posts">Tin đã đăng (${p.posts.length})</button>
                    <button type="button" class="fb-profile-tab" data-ptab="handovers">Lịch sử bàn giao (${p.handovers.length})</button>
                    <button type="button" class="fb-profile-tab" data-ptab="reports">Báo cáo (${p.reports.length})</button>
                </div>
                <div id="profile-tab-posts">${renderPostsTab(activeProfilePosts, activeProfilePostsPage)}</div>
                <div id="profile-tab-handovers" hidden>${renderHandoversTab(p.handovers, isOwn)}</div>
                <div id="profile-tab-reports" hidden>${renderReportsTab({ ...p, isOwn })}</div>
            </section>
        </div>

        ${
            isOwn
                ? `<dialog id="profile-edit-dialog" style="max-width:560px">
                       <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
                           <h3 style="margin:0;font-size:18px;font-weight:800">Chỉnh sửa trang cá nhân</h3>
                           <button type="button" id="edit-profile-close" class="fb-icon-btn" aria-label="Đóng">${icon('x', 'ico-sm', '2')}</button>
                       </div>
                       <form id="profile-edit-form" style="display:grid;gap:12px">
                           <div class="profile-avatar-card">
                               <div class="profile-avatar-box" id="edit-avatar-preview">${avatarHtml(p.avatarDataUrl, p.displayName)}</div>
                               <div class="profile-avatar-info">
                                   <strong>Ảnh đại diện</strong>
                                   <small>Ảnh đại diện sẽ được hiển thị công khai với mọi người</small>
                               </div>
                               <div class="profile-avatar-actions">
                                   <button type="button" id="edit-avatar-open" class="profile-upload-btn">
                                       ${icon('camera', 'ico-xs', '1.8')}
                                       <span>Đổi ảnh</span>
                                   </button>
                               </div>
                           </div>
                           <label>Tên hiển thị<input name="displayName" required minlength="2" maxlength="80" value="${esc(p.displayName)}"></label>
                           <label>Mô tả giới thiệu<textarea name="bio" rows="3" maxlength="500" placeholder="Giới thiệu ngắn về bạn hoặc khu vực thường xuyên hỗ trợ...">${esc(p.bio || '')}</textarea></label>
                           <div class="formgrid">
                               <label>Tỉnh / Thành phố<select name="provinceId" id="edit-province-select" data-initial="${esc(p.provinceId || '')}"><option value="">Đang tải...</option></select></label>
                               <label>Phường / Xã<select name="ward" id="edit-ward-select" data-initial="${esc(p.ward || '')}"><option value="">-- Chọn Phường / Xã --</option></select></label>
                           </div>
                           <label>Địa chỉ chi tiết (tùy chọn)<input name="addressDetail" maxlength="200" value="${esc(p.addressDetail || '')}" placeholder="Số nhà, đường, khu vực..."></label>
                           <div class="actions" style="justify-content:flex-end">
                               <button type="button" id="edit-profile-cancel" class="secondary">Hủy</button>
                               <button type="submit" class="primary">Lưu thay đổi</button>
                           </div>
                       </form>
                   </dialog>
                   <dialog id="profile-avatar-picker-dialog" class="avatar-picker-dialog">
                       <div class="avatar-picker-head">
                           <h2>Chọn ảnh đại diện</h2>
                           <button type="button" id="pap-close" class="avatar-picker-close" aria-label="Đóng">${icon('x', 'ico-sm')}</button>
                       </div>
                       <div class="avatar-picker-body">
                           <div class="avatar-picker-preview">
                               <div class="avatar-picker-preview-box" id="pap-preview-box">${avatarHtml(p.avatarDataUrl, p.displayName)}</div>
                               <div class="avatar-picker-preview-meta">
                                   <strong id="pap-preview-label">Ảnh hiện tại</strong>
                                   <small>Chọn avatar mẫu hoặc tải ảnh từ thiết bị, tối đa 2MB.</small>
                               </div>
                           </div>
                           <input type="file" id="pap-file" accept="image/jpeg,image/png,image/webp" hidden>
                           <div class="avatar-picker-grid" id="pap-grid"></div>
                       </div>
                       <div class="avatar-picker-footer">
                           <button type="button" id="pap-cancel" class="secondary">Hủy</button>
                           <button type="button" id="pap-apply" class="primary avatar-picker-save" disabled>Thay đổi</button>
                       </div>
                   </dialog>`
                : ''
        }
    </div>`;
}

export function mountPublicProfile(root, uid) {
    const pageEl = root.querySelector('.fb-profile-page');
    if (!pageEl) return () => {};

    const profileId = pageEl.dataset.profileId || uid;
    const savedAvatar = pageEl.dataset.currentAvatar || '';
    const userInitials = pageEl.dataset.initials || 'FB';
    let appliedAvatar = savedAvatar;
    let draftAvatar = null;
    let pickerDraft = savedAvatar;
    let presetCache = null;
    const presetLabels = new Map();

    const avatarDlg = pageEl.querySelector('#profile-avatar-picker-dialog');
    const papGrid = pageEl.querySelector('#pap-grid');
    const papPreviewBox = pageEl.querySelector('#pap-preview-box');
    const papPreviewLabel = pageEl.querySelector('#pap-preview-label');
    const papApplyBtn = pageEl.querySelector('#pap-apply');
    const papFile = pageEl.querySelector('#pap-file');

    function syncAvatarPicker() {
        if (papPreviewBox) {
            papPreviewBox.innerHTML = pickerDraft
                ? `<img src="${esc(pickerDraft)}" alt="Avatar">`
                : `<span>${esc(userInitials)}</span>`;
        }
        if (papPreviewLabel) {
            if (!pickerDraft) papPreviewLabel.textContent = 'Ảnh mặc định';
            else if (presetLabels.has(pickerDraft)) {
                papPreviewLabel.textContent = presetLabels.get(pickerDraft);
            } else {
                papPreviewLabel.textContent = 'Ảnh tải lên từ thiết bị';
            }
        }
        const isUpload = pickerDraft.startsWith('data:image/');
        for (const tile of papGrid?.querySelectorAll('.avatar-picker-tile') || []) {
            if (tile.dataset.avatarAction === 'upload') {
                tile.classList.toggle('is-selected', isUpload);
            } else {
                tile.classList.toggle('is-selected', (tile.dataset.avatarValue ?? '') === pickerDraft);
            }
        }
        if (papApplyBtn) {
            papApplyBtn.disabled = pickerDraft === appliedAvatar;
        }
    }

    async function openAvatarPicker() {
        if (!avatarDlg || !papGrid) return;
        pickerDraft = appliedAvatar;
        if (!presetCache) {
            try {
                const res = await get('/avatars');
                presetCache = Array.isArray(res?.items) ? res.items : [];
                presetLabels.clear();
                for (const it of presetCache) {
                    if (it?.url && it?.label) presetLabels.set(it.url, it.label);
                }
            } catch {
                presetCache = [];
            }
        }
        if (!papGrid.children.length) {
            const uploadTile = `<button type="button" class="avatar-picker-tile avatar-picker-upload" data-avatar-action="upload" aria-label="Tải ảnh lên">${icon('upload', 'ico-md', '1.8')}<span>Tải ảnh</span></button>`;
            const defaultTile = `<button type="button" class="avatar-picker-tile avatar-picker-default" data-avatar-value="" aria-label="Ảnh mặc định"><span class="avatar-picker-default-initials">${esc(userInitials)}</span></button>`;
            const presetTiles = presetCache
                .map(
                    (it) =>
                        `<button type="button" class="avatar-picker-tile" data-avatar-value="${esc(it.url)}" title="${esc(it.label || it.id)}"><img src="${esc(it.url)}" alt="${esc(it.label || '')}" loading="lazy"></button>`
                )
                .join('');
            papGrid.innerHTML = uploadTile + defaultTile + presetTiles;
        }
        syncAvatarPicker();
        avatarDlg.showModal();
    }

    pageEl.addEventListener('click', async (ev) => {
        const profilePageBtn = ev.target.closest('[data-profile-page]');
        if (profilePageBtn && !profilePageBtn.disabled) {
            const nextPage = Math.max(1, Math.floor(Number(profilePageBtn.dataset.profilePage) || 1));
            if (nextPage !== activeProfilePostsPage) {
                activeProfilePostsPage = nextPage;
                const postsPanel = pageEl.querySelector('#profile-tab-posts');
                if (postsPanel) {
                    postsPanel.innerHTML = renderPostsTab(activeProfilePosts, activeProfilePostsPage);
                    postsPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }
            return;
        }
        const tabBtn = ev.target.closest('[data-ptab]');
        if (tabBtn) {
            const target = tabBtn.dataset.ptab;
            pageEl.querySelectorAll('[data-ptab]').forEach((b) =>
                b.classList.toggle('is-active', b.dataset.ptab === target)
            );
            for (const name of ['posts', 'handovers', 'reports']) {
                const panel = pageEl.querySelector(`#profile-tab-${name}`);
                if (panel) panel.hidden = name !== target;
            }
            return;
        }

        if (ev.target.closest('#profile-share-btn')) {
            const shareUrl = `${location.origin}/users/${profileId}`;
            try {
                await navigator.clipboard?.writeText(shareUrl);
                toast('Đã sao chép liên kết trang cá nhân');
            } catch {
                toast('Không thể sao chép tự động.');
            }
            return;
        }

        const chatBtn = ev.target.closest('#profile-chat-btn');
        if (chatBtn) {
            chatBtn.disabled = true;
            try {
                const c = await post('/messenger/conversations', { peerUserId: profileId });
                nav('/messenger/' + c.id);
            } catch (err) {
                toast(err.message);
            } finally {
                chatBtn.disabled = false;
            }
            return;
        }

        const revBtn = ev.target.closest('[data-write-review]');
        if (revBtn) {
            openHandoverReviewModal({
                claimId: revBtn.dataset.writeReview,
                peerName: revBtn.dataset.peerName || 'đối phương',
                autoSkipOnDismiss: false,
                onDone: () => render(),
            });
            return;
        }

        if (ev.target.closest('#profile-edit-btn')) {
            const dlg = pageEl.querySelector('#profile-edit-dialog');
            if (!dlg) return;
            dlg.showModal();
            hydrateEditDialog(dlg);
            return;
        }

        if (ev.target.closest('#edit-profile-close') || ev.target.closest('#edit-profile-cancel')) {
            pageEl.querySelector('#profile-edit-dialog')?.close();
            return;
        }

        if (ev.target.closest('#edit-avatar-open') || ev.target.closest('#edit-avatar-preview')) {
            await openAvatarPicker();
            return;
        }

        if (ev.target.closest('#pap-close') || ev.target.closest('#pap-cancel')) {
            avatarDlg?.close();
            return;
        }

        const tile = ev.target.closest('.avatar-picker-tile');
        if (tile) {
            if (tile.dataset.avatarAction === 'upload') {
                papFile?.click();
                return;
            }
            pickerDraft = tile.dataset.avatarValue ?? '';
            syncAvatarPicker();
            return;
        }

        if (ev.target.closest('#pap-apply')) {
            appliedAvatar = pickerDraft;
            draftAvatar = pickerDraft;
            const prev = pageEl.querySelector('#edit-avatar-preview');
            if (prev) {
                prev.innerHTML = appliedAvatar
                    ? `<img src="${esc(appliedAvatar)}" alt="Avatar">`
                    : `<span>${esc(userInitials)}</span>`;
            }
            avatarDlg?.close();
        }
    });

    avatarDlg?.addEventListener('click', (e) => {
        if (e.target === avatarDlg) avatarDlg.close();
    });

    async function loadWardsSelect(wardSelect, areaId, initialWard = '') {
        if (!wardSelect) return;
        if (!areaId) {
            wardSelect.innerHTML = '<option value="">-- Chọn Phường / Xã --</option>';
            return;
        }
        try {
            const wards = await get(`/areas/${areaId}/wards`);
            wardSelect.innerHTML =
                '<option value="">-- Chọn Phường / Xã --</option>' +
                (wards || [])
                    .map(
                        (w) =>
                            `<option value="${esc(w.name)}"${w.name === initialWard ? ' selected' : ''}>${esc(w.name)}</option>`
                    )
                    .join('');
        } catch {
            wardSelect.innerHTML = '<option value="">-- Chọn Phường / Xã --</option>';
        }
    }

    async function hydrateEditDialog(dlg) {
        const provSelect = dlg.querySelector('#edit-province-select');
        const wardSelect = dlg.querySelector('#edit-ward-select');
        const initialProv = provSelect?.dataset.initial || '';
        const initialWard = wardSelect?.dataset.initial || '';

        if (provSelect && !provSelect.dataset.loaded) {
            provSelect.dataset.loaded = '1';
            try {
                const areas = await get('/areas');
                provSelect.innerHTML =
                    '<option value="">-- Chọn Tỉnh / Thành phố --</option>' +
                    (areas || [])
                        .map(
                            (a) =>
                                `<option value="${esc(a.id)}"${a.id === initialProv ? ' selected' : ''}>${esc(a.name)}</option>`
                        )
                        .join('');
                if (initialProv) await loadWardsSelect(wardSelect, initialProv, initialWard);
            } catch {}
            provSelect.addEventListener('change', () =>
                loadWardsSelect(wardSelect, provSelect.value, '')
            );
        }
    }

    papFile?.addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 2 * 1024 * 1024) {
            toast('Ảnh đại diện tối đa 2MB.');
            e.target.value = '';
            return;
        }
        try {
            pickerDraft = await compressAvatar(file);
            syncAvatarPicker();
        } catch (err) {
            toast(err.message);
        } finally {
            e.target.value = '';
        }
    });

    pageEl.querySelector('#profile-edit-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const submitBtn = form.querySelector('button[type=submit]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            const fd = new FormData(form);
            const payload = {
                displayName: String(fd.get('displayName') || '').trim(),
                bio: String(fd.get('bio') || '').trim(),
                provinceId: String(fd.get('provinceId') || ''),
                ward: String(fd.get('ward') || ''),
                addressDetail: String(fd.get('addressDetail') || '').trim(),
                ...(draftAvatar !== null ? { avatarDataUrl: draftAvatar } : {}),
            };
            const res = await api('/me', 'PATCH', payload);
            setUser(res.data);
            writeSettingsCache(res.data?.id, { me: res.data });
            header();
            pageEl.querySelector('#profile-edit-dialog')?.close();
            toast('Đã cập nhật trang cá nhân.');
            render();
        } catch (err) {
            toast(err.message);
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    pageEl.querySelector('#user-report-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const submitBtn = form.querySelector('button[type=submit]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            const fd = new FormData(form);
            await post(`/users/${profileId}/reports`, {
                category: String(fd.get('category') || '').trim(),
                reason: String(fd.get('reason') || '').trim(),
            });
            form.reset();
            toast('Đã gửi báo cáo tới quản trị viên.');
            render();
        } catch (err) {
            toast(err.message);
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    return () => {};
}
