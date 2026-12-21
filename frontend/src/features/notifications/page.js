import { api } from '../../services/api.js';
import { head, btn, esc, date, link, empty, pager } from '../../components/ui.js';
import { t } from '../../utils/preferences.js';

function notifLabel(type) {
    const key = `notifType.${type}`;
    const label = t(key);
    return label === key ? type : label;
}

function notificationLink(payload) {
    if (payload.conversationId) return link('/messenger/' + payload.conversationId, t('notifications.viewMessage'));
    if (payload.claimId) return link('/claims/' + payload.claimId, t('notifications.viewClaim'));
    if (payload.postId) return link('/posts/' + payload.postId, t('notifications.viewPost'));
    return '';
}

function renderNotificationRow(n) {
    const newBadge = !n.read_at ? `<span class="badge found">${esc(t('notifications.badgeNew'))}</span>` : '';
    const readBtn = !n.read_at ? btn(t('notifications.markRead'), 'read', 'secondary', { id: n.id }) : '';
    return `<div class="listrow"><div><h3>${esc(notifLabel(n.type))} ${newBadge}</h3><p>${esc(date(n.created_at))}</p>${notificationLink(n.payload)}</div>${readBtn}</div>`;
}

export async function notifications() {
    const r = await api('/notifications?' + location.search.slice(1));
    const listHtml = r.data.length
        ? r.data.map(renderNotificationRow).join('')
        : empty(t('notifications.empty'));
    return (
        head(t('notifications.title')) +
        `<div class="actions fb-list-actions">${btn(t('notifications.markAllRead'), 'read-all')}</div><div class="list">${listHtml}</div>${pager(r.meta)}`
    );
}
