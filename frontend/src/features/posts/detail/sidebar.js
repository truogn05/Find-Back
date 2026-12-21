import { user } from '../../../services/api.js';
import { link, btn, esc, names } from '../../../components/ui.js';
import { icon, initials } from '../../../components/icons.js';
import { relativeTime } from '../../../utils/format.js';
import { formatNumber, t } from '../../../utils/preferences.js';

function renderOwnerAdminActions(p, ctx) {
    const parts = [];
    if (ctx.canEditOrClose) {
        parts.push(link(`/posts/${ctx.pid}/edit`, t('post.editPost'), 'secondary'));
        parts.push(btn(t('post.closePost'), 'post-close', 'danger', { id: ctx.pid, version: p.version }));
    }
    if (ctx.canViewMatches) {
        parts.push(link(`/me/posts/${ctx.pid}/matches`, t('post.viewMatches'), 'secondary'));
    }
    if (ctx.canModeratePending) {
        parts.push(btn(t('post.approvePost'), 'moderate', 'primary', { id: ctx.pid, version: p.version, action: 'APPROVE' }));
        parts.push(btn(t('post.rejectPost'), 'moderate', 'danger', { id: ctx.pid, version: p.version, action: 'REJECT' }));
    }
    if (ctx.canHide) {
        parts.push(btn(t('post.hidePost'), 'moderate', 'danger', { id: ctx.pid, version: p.version, action: 'HIDE' }));
    }
    return parts.length ? `<div class="actions fb-owner-actions">${parts.join('')}</div>` : '';
}

function renderContactDetails(p) {
    if (p.hideContact) {
        return `<div class="fb-detail-contact-hidden">${esc(t('post.contactHidden'))}</div>`;
    }
    if (!p.contactName && !p.contactNote) return '';
    const nameRow = p.contactName
        ? `<div><strong>${esc(t('post.contactNameLabel'))}</strong> ${esc(p.contactName)}</div>`
        : '';
    const noteRow = p.contactNote
        ? `<div><strong>${esc(t('post.contactNoteLabel'))}</strong> ${esc(p.contactNote)}</div>`
        : '';
    return `<div class="fb-detail-contact-box">${nameRow}${noteRow}</div>`;
}

function renderCtaButtons(p, ctx) {
    const parts = [];
    if (ctx.canMessage) {
        parts.push(`<button type="button" class="fb-btn-primary" data-act="v2-conversation" data-id="${esc(ctx.pid)}">
            ${icon('messageSquare', 'ico-sm', '2')}<span>${esc(t('post.messageAuthor', { name: p.authorName }))}</span>
        </button>`);
    }
    if (ctx.canClaim) {
        parts.push(`<button type="button" id="detail-open-claim-btn" class="fb-btn-accent">
            ${icon('checkSquare', 'ico-sm', '2')}<span>${esc(t('post.claimOwnerBtn'))}</span>
        </button>`);
    }
    if (ctx.canReportFound) {
        parts.push(`<button type="button" id="detail-found-chat-btn" class="fb-btn-accent">
            ${icon('checkSquare', 'ico-sm', '2')}<span>${esc(t('post.foundItBtn'))}</span>
        </button>`);
    }
    if (!user) {
        parts.push(`<a href="/login?next=${encodeURIComponent('/posts/' + ctx.pid)}" data-nav class="fb-btn-primary">
            ${icon('messageSquare', 'ico-sm', '2')}<span>${esc(t('post.loginToContact'))}</span>
        </a>`);
    }
    if (ctx.phoneDisplay) {
        parts.push(`<button type="button" id="detail-phone-btn" class="fb-phone-btn" data-phone="${esc(ctx.effectivePhone)}">
            ${icon('phone', 'ico-sm', '1.8')}<span>${esc(ctx.phoneDisplay)}</span>
            <span class="fb-phone-hint">${esc(t('post.clickToCopy'))}</span>
        </button>`);
    }
    return parts.join('') + renderContactDetails(p);
}

export function renderActionCard(p, ctx) {
    const typeClass = p.type === 'FOUND' ? 'is-found' : 'is-lost';
    const rewardChip = p.hasReward
        ? `<span class="fb-chip-badge is-reward">${icon('gift', 'ico-2xs', '2')}<span>${esc(t('explore.hasReward'))}</span></span>`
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
                <span>${icon('eye', 'ico-xs', '1.8')}<span>${esc(t('post.viewCount', { count: formatNumber(p.viewCount || 0) }))}</span></span>
                <span>${icon('clock', 'ico-xs', '1.8')}<span>${esc(t('post.postedAgo', { time: relativeTime(p.createdAt) }))}</span></span>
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
    const statusText = t(p.authorOnline ? 'post.online' : 'post.offline');
    const verifiedIcon = p.authorVerified ? icon('shieldCheck', 'ico-sm', '2') : '';

    return `
        <section class="fb-card">
            <span class="fb-author-card-head">${esc(t('post.authorSection'))}</span>
            <a href="/users/${esc(p.authorId)}" data-nav class="fb-author-link">
                <div class="fb-avatar-box">${avatarHtml}<span class="fb-online-dot${onlineClass}"></span></div>
                <div class="fb-author-meta">
                    <span class="fb-author-name"><span>${esc(p.authorName)}</span>${verifiedIcon}</span>
                    <span class="fb-author-sub">${esc(ctx.authorHandle)} · ${esc(statusText)}</span>
                </div>
                ${icon('chevronRight', 'ico-sm', '2')}
            </a>
            <div class="fb-author-stats">
                <div class="fb-author-stat"><strong>${formatNumber(p.authorStats?.postsCount || 0)}</strong><span>${esc(t('post.statsPosts'))}</span></div>
                <div class="fb-author-stat"><strong class="fb-stat-success">${formatNumber(p.authorStats?.completedHandovers || 0)}</strong><span>${esc(t('post.statsHandovers'))}</span></div>
                <div class="fb-author-stat"><strong>${ctx.joinedYear}</strong><span>${esc(t('post.statsJoined'))}</span></div>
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
                    <h2 class="fb-section-title fb-map-card-title">${icon('mapPin', 'ico-md', '1.8')}<span>${esc(t('post.approxLocation'))}</span></h2>
                    <p class="fb-map-card-sub">${esc(t('post.mapRadiusSub', { area: ctx.areaText, radius }))}</p>
                </div>
                <a href="https://www.google.com/maps?q=${lat},${lng}" target="_blank" rel="noopener noreferrer" class="fb-util-btn">
                    ${icon('externalLink', 'ico-xs', '2')}<span>${esc(t('post.openGoogleMaps'))}</span>
                </a>
            </div>
            <div id="post-mini-map" class="fb-mini-map" data-lat="${lat}" data-lng="${lng}" data-radius="${radius}"></div>
        </section>`;
}

export function renderSafetyCard() {
    return `
        <section class="fb-safety-card">
            <h3>${icon('shieldCheck', 'ico-sm', '2')}<span>${esc(t('post.safetyTitle'))}</span></h3>
            <ul class="fb-safety-list">
                <li>${icon('check', 'ico-xs', '2.2')}<span>${esc(t('post.safetyTip1'))}</span></li>
                <li>${icon('check', 'ico-xs', '2.2')}<span>${esc(t('post.safetyTip2'))}</span></li>
                <li>${icon('check', 'ico-xs', '2.2')}<span>${esc(t('post.safetyTip3'))}</span></li>
            </ul>
        </section>`;
}
