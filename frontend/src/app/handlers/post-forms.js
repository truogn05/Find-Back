import { $ } from '../../utils/dom.js';
import { api, post, user } from '../../services/api.js';
import { toast } from '../../components/toast.js';
import { cards } from '../../components/post-card.js';
import { viewState } from '../../stores/view-state.js';
import { embed } from '../../features/matching/embedder.js';
import { readLocation } from '../../features/map/map.js';
import { t } from '../../utils/preferences.js';
import { nav } from '../router.js';

function validateFiles(files) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (files.length > 3 || files.some((x) => x.size > 5 * 1024 * 1024 || !allowed.includes(x.type))) {
        throw Error(t('postFormMsg.invalidFiles'));
    }
}

async function extractFeatures(files, useAI) {
    const features = [];
    for (const [i, file] of files.entries()) {
        if (!useAI) {
            features.push({ embedding: null });
            continue;
        }
        $('#ai-progress').textContent = t('matching.processingImage', {
            current: i + 1,
            total: files.length,
        });
        try {
            features.push(await embed(file));
        } catch (err) {
            features.push({ embedding: null });
            $('#ai-progress').textContent = t('matching.aiUnavailable', { msg: err.message });
        }
    }
    return features;
}

export async function handlePostOrImageSearch(f, a, b) {
    const files = [...f.querySelector('[name=images]').files];
    validateFiles(files);
    if (a !== 'post') {
        $('#ai-progress').textContent = t('matching.extracting');
        const v = await embed(files[0]);
        const r = await post('/search/image', {
            ...v,
            type: b.type,
            filters: Object.fromEntries(
                ['categoryId', 'areaId', 'from', 'to'].filter((k) => b[k]).map((k) => [k, b[k]])
            ),
        });
        $('#ai-progress').textContent = t('matching.processed');
        $('#results').innerHTML =
            `<div class="notice">${t('matching.resultsNotice')}</div>` + cards(r);
        return;
    }

    if (!b.categoryId) throw Error(t('postFormMsg.requireCategory'));
    const keepImageIds = new FormData(f).getAll('keep');
    if (b.type === 'FOUND' && files.length === 0 && keepImageIds.length === 0) {
        throw Error(t('postFormMsg.requireFoundPhoto'));
    }
    const eventAt =
        b.eventDate && b.eventTime
            ? `${b.eventDate}T${b.eventTime}:00+07:00`
            : b.eventAt
              ? b.eventAt + ':00+07:00'
              : '';
    if (!eventAt) throw Error(t('postFormMsg.requireDateTime'));
    const wardSearchVal = f.querySelector('#ward-search')?.value.trim() || '';
    if (wardSearchVal && !b.ward && !(b.type === 'LOST' && (wardSearchVal === 'Không rõ' || wardSearchVal === t('ward.unknownShort')))) {
        throw Error(t('postFormMsg.requireValidWard'));
    }

    const features = await extractFeatures(files, Boolean(b.useAI));
    const form = new FormData();
    const pid = f.dataset.id;
    form.append(
        'payload',
        JSON.stringify({
            type: b.type,
            title: b.title,
            description: b.description,
            categoryId: b.categoryId,
            areaId: b.areaId,
            ward: b.ward || null,
            locationDetail: b.locationDetail || null,
            hasReward: b.type === 'LOST' && !!b.hasReward,
            contactName: b.contactName || null,
            contactPhone: b.contactPhone || null,
            contactNote: b.contactNote || null,
            hideContact: !!b.hideContact,
            eventAt,
            keepImageIds,
            imageFeatures: features,
            location: readLocation(b),
            version: Number(f.dataset.version),
        })
    );
    files.forEach((x) => form.append('images', x));
    const r = await api(pid ? '/posts/' + pid : '/posts', pid ? 'PATCH' : 'POST', form);
    if (!pid && user?.id) {
        try {
            localStorage.removeItem('findback-draft:' + user.id);
        } catch {}
    }
    toast(
        t(
            features.some((x) => !x.embedding) && b.useAI
                ? 'postFormMsg.publishedPartialAi'
                : 'postFormMsg.publishedSuccess'
        )
    );
    viewState.beforeLeave = null;
    nav('/posts/' + r.data.id, false, { skipGuard: true });
}
