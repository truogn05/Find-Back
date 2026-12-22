import { get, user, setApiCache } from '../../../services/api.js';
import { opts, esc } from '../../../components/ui.js';
import { formatPhoneDisplay } from '../../../utils/format.js';
import { t, tCategory } from '../../../utils/preferences.js';

export async function loadDetail(pid, signal) {
    const [p, ownLost] = await Promise.all([
        get('/posts/' + pid, { signal }),
        user
            ? get('/me/posts?type=LOST&status=OPEN&limit=50', { signal }).catch(() => [])
            : Promise.resolve([]),
    ]);
    setApiCache('/posts/' + pid, { data: p });
    return { p, ownLost: Array.isArray(ownLost) ? ownLost : [] };
}

function buildTags(p) {
    return [
        { label: tCategory(p.categoryName), neutral: false },
        p.ward ? { label: p.ward, neutral: false } : null,
        p.areaName ? { label: p.areaName, neutral: true } : null,
        p.type === 'LOST' && p.hasReward ? { label: t('explore.hasReward'), neutral: false } : null,
    ].filter(Boolean);
}

export function buildDetailContext(p, ownLost, pid) {
    const own = user?.id === p.authorId;
    const adm = user?.role === 'ADMIN';
    const isActiveStatus = ['OPEN', 'RESERVED'].includes(p.status);
    const canEditOrClose = own && ['OPEN', 'PENDING', 'REJECTED'].includes(p.status);
    const canDelete = own && !['RESERVED', 'RESOLVED'].includes(p.status);
    const canViewMatches = own && p.status === 'OPEN';
    const canModeratePending = adm && p.status === 'PENDING';
    const canHide = adm && !['RESERVED', 'HIDDEN'].includes(p.status);
    const canMessage = Boolean(user && !own && isActiveStatus);
    const canClaim = Boolean(user && !own && p.type === 'FOUND' && p.status === 'OPEN');
    const canReportFound = Boolean(user && !own && p.type === 'LOST' && isActiveStatus);
    const canReembed =
        own &&
        Array.isArray(p.images) &&
        p.images.some((i) => !i.hasEmbedding) &&
        ['OPEN', 'PENDING', 'REJECTED'].includes(p.status);

    const effectivePhone = p.hideContact ? '' : p.contactPhone || p.authorPhone || '';
    const lostOptionsHtml = canClaim
        ? opts(
              ownLost.map((x) => ({ id: x.id, name: x.title })),
              '',
              t('post.noLink')
          )
        : '';

    return {
        pid,
        own,
        adm,
        canEditOrClose,
        canDelete,
        canViewMatches,
        canModeratePending,
        canHide,
        canMessage,
        canClaim,
        canReportFound,
        canReembed,
        areaText: [p.ward, p.areaName].filter(Boolean).join(', ') || t('common.notUpdated'),
        joinedYear: p.authorCreatedAt
            ? new Date(p.authorCreatedAt).getFullYear()
            : new Date().getFullYear(),
        authorHandle: p.authorUsername ? `@${p.authorUsername}` : t('post.memberHandleFallback'),
        effectivePhone,
        phoneDisplay: formatPhoneDisplay(effectivePhone),
        hasImages: Array.isArray(p.images) && p.images.length > 0,
        isPrivateGallery: !isActiveStatus,
        tags: buildTags(p),
        lostOptionsHtml,
    };
}

export function pageDataAttrs(p, ctx) {
    return [
        `data-post-id="${esc(ctx.pid)}"`,
        `data-post-type="${esc(p.type)}"`,
        `data-post-title="${esc(p.title)}"`,
        `data-post-private="${ctx.isPrivateGallery ? '1' : '0'}"`,
    ].join(' ');
}
