import { get } from '../../services/api.js';
import { link, head, enums, opts } from '../../components/ui.js';
import { cards } from '../../components/post-card.js';
import { catalogs } from '../posts/catalogs.js';

export async function matches(pid) {
    const p = await get('/posts/' + pid),
        m = await get('/posts/' + pid + '/matches');
    return (
        link('/posts/' + pid, '← Chi tiết tin', 'back') +
        head('Gợi ý đối ứng', p.title) +
        `<div class="notice">Điểm xếp hạng không phải xác suất. Nhóm có ảnh và nhóm theo thông tin được xếp riêng.</div><div class="section-head"><h2>Gợi ý bằng ảnh</h2></div>${cards(m.ai)}<div class="section-head"><h2>Gợi ý theo thông tin</h2></div>${cards(m.metadata)}`
    );
}
export async function search() {
    const [cats, areas] = await catalogs();
    return (
        head(
            'Tìm kiếm bằng hình ảnh',
            'Ảnh truy vấn được xử lý trên thiết bị, không lưu trên máy chủ.'
        ) +
        `<form class="panel formgrid" data-form="image-search"><label>Loại tin<select name="type">${enums(['FOUND', 'LOST'], 'FOUND')}</select></label><label>Danh mục<select name="categoryId">${opts(cats, '', 'Tất cả')}</select></label><label>Khu vực<select name="areaId">${opts(areas, '', 'Tất cả')}</select></label><label>Ảnh truy vấn<input name="images" type="file" accept="image/jpeg,image/png,image/webp" required></label><label>Từ ngày<input type="date" name="from"></label><label>Đến ngày<input type="date" name="to"></label><div class="preview full" id="previews"></div><p class="full" id="ai-progress"></p><div class="actions full"><button class="primary">Tìm ảnh tương đồng</button>${link('/posts', 'Tìm thủ công', 'secondary')}</div></form><div id="results"></div>`
    );
}
