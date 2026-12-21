import { get, refresh, user, setApiCache } from '../../services/api.js';
import { esc } from '../../components/ui.js';
import { initials } from '../../components/icons.js';
import { formatNumber, t } from '../../utils/preferences.js';
import { renderProfileHero, renderProfileSidebar } from './public-profile/header-view.js';
import { renderPostsTab, renderHandoversTab, renderReportsTab } from './public-profile/tabs-view.js';
import { renderProfileEditDialogs } from './public-profile/edit-dialog.js';
import { setProfilePostsState } from './public-profile/mount.js';

export { mountPublicProfile } from './public-profile/mount.js';

export async function publicProfile(uid, { signal } = {}) {
    const cacheKey = uid === 'me' ? '/me/profile' : `/users/${encodeURIComponent(uid)}/profile`;
    let p = await get(cacheKey, { signal });
    if (uid !== 'me' && user && !p.isOwn && user.id === p.id && (await refresh())) {
        p = await get(cacheKey, { signal });
    }
    setApiCache(cacheKey, { data: p });
    const isOwn = uid === 'me' || Boolean(p.isOwn || (user && user.id === p.id));
    const repDisplay =
        p.stats.reputationAverage !== null
            ? t('profile.ratingValue', {
                  avg: formatNumber(Number(p.stats.reputationAverage), {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                  }),
              })
            : t('profile.noRating');
    const handle = p.username ? `@${p.username}` : t('profile.defaultHandle');
    const userInitials = initials(p.displayName || p.username || 'FB');
    const posts = Array.isArray(p.posts) ? p.posts : [];
    setProfilePostsState(posts);

    return `
    <div class="fb-profile-page" data-profile-id="${esc(p.id)}" data-is-own="${isOwn ? '1' : '0'}" data-current-avatar="${esc(p.avatarDataUrl || '')}" data-initials="${esc(userInitials)}">
        ${renderProfileHero(p, { isOwn, handle, repDisplay })}
        <div class="fb-profile-body">
            ${renderProfileSidebar(p)}
            <section class="fb-profile-main">
                <div class="fb-profile-tabs" role="tablist">
                    <button type="button" class="fb-profile-tab is-active" data-ptab="posts">${esc(t('profile.tabPosts', { count: formatNumber(posts.length) }))}</button>
                    <button type="button" class="fb-profile-tab" data-ptab="handovers">${esc(t('profile.tabHandovers', { count: formatNumber(p.handovers.length) }))}</button>
                    <button type="button" class="fb-profile-tab" data-ptab="reports">${esc(t('profile.tabReports', { count: formatNumber(p.reports.length) }))}</button>
                </div>
                <div id="profile-tab-posts">${renderPostsTab(posts, 1)}</div>
                <div id="profile-tab-handovers" hidden>${renderHandoversTab(p.handovers, isOwn)}</div>
                <div id="profile-tab-reports" hidden>${renderReportsTab({ ...p, isOwn })}</div>
            </section>
        </div>
        ${renderProfileEditDialogs(p, isOwn)}
    </div>`;
}
