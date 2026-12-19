import { user } from '../../../services/api.js';
import { link, btn, esc, names } from '../../../components/ui.js';
import { icon, initials } from '../../../components/icons.js';
import { relativeTime } from '../../../utils/format.js';

function renderOwnerAdminActions(p, ctx) {
    const parts = [];
    if (ctx.canEditOrClose) {
        parts.push(link(`/posts/${ctx.pid}/edit`, 'Sửa tin', 'secondary'));
        parts.push(btn('Đóng tin', 'post-close', 'danger', { id: ctx.pid, version: p.version }));
    }
    if (ctx.canViewMatches) {
        parts.push(link(`/me/posts/${ctx.pid}/matches`, 'Gợi ý đối ứng', 'secondary'));
    }
    if (ctx.canModeratePending) {
        parts.push(
            btn('Duyệt tin', 'moderate', 'primary', {
                id: ctx.pid,
                version: p.version,
                action: 'APPROVE',
            })
        );
        parts.push(
            btn('Từ chối', 'moderate', 'danger', {
                id: ctx.pid,
                version: p.version,
                action: 'REJECT',
            })
        );
    }
    if (ctx.canHide) {
        parts.push(
            btn('Ẩn tin', 'moderate', 'danger', {
                id: ctx.pid,
                version: p.version,
                action: 'HIDE',
            })
        );
    }
    return parts.length ? `<div class="actions fb-owner-actions">${parts.join('')}</div>` : '';
}

function renderContactDetails(p) {
    if (p.hideContact) {
        return '<div class="fb-detail-contact-hidden">Thông tin liên hệ được ẩn — vui lòng nhắn tin trực tiếp qua FindBack.</div>';
    }
    if (!p.contactName && !p.contactNote) return '';
    const nameRow = p.contactName
        ? `<div><strong>Người liên hệ:</strong> ${esc(p.contactName)}</div>`
        : '';
    const noteRow = p.contactNote
        ? `<div><strong>Liên hệ khác:</strong> ${esc(p.contactNote)}</div>`
        : '';
    return `<div class="fb-detail-contact-box">${nameRow}${noteRow}</div>`;
}

function renderCtaButtons(p, ctx) {
    const parts = [];
    if (ctx.canMessage) {
        parts.push(`<button type="button" class="fb-btn-primary" data-act="v2-conversation" data-id="${esc(ctx.pid)}">
            ${icon('messageSquare', 'ico-sm', '2')}<span>Nhắn tin cho ${esc(p.authorName)}</span>
        </button>`);
    }
    if (ctx.canClaim) {
        parts.push(`<button type="button" id="detail-open-claim-btn" class="fb-btn-accent">
            ${icon('checkSquare', 'ico-sm', '2')}<span>Tôi là chủ món đồ này</span>
        </button>`);
    }
    if (ctx.canReportFound) {
        parts.push(`<button type="button" id="detail-found-chat-btn" class="fb-btn-accent">
            ${icon('checkSquare', 'ico-sm', '2')}<span>Tôi đã nhặt được món đồ này</span>
        </button>`);
    }
    if (!user) {
        parts.push(`<a href="/login?next=${encodeURIComponent('/posts/' + ctx.pid)}" data-nav class="fb-btn-primary">
            ${icon('messageSquare', 'ico-sm', '2')}<span>Đăng nhập để liên hệ & nhận đồ</span>
        </a>`);
    }
    if (ctx.phoneDisplay) {
        parts.push(`<button type="button" id="detail-phone-btn" class="fb-phone-btn" data-phone="${esc(ctx.effectivePhone)}">
            ${icon('phone', 'ico-sm', '1.8')}<span>${esc(ctx.phoneDisplay)}</span>
            <span class="fb-phone-hint">Bấm để sao chép</span>
        </button>`);
    }
    return parts.join('') + renderContactDetails(p);
}

