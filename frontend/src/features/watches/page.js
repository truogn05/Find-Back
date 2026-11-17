import { handle, click } from '../../components/panel-events.js';
import { esc } from '../../components/ui.js';
import { accountShell } from '../../components/account-shell.js';
import { embed } from '../matching/embedder.js';
import { locationFields, mountPicker, readLocation } from '../map/map.js';

export async function watches(root, ctx) {
    const { get, post, api, toast, nav } = ctx;
    const [rows, cats] = await Promise.all([get('/watches'), get('/categories')]);

    const inner = `<div class="account-panel">
        <h1>Từ khóa đang theo dõi</h1>
        <p class="account-panel-lead">Nhận thông báo ngay khi có tin nhặt được phù hợp với từ khóa của bạn.</p>

        <form class="watch-add-bar" id="watch-form">
            <input class="watch-add-kw" name="keyword" required maxlength="120" placeholder="VD: AirPods Pro, Ví da nâu...">
            <input class="watch-add-area" name="area" maxlength="120" placeholder="Khu vực (VD: Cầu Giấy)">
            <button class="primary">+ Thêm theo dõi</button>

            <details style="flex:1 0 100%;font-size:12.5px;color:#475569;margin-top:4px">
                <summary style="cursor:pointer;font-weight:600">Tùy chọn nâng cao (Danh mục, Bán kính bản đồ, Ảnh mẫu)</summary>
                <div class="formgrid" style="margin-top:12px">
                    <label>Danh mục<select name="categoryId"><option value="">Tất cả</option>${cats.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select></label>
                    <label>Bán kính (m)<input name="radius" type="number" min="100" max="50000" value="1000"></label>
                    <label>Thời hạn (ngày)<input name="days" type="number" min="1" max="90" value="30"></label>
                    <label>Ảnh tham chiếu<input type="file" name="reference" accept="image/*"></label>
                    ${locationFields(null)}
                </div>
            </details>
        </form>

        <div class="watch-list">
            ${
                rows
                    .map((w) => {
                        const hasToggle = w.active !== undefined;
                        const isActive = w.active !== false;
                        const areaLabel =
                            w.area || (w.radius_m ? `Bán kính ${w.radius_m}m` : 'Toàn quốc');
                        return `<div class="watch-item">
                            <div class="watch-item-info">
                                <strong>${esc(w.keyword || 'Theo dõi theo tiêu chí')}</strong>
                                <small>Khu vực: ${esc(areaLabel)}</small>
                            </div>
                            <div class="watch-item-actions">
                                ${hasToggle ? `<button type="button" class="watch-status-pill ${isActive ? 'is-active' : 'is-paused'}" data-v2="toggle:${esc(w.id)}:${isActive ? '0' : '1'}">${isActive ? 'Đang bật' : 'Tạm dừng'}</button>` : ''}
                                <button type="button" class="watch-delete-btn" data-v2="delete:${esc(w.id)}">Xóa</button>
                            </div>
                        </div>`;
                    })
                    .join('') || '<p class="muted">Chưa có từ khóa theo dõi nào.</p>'
            }
        </div>
    </div>`;

    root.innerHTML = accountShell('watches', ctx.user, inner);
    const cleanup = await mountPicker(root);

    handle(root, ctx, async (f, b) => {
        const l = readLocation(b);
        const feature = f.reference?.files?.[0] ? await embed(f.reference.files[0]) : {};
        await post('/watches', {
            keyword: b.keyword,
            area: b.area || 'Toàn quốc',
            categoryId: b.categoryId || null,
            lat: l?.lat,
            lng: l?.lng,
            radius: Number(b.radius || 1000),
            days: Number(b.days || 30),
            ...feature,
        });
        toast('Đã thêm từ khóa theo dõi.');
        nav('/watches');
    });

    click(root, ctx, async (b) => {
        const parts = (b.dataset.v2 || '').split(':');
        if (parts[0] === 'delete') {
            await api('/watches/' + parts[1], 'DELETE');
            toast('Đã xóa từ khóa theo dõi.');
            nav('/watches');
        } else if (parts[0] === 'toggle') {
            await api('/watches/' + parts[1], 'PATCH', { active: parts[2] === '1' });
            nav('/watches');
        }
    });

    return cleanup;
}
