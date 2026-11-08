import { button, date, handle, click } from '../../components/panel-events.js';
import { locationFields, mountPicker, readLocation } from '../map/map.js';

export async function centers(root, ctx) {
    const { get, post, esc, toast, nav, user } = ctx;
    const list = await get('/centers');
    root.innerHTML = `<h1>Điểm tiếp nhận đồ thất lạc</h1><p>Danh sách địa điểm do quản trị viên thiết lập.</p>${user?.role === 'ADMIN' ? '<div class="panel"><h2>Tạo điểm tiếp nhận</h2><form id="center"><label>Tên<input name="name" required minlength="3"></label><label>Địa chỉ<input name="address" required minlength="5"></label><button class="primary">Tạo</button></form></div>' : ''}<div class="panel">${list.map((c) => `<div class="listrow"><div><h3>${esc(c.name)}</h3><p>${esc(c.address)}</p></div>${user ? button('Quản lý kho', 'open:' + c.id) : ''}</div>`).join('') || '<p>Chưa có điểm tiếp nhận.</p>'}</div><div id="center-inventory"></div>`;
    let active;
    async function open(cid) {
        active = cid;
        const items = await get('/centers/' + cid + '/items');
        root.querySelector('#center-inventory').innerHTML =
            `<div class="panel"><h2>Kho đồ</h2>${items.map((i) => `<div class="listrow"><div>${esc(i.title)} · ${esc(i.shelf)} · ${i.status === 'STORED' ? 'Đang lưu' : 'Đã xuất'}<p>Mã tiếp nhận: ${i.id}</p></div>${i.status === 'STORED' ? button('Xuất kho', 'release:' + i.id) : ''}</div>`).join('') || '<p>Kho trống.</p>'}<form id="intake"><label>Mã tin nhặt được<input name="postId" required placeholder="Mã ở cuối đường dẫn chi tiết tin"></label><label>Vị trí trong kho<input name="shelf" required></label><button class="primary">Tiếp nhận</button></form>${user.role === 'ADMIN' ? '<form id="staff"><label>Email nhân viên<input name="email" type="email" required></label><button class="primary">Cấp quyền nhân viên</button></form>' : ''}</div>`;
    }
    handle(root, ctx, async (f, b) => {
        if (f.id === 'center') {
            await post('/centers', b);
            nav('/centers');
        }
        if (f.id === 'staff') {
            await post('/centers/' + active + '/members', b);
            toast('Đã cấp quyền.');
        }
        if (f.id === 'intake') {
            await post('/centers/' + active + '/items', b);
            await open(active);
        }
    });
    click(root, ctx, async (b) => {
        const [a, id] = b.dataset.v2.split(':');
        if (a === 'open') await open(id);
        if (a === 'release') {
            await post('/centers/' + active + '/items/' + id + '/release');
            await open(active);
        }
    });
}
