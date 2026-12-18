import { $ } from '../../utils/dom.js';
import { api, post, user } from '../../services/api.js';
import { toast } from '../../components/toast.js';
import { cards } from '../../components/post-card.js';
import { viewState } from '../../stores/view-state.js';
import { embed } from '../../features/matching/embedder.js';
import { readLocation } from '../../features/map/map.js';
import { nav } from '../router.js';

function validateFiles(files) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (files.length > 3 || files.some((x) => x.size > 5 * 1024 * 1024 || !allowed.includes(x.type))) {
        throw Error('Chỉ nhận tối đa 3 ảnh JPEG/PNG/WebP, 5 MB/ảnh.');
    }
}

async function extractFeatures(files, useAI) {
    const features = [];
    for (const [i, file] of files.entries()) {
        if (!useAI) {
            features.push({ embedding: null });
            continue;
        }
        $('#ai-progress').textContent = `Đang xử lý ảnh ${i + 1}/${files.length}…`;
        try {
            features.push(await embed(file));
        } catch (err) {
            features.push({ embedding: null });
            $('#ai-progress').textContent = 'AI chưa khả dụng: ' + err.message;
        }
    }
    return features;
}

export async function handlePostOrImageSearch(f, a, b) {
    const files = [...f.querySelector('[name=images]').files];
    validateFiles(files);
    if (a !== 'post') {
        $('#ai-progress').textContent = 'Đang trích xuất đặc trưng…';
        const v = await embed(files[0]);
        const r = await post('/search/image', {
            ...v,
            type: b.type,
            filters: Object.fromEntries(
                ['categoryId', 'areaId', 'from', 'to'].filter((k) => b[k]).map((k) => [k, b[k]])
            ),
        });
        $('#ai-progress').textContent = 'Đã xử lý ảnh.';
        $('#results').innerHTML =
            '<div class="notice">Chỉ hiện tin đã có vector. Điểm không xác minh quyền sở hữu.</div>' +
            cards(r);
        return;
    }

    if (!b.categoryId) throw Error('Vui lòng chọn danh mục đồ vật.');
    const keepImageIds = new FormData(f).getAll('keep');
    if (b.type === 'FOUND' && files.length === 0 && keepImageIds.length === 0) {
        throw Error('Tin nhặt được cần tải lên ít nhất 1 ảnh.');
    }
    const eventAt =
        b.eventDate && b.eventTime
            ? `${b.eventDate}T${b.eventTime}:00+07:00`
            : b.eventAt
              ? b.eventAt + ':00+07:00'
              : '';
    if (!eventAt) throw Error('Vui lòng chọn đầy đủ ngày và giờ xảy ra.');
    const wardSearchVal = f.querySelector('#ward-search')?.value.trim() || '';
    if (wardSearchVal && !b.ward && !(b.type === 'LOST' && wardSearchVal === 'Không rõ')) {
        throw Error('Vui lòng chọn Xã/Phường hợp lệ từ danh sách gợi ý.');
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
        features.some((x) => !x.embedding) && b.useAI
            ? 'Đã đăng; một số ảnh chưa có đặc trưng AI.'
            : 'Đã đăng tin thành công.'
    );
    viewState.beforeLeave = null;
    nav('/posts/' + r.data.id, false, { skipGuard: true });
}
