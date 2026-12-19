import { handle, click } from '../../components/panel-events.js';
import { esc } from '../../components/ui.js';
import { accountShell } from '../../components/account-shell.js';
import { embed } from '../matching/embedder.js';
import { locationFields, mountPicker, readLocation } from '../map/map.js';
import { t } from '../../utils/preferences.js';

function renderWatchItem(w) {
    const hasToggle = w.active !== undefined;
    const isActive = w.active !== false;
    const areaLabel = w.area || (w.radius_m ? `Bán kính ${w.radius_m}m` : 'Toàn quốc');
    const toggleCls = isActive ? 'is-active' : 'is-paused';
    const toggleLabel = isActive ? 'Đang bật' : 'Tạm dừng';
    const toggleVal = isActive ? '0' : '1';
    const toggleBtn = hasToggle
        ? `<button type="button" class="watch-status-pill ${toggleCls}" data-v2="toggle:${esc(w.id)}:${toggleVal}">${toggleLabel}</button>`
        : '';
    return `<div class="watch-item">
        <div class="watch-item-info">
            <strong>${esc(w.keyword || 'Theo dõi theo tiêu chí')}</strong>
            <small>Khu vực: ${esc(areaLabel)}</small>
        </div>
        <div class="watch-item-actions">
            ${toggleBtn}
            <button type="button" class="watch-delete-btn" data-v2="delete:${esc(w.id)}">Xóa</button>
        </div>
    </div>`;
}

function renderWatchesPanel(rows, cats) {
    const catOpts = cats.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
    const listHtml = rows.map(renderWatchItem).join('') || `<p class="muted">${esc(t('watches_empty'))}</p>`;
    return `<div class="account-panel">
        <h1>${esc(t('watches_title'))}</h1>
        <p class="account-panel-lead">${esc(t('watches_lead'))}</p>
        <form class="watch-add-bar" id="watch-form">
            <input class="watch-add-kw" name="keyword" required maxlength="120" placeholder="${esc(t('watches_kw_ph'))}">
            <input class="watch-add-area" name="area" maxlength="120" placeholder="${esc(t('watches_area_ph'))}">
            <button class="primary">${esc(t('watches_add_btn'))}</button>
            <details class="watch-advanced">
                <summary class="watch-advanced-summary">Tùy chọn nâng cao (Danh mục, Bán kính bản đồ, Ảnh mẫu)</summary>
                <div class="formgrid watch-advanced-grid">
                    <label>Danh mục<select name="categoryId"><option value="">Tất cả</option>${catOpts}</select></label>
                    <label>Bán kính (m)<input name="radius" type="number" min="100" max="50000" value="1000"></label>
                    <label>Thời hạn (ngày)<input name="days" type="number" min="1" max="90" value="30"></label>
                    <label>Ảnh tham chiếu<input type="file" name="reference" accept="image/*"></label>
                    ${locationFields(null)}
                </div>
            </details>
        </form>
        <div class="watch-list">${listHtml}</div>
    </div>`;
}

export async function mountWatchesPanel(panelRoot, ctx) {
    const { get, post, api, toast } = ctx;
    const [rows, cats] = await Promise.all([get('/watches'), get('/categories')]);
    panelRoot.innerHTML = renderWatchesPanel(rows, cats);
    let pickerCleanup = await mountPicker(panelRoot);

    const reload = async () => {
        pickerCleanup?.();
        pickerCleanup = await mountWatchesPanel(panelRoot, ctx);
    };

    handle(panelRoot, ctx, async (f, b) => {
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
        await reload();
    });

    click(panelRoot, ctx, async (b) => {
        const parts = (b.dataset.v2 || '').split(':');
        if (parts[0] === 'delete') {
            await api('/watches/' + parts[1], 'DELETE');
            toast('Đã xóa từ khóa theo dõi.');
            await reload();
        } else if (parts[0] === 'toggle') {
            await api('/watches/' + parts[1], 'PATCH', { active: parts[2] === '1' });
            await reload();
        }
    });

    return () => pickerCleanup?.();
}

export async function watches(root, ctx) {
    root.innerHTML = accountShell('watches', ctx.user, '<div class="loading">Đang tải…</div>');
    const main = root.querySelector('.account-workspace-main');
    return mountWatchesPanel(main, ctx);
}