export function renderActionCard(p, ctx) {
    const typeClass = p.type === 'FOUND' ? 'is-found' : 'is-lost';
    const rewardChip = p.hasReward
        ? `<span class="fb-chip-badge is-reward">${icon('gift', 'ico-2xs', '2')}<span>Có hậu tạ</span></span>`
        : '';
    const modNotice = p.moderationReason
        ? `<div class="notice warn">${esc(p.moderationReason)}</div>`
        : '';
    const closeNotice = p.closeReason ? `<div class="notice">${esc(p.closeReason)}</div>` : '';

    return `
        <section class="fb-card">
            <div class="fb-action-badges">
                <span class="fb-chip-badge ${typeClass}">${esc(names[p.type] || p.type)}</span>
                <span class="fb-chip-badge is-status">${esc(names[p.status] || p.status)}</span>
                ${rewardChip}
            </div>
            <h1 class="fb-detail-title">${esc(p.title)}</h1>
            <div class="fb-detail-meta">
                <span>${icon('eye', 'ico-xs', '1.8')}<span>${Number(p.viewCount || 0)} lượt xem</span></span>
                <span>${icon('clock', 'ico-xs', '1.8')}<span>Đăng ${esc(relativeTime(p.createdAt))}</span></span>
            </div>
            ${modNotice}
            ${closeNotice}
            <div class="fb-cta-stack">${renderCtaButtons(p, ctx)}</div>
            ${renderOwnerAdminActions(p, ctx)}
        </section>`;
}

export function renderAuthorCard(p, ctx) {
    const avatarHtml = p.authorAvatar
        ? `<img src="${esc(p.authorAvatar)}" alt="${esc(p.authorName)}">`
        : `<span>${esc(initials(p.authorName || 'FB'))}</span>`;
    const onlineClass = p.authorOnline ? ' is-online' : '';
    const statusText = p.authorOnline ? 'Đang hoạt động' : 'Ngoại tuyến';
    const verifiedIcon = p.authorVerified ? icon('shieldCheck', 'ico-sm', '2') : '';

    return `
        <section class="fb-card">
            <span class="fb-author-card-head">Thông tin người đăng</span>
            <a href="/users/${esc(p.authorId)}" data-nav class="fb-author-link">
                <div class="fb-avatar-box">${avatarHtml}<span class="fb-online-dot${onlineClass}"></span></div>
                <div class="fb-author-meta">
                    <span class="fb-author-name"><span>${esc(p.authorName)}</span>${verifiedIcon}</span>
                    <span class="fb-author-sub">${esc(ctx.authorHandle)} · ${statusText}</span>
                </div>
                ${icon('chevronRight', 'ico-sm', '2')}
            </a>
            <div class="fb-author-stats">
                <div class="fb-author-stat"><strong>${Number(p.authorStats?.postsCount || 0)}</strong><span>Tin đã đăng</span></div>
                <div class="fb-author-stat"><strong class="fb-stat-success">${Number(p.authorStats?.completedHandovers || 0)}</strong><span>Bàn giao tốt</span></div>
                <div class="fb-author-stat"><strong>${ctx.joinedYear}</strong><span>Tham gia</span></div>
            </div>
        </section>`;
}

export function renderMapCard(p, ctx) {
    if (!p.location) return '';
    const lat = Number(p.location.lat);
    const lng = Number(p.location.lng);
    const radius = Number(p.location.precision_m || 150);

    return `
        <section class="fb-card">
            <div class="fb-detail-topbar fb-map-card-head">
                <div>
                    <h2 class="fb-section-title fb-map-card-title">${icon('mapPin', 'ico-md', '1.8')}<span>Vị trí gần đúng</span></h2>
                    <p class="fb-map-card-sub">${esc(ctx.areaText)} · Bán kính hiển thị ±${radius}m</p>
                </div>
                <a href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" rel="noopener noreferrer" class="fb-util-btn">
                    ${icon('externalLink', 'ico-xs', '2')}<span>Mở Google Maps</span>
                </a>
            </div>
            <div id="post-mini-map" class="fb-mini-map" data-lat="${lat}" data-lng="${lng}" data-radius="${radius}"></div>
        </section>`;
}

export function renderSafetyCard() {
    return `
        <section class="fb-safety-card">
            <h3>${icon('shieldCheck', 'ico-sm', '2')}<span>Bàn giao an toàn cùng FindBack</span></h3>
            <ul class="fb-safety-list">
                <li>${icon('check', 'ico-xs', '2.2')}<span>Kiểm tra số seri hoặc đặc điểm riêng tư trực tiếp khi gặp mặt để xác minh đúng món đồ.</span></li>
                <li>${icon('check', 'ico-xs', '2.2')}<span>Ưu tiên hẹn tại nơi công cộng đông người hoặc Điểm tiếp nhận của FindBack.</span></li>
                <li>${icon('check', 'ico-xs', '2.2')}<span>Tuyệt đối không chuyển tiền chuộc hoặc đặt cọc trước khi kiểm tra tận tay.</span></li>
            </ul>
        </section>`;
}
