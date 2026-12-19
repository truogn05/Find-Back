import { get, user } from '../../services/api.js';
import { catalogs } from './catalogs.js';
import { renderPostFormMarkup, splitVnDateTime } from './form/template.js';

export { mountPostForm } from './form/mount.js';

export async function postForm(pid) {
    const [cats, areas] = await catalogs();
    const p = pid ? await get('/posts/' + pid) : null;
    const isEdit = Boolean(p);
    const defaultType =
        p?.type ||
        (new URLSearchParams(location.search).get('type') === 'FOUND' ? 'FOUND' : 'LOST');
    const { date: defaultDate, time: defaultTime } = splitVnDateTime(p?.eventAt);

    return renderPostFormMarkup({
        p,
        cats,
        areas,
        isEdit,
        defaultType,
        selectedCategoryId: p?.categoryId || '',
        defaultDate,
        defaultTime,
        initContactName: p ? p.contactName || '' : user?.displayName || '',
        initContactPhone: p ? p.contactPhone || '' : user?.phone || '',
        initContactNote: p ? p.contactNote || '' : user?.email || '',
        initHideContact: Boolean(p?.hideContact),
        hasReward: defaultType === 'LOST' && Boolean(p?.hasReward),
        titleVal: p?.title || '',
        areaName: p ? areas.find((a) => a.id === p.areaId)?.name || '' : '',
    });
}
