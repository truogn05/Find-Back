import { button, handle, click } from '../../components/panel-events.js';
import { esc } from '../../components/ui.js';
import { accountShell } from '../../components/account-shell.js';

export async function centers(root, ctx) {
    const { get, post, toast, nav, user } = ctx;
    const list = await get('/centers');

    const inner = `<div class="account-panel">
        <h1>Điểm tiếp nhận &amp; Bàn giao an toàn</h1>
        <p class="account-panel-lead">Các điểm ký gửi uy tín giúp hai bên trao trả đồ vật minh bạch.</p>

        <div class="center-grid">
            ${
                list
                    .map(
                        (c) => `<article class="center-card">
                            <span class="center-status-badge">Đang hoạt động</span>
                            <h3>${esc(c.name)}</h3>
                            <p>${esc(c.address)}</p>
                            <div class="center-hours">Giờ tiếp nhận: ${esc(c.hours || '08:00 – 17:30 (T2 - T7)')}</div>
                            ${user ? `<div class="center-card-actions">${button('Quản lý kho', 'open:' + c.id, 'secondary')}</div>` : ''}
                        </article>`
                    )
                    .join('') || '<p class="muted">Chưa có điểm tiếp nhận.</p>'
            }
        </div>
    </div>
    ${
        user?.role === 'ADMIN'
            ? `<div class="account-panel">
                <h2 style="margin-top:0">Tạo điểm tiếp nhận mới</h2>
                <form id="center" class="profile-form-grid">
                    <label>Tên điểm tiếp nhận<input name="name" required minlength="3" placeholder="Nhập điểm tiếp nhận"></label>
                    <label>Giờ hoạt động<input name="hours" placeholder="Thêm giờ hoạt động"></label>
                    <label class="full">Địa chỉ<input name="address" required minlength="5" placeholder="Nhập Số nhà, đường, phường/xã, tỉnh/thành"></label>
                    <div class="profile-form-actions"><button class="primary">Tạo điểm tiếp nhận</button></div>
                </form>
            </div>`
            : ''
    }
    <div id="center-inventory"></div>`;

    root.innerHTML = user ? accountShell('centers', user, inner) : inner;

    let active;
    async function open(cid) {
        active = cid;
        const items = await get('/centers/' + cid + '/items');
        root.querySelector('#center-inventory').innerHTML =
            `<div class="account-panel"><h2 style="margin-top:0">Kho đồ tiếp nhận</h2>${
                items
                    .map(
                        (i) =>
                            `<div class="listrow" style="margin-bottom:10px"><div><strong>${esc(i.title)}</strong> · ${esc(i.shelf)} · ${i.status === 'STORED' ? 'Đang lưu' : 'Đã xuất'}<p>Mã tiếp nhận: ${esc(i.id)}</p></div>${i.status === 'STORED' ? button('Xuất kho', 'release:' + i.id, 'secondary') : ''}</div>`
                    )
                    .join('') || '<p class="muted">Kho trống.</p>'
            }<form id="intake" class="profile-form-grid" style="margin-top:16px"><label>Mã tin nhặt được<input name="postId" required placeholder="Mã ở cuối đường dẫn chi tiết tin"></label><label>Vị trí trong kho<input name="shelf" required placeholder="Nhập vị trí trong kho"></label><div class="profile-form-actions"><button class="primary">Tiếp nhận vào kho</button></div></form>${user?.role === 'ADMIN' ? '<form id="staff" style="margin-top:14px;display:flex;gap:10px;align-items:end"><label style="flex:1">Email nhân viên<input name="email" type="email" required></label><button class="primary">Cấp quyền nhân viên</button></form>' : ''}</div>`;
    }

    handle(root, ctx, async (f, b) => {
        if (f.id === 'center') {
            await post('/centers', b);
            toast('Đã tạo điểm tiếp nhận.');
            nav('/centers');
        }
        if (f.id === 'staff') {
            await post('/centers/' + active + '/members', b);
            toast('Đã cấp quyền nhân viên.');
        }
        if (f.id === 'intake') {
            await post('/centers/' + active + '/items', b);
            toast('Đã tiếp nhận đồ vào kho.');
            await open(active);
        }
    });

    click(root, ctx, async (b) => {
        const [a, id] = b.dataset.v2.split(':');
        if (a === 'open') await open(id);
        if (a === 'release') {
            await post('/centers/' + active + '/items/' + id + '/release');
            toast('Đã xuất kho.');
            await open(active);
        }
    });
}
