import { button, date, handle, click } from '../../components/panel-events.js';
import { embed } from '../matching/embedder.js';
import { locationFields, mountPicker, readLocation } from '../map/map.js';

export async function watches(root, ctx) {
    const { get, post, api, esc, toast, nav } = ctx;
    const rows = await get('/watches'),
        cats = await get('/categories');
    root.innerHTML = `<h1>Theo dõi đồ thất lạc</h1><div class="panel"><form><label>Từ khóa<input name="keyword" maxlength="120"></label><label>Danh mục<select name="categoryId"><option value="">Tất cả</option>${cats.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>${locationFields(null)}<div class="v2-row"><label>Bán kính (m)<input name="radius" type="number" min="100" max="50000" value="1000"></label><label>Thời hạn (ngày)<input name="days" type="number" min="1" max="90" value="30"></label></div><label>Ảnh tham chiếu (tùy chọn)<input type="file" name="reference" accept="image/*"></label><button class="primary">Tạo theo dõi</button></form></div><div class="panel"><h2>Theo dõi của tôi</h2>${rows.map((w) => `<div class="listrow"><div>${esc(w.keyword || 'Theo dõi theo tiêu chí')} · ${w.hasEmbedding ? 'Có AI · ' : ''}hết hạn ${date(w.expires_at)}</div>${button('Xóa', 'delete:' + w.id)}</div>`).join('') || '<p>Chưa có theo dõi.</p>'}</div>`;
    const cleanup = await mountPicker(root);
    handle(root, ctx, async (f, b) => {
        const l = readLocation(b),
            feature = f.reference.files[0] ? await embed(f.reference.files[0]) : {};
        await post('/watches', {
            keyword: b.keyword,
            categoryId: b.categoryId || null,
            lat: l?.lat,
            lng: l?.lng,
            radius: Number(b.radius),
            days: Number(b.days),
            ...feature,
        });
        toast('Đã tạo theo dõi.');
        nav('/watches');
    });
    click(root, ctx, async (b) => {
        await api('/watches/' + b.dataset.v2.slice(7), 'DELETE');
        nav('/watches');
    });
    return cleanup;
}
