import { get } from '../../services/api.js';
import { head, enums, opts, esc, link } from '../../components/ui.js';
import { img } from '../../components/post-card.js';
import { catalogs } from './catalogs.js';
import { locationFields } from '../map/map.js';

export async function postForm(pid) {
    const [cats, areas] = await catalogs(),
        p = pid ? await get('/posts/' + pid) : null;
    const dt = new Date((p ? Date.parse(p.eventAt) : Date.now()) + 7 * 3600000)
        .toISOString()
        .slice(0, 16);
    return (
        head(
            p ? 'Chỉnh sửa tin' : 'Đăng tin mới',
            'Không đưa thông tin giấy tờ hoặc dấu hiệu bí mật vào mô tả công khai.'
        ) +
        `<form class="panel formgrid" data-form="post" data-id="${p?.id || ''}" data-version="${p?.version || ''}"><label>Loại tin<select name="type" ${p ? 'disabled' : ''}>${enums(['LOST', 'FOUND'], p?.type || 'LOST')}</select></label><label>Danh mục<select name="categoryId" required>${opts(cats, p?.categoryId, 'Chọn danh mục')}</select></label><label class="full">Tiêu đề<input name="title" minlength="5" maxlength="120" required value="${esc(p?.title)}"></label><label class="full">Mô tả<textarea name="description" minlength="10" maxlength="2000" required>${esc(p?.description)}</textarea></label><label>Khu vực<select name="areaId" required>${opts(areas, p?.areaId, 'Chọn khu vực')}</select></label><label>Thời điểm (giờ Việt Nam)<input name="eventAt" type="datetime-local" required value="${dt}"></label>${locationFields(p)}${p?.images.length ? `<div class="full"><h3>Ảnh hiện tại</h3><div class="preview">${p.images.map((i) => `<label>${img(p, i)}<span><input name="keep" type="checkbox" value="${i.id}" checked> Giữ ảnh</span></label>`).join('')}</div></div>` : ''}<label class="full">Hình ảnh (tối đa 3, 5 MB mỗi ảnh)<input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><div class="preview full" id="previews"></div><label class="full" style="display:block"><input type="checkbox" name="useAI" checked> Trích xuất đặc trưng bằng AI</label><p class="full" id="ai-progress">Mô hình được tải khi cần. Nếu AI lỗi, vẫn có thể đăng tin.</p><div class="notice full">Tin nhặt được cần ít nhất một ảnh. Tin đăng phải được duyệt.</div><div class="actions full"><button class="primary">Gửi tin để kiểm duyệt</button>${p ? '' : '<button type="button" class="secondary" id="save-draft">Lưu bản nháp trên thiết bị</button><button type="button" class="secondary" id="load-draft">Khôi phục bản nháp</button>'}${link('/me/posts', 'Quay lại', 'secondary')}</div></form>`
    );
}
