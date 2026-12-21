import { user } from '../../../services/api.js';
import { esc } from '../../../components/ui.js';
import { icon, initials, starIcon } from '../../../components/icons.js';
import { formatDate, formatNumber, t } from '../../../utils/preferences.js';

export function formatJoined(iso) {
    if (!iso) return t('profile.joinedRecent');
    return formatDate(iso, { month: 'long', year: 'numeric' });
}

export function avatarHtml(avatarUrl, name) {
    if (avatarUrl) return `<img src="${esc(avatarUrl)}" alt="${esc(name)}">`;
    return `<span>${esc(initials(name || 'FB'))}</span>`;
}

function renderHeroCoverSvg() {
    return `<svg viewBox="0 0 1200 160" preserveAspectRatio="none" fill="none" aria-hidden="true">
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
    </svg>`;
}

function renderHeroPrimaryAction(isOwn) {
    if (isOwn) {
        return `<button type="button" id="profile-edit-btn" class="primary fb-profile-cta-btn">
            ${icon('edit', 'ico-xs', '2')}<span>${esc(t('profile.editProfile'))}</span>
        </button>`;
    }
    if (user) {
        return `<button type="button" id="profile-chat-btn" class="primary fb-profile-cta-btn">
            ${icon('messageSquare', 'ico-xs', '2')}<span>${esc(t('profile.messageNow'))}</span>
        </button>`;
    }
    return `<a href="/login?next=${encodeURIComponent(location.pathname)}" data-nav class="primary fb-profile-cta-btn">
        ${icon('messageSquare', 'ico-xs', '2')}<span>${esc(t('profile.loginToMessage'))}</span>
    </a>`;
}

export function renderProfileHero(p, { isOwn, handle, repDisplay }) {
    const onlineClass = p.online ? ' is-online' : '';
    return `<section class="fb-profile-hero">
        <div class="fb-profile-cover">${renderHeroCoverSvg()}</div>
        <div class="fb-profile-head-inner">
            <div class="fb-profile-top-row">
                <div class="fb-profile-id">
                    <div class="fb-profile-avatar-lg">
                        ${avatarHtml(p.avatarDataUrl, p.displayName)}
                        <span class="fb-online-dot fb-profile-online-dot${onlineClass}"></span>
                    </div>
                    <div class="fb-profile-id-meta">
                        <div class="fb-profile-name-row"><h1>${esc(p.displayName)}</h1></div>
                        <p class="fb-profile-id-sub">${esc(handle)} · ${esc(t('profile.joinedAt', { date: formatJoined(p.joinedAt) }))}</p>
                    </div>
                </div>
                <div class="fb-profile-actions">
                    ${renderHeroPrimaryAction(isOwn)}
                    <button type="button" id="profile-share-btn" class="fb-util-btn fb-profile-share-btn">
                        ${icon('share2', 'ico-xs', '2')}<span>${esc(t('profile.share'))}</span>
                    </button>
                </div>
            </div>
            <div class="fb-profile-stats">
                <div class="fb-stat-box">
                    <div class="fb-stat-val fb-stat-val-sm">${esc(p.stats.address)}</div>
                    <span class="fb-stat-label">${esc(t('profile.statAddress'))}</span>
                </div>
                <div class="fb-stat-box">
                    <div class="fb-stat-val is-handover">${esc(formatNumber(p.stats.completedHandovers))}</div>
                    <span class="fb-stat-label">${esc(t('profile.statHandovers'))}</span>
                </div>
                <div class="fb-stat-box">
                    <div class="fb-stat-val is-star">${starIcon(true, 'ico-sm')}<span>${esc(repDisplay)}</span></div>
                    <span class="fb-stat-label">${esc(t('profile.statReputation'))}</span>
                </div>
                <div class="fb-stat-box">
                    <div class="fb-stat-val is-report">${esc(formatNumber(p.stats.reportCount))}</div>
                    <span class="fb-stat-label">${esc(t('profile.statReports'))}</span>
                </div>
            </div>
        </div>
    </section>`;
}

export function renderProfileSidebar(p) {
    const badgesHtml = p.badges.length
        ? p.badges.map((b) => `<span class="fb-tag-pill">${esc(b)}</span>`).join('')
        : `<span class="fb-tag-pill is-neutral">${esc(t('profile.communityMember'))}</span>`;
    return `<aside class="fb-profile-aside">
        <div class="fb-card">
            <h2 class="fb-profile-side-title">${esc(t('profile.aboutTitle'))}</h2>
            <p class="fb-profile-bio">${esc(p.bio || t('profile.noBio'))}</p>
        </div>
        <div class="fb-card">
            <h2 class="fb-profile-side-title fb-profile-side-title-badges">${esc(t('profile.badgesTitle'))}</h2>
            <div class="fb-tag-pills">${badgesHtml}</div>
        </div>
    </aside>`;
}
