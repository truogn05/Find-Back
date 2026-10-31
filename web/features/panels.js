import { googleButton } from './identity.js';
import { embed } from '../ai.js';
import { locationFields, mountPicker, readLocation } from './map.js';
export const button = (t, a) =>
    `<button type="button" class="secondary" data-v2="${a}">${t}</button>`;
const date = (x) => new Date(x).toLocaleString('vi-VN');
const formData = (f) => Object.fromEntries(new FormData(f));
function handle(root, ctx, fn) {
    root.addEventListener('submit', async (e) => {
        e.preventDefault();
        const b = e.target.querySelector('button[type=submit],button:not([type])');
        if (b?.disabled) return;
        if (b) b.disabled = true;
        try {
            await fn(e.target, formData(e.target));
        } catch (e) {
            ctx.toast(e.message);
        } finally {
            if (b) b.disabled = false;
        }
    });
}
function click(root, ctx, fn) {
    root.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-v2]');
        if (!b || b.disabled) return;
        b.disabled = true;
        try {
            await fn(b);
        } catch (e) {
            ctx.toast(e.message);
        } finally {
            b.disabled = false;
        }
    });
}
export async function account(root, ctx) {
    const { get, post, api, esc, toast, nav } = ctx;
    const s = await get('/account/settings'),
        sessions = await get('/account/sessions'),
        rep = await get('/reputation/' + ctx.user.id),
        mfa = await get('/account/mfa'),
        cfg = await get('/account/google/config');
    root.innerHTML = `<h1>Tài khoản và bảo mật</h1><div class="panel"><h2>Email và thông báo</h2><p>${s.verified_at ? 'Email đã xác thực' : 'Email chưa xác thực'} · ${s.emailConfigured ? 'Đã cấu hình dịch vụ gửi thư' : 'Chưa cấu hình dịch vụ gửi thư'}</p>${s.verified_at ? '' : button('Gửi liên kết xác thực', 'verify')}<form id="preferences"><label><input type="checkbox" name="email_enabled" ${s.email_enabled ? 'checked' : ''}> Nhận email nghiệp vụ</label><label><input type="checkbox" name="message_email" ${s.message_email ? 'checked' : ''}> Nhận email tin nhắn</label><label><input type="checkbox" name="weeklyDigest" ${s.weeklyDigest ? 'checked' : ''}> Nhận bản tin hằng tuần</label><button class="primary">Lưu tùy chọn</button></form><div class="actions">${button('Bật thông báo trình duyệt', 'push')}${button('Tắt thông báo trình duyệt', 'unpush')}</div></div><div class="panel"><h2>Đổi mật khẩu</h2><form id="password"><label>Mật khẩu hiện tại<input name="oldPassword" type="password" required></label><label>Mật khẩu mới<input name="password" type="password" minlength="8" required></label><button class="primary">Đổi mật khẩu</button></form></div><div class="panel"><h2>Phiên đăng nhập</h2>${sessions.map((x) => `<div class="listrow"><span>${x.current ? 'Phiên hiện tại' : 'Phiên khác'} · hết hạn ${date(x.expires_at)}</span>${x.current ? '' : button('Thu hồi', 'session:' + x.id)}</div>`).join('')}</div><div class="panel"><h2>Uy tín cộng đồng</h2><p>Đã hoàn trả: ${rep.completed} · Đánh giá: ${rep.average ?? 'Chưa có'} (${rep.count} lượt)</p><p>${esc(rep.badges.join(' · '))}</p>${button('Xuất dữ liệu cá nhân', 'export')}${button('Yêu cầu xóa tài khoản', 'delete-account')}</div><div class="panel"><h2>Xác thực hai bước</h2><p>${mfa.enabled ? 'Đang bật' : 'Chưa bật'}</p>${button(mfa.enabled ? 'Tắt xác thực hai bước' : 'Thiết lập xác thực hai bước', mfa.enabled ? 'mfa-disable' : 'mfa-setup')}<div id="mfa-result"></div></div>${cfg.clientId ? '<div class="panel"><h2>Liên kết Google</h2><div id="google-link"></div></div>' : ''}`;
    if (cfg.clientId)
        await googleButton(root.querySelector('#google-link'), cfg.clientId, async (credential) => {
            try {
                const password = prompt('Nhập mật khẩu hiện tại để liên kết');
                if (!password) return;
                const mfaCode = mfa.enabled ? prompt('Mã xác thực hai bước') : undefined;
                await post('/account/google/link', { credential, password, mfaCode });
                toast('Đã liên kết Google.');
            } catch (e) {
                toast(e.message);
            }
        });
    handle(root, ctx, async (f, b) => {
        if (f.id === 'preferences')
            await api('/account/settings', 'PATCH', {
                email_enabled: !!b.email_enabled,
                message_email: !!b.message_email,
                weeklyDigest: !!b.weeklyDigest,
            });
        else await post('/account/password/change', b);
        toast('Đã lưu.');
    });
    click(root, ctx, async (b) => {
        const a = b.dataset.v2;
        if (a === 'delete-account') {
            const password = prompt('Mật khẩu để gửi yêu cầu xóa');
            if (!password) return;
            await post('/account/delete-request', {
                password,
                reason: 'Người dùng yêu cầu xóa dữ liệu',
            });
            toast('Đã gửi yêu cầu cho quản trị viên.');
        }
        if (a === 'mfa-setup') {
            const password = prompt('Mật khẩu hiện tại');
            if (!password) return;
            const r = await post('/account/mfa/setup', { password });
            root.querySelector('#mfa-result').innerHTML =
                `${r.image ? `<img width="240" src="${r.image}" alt="QR xác thực">` : ''}<p class="v2-code">${esc(r.secret)}</p><p>Thêm vào ứng dụng xác thực, sau đó nhập mã 6 số.</p><input id="mfa-code" maxlength="6">${button('Bật', 'mfa-enable')}`;
        }
        if (a === 'mfa-enable') {
            const r = await post('/account/mfa/enable', {
                code: root.querySelector('#mfa-code').value,
            });
            root.querySelector('#mfa-result').innerHTML =
                '<p>Hãy lưu các mã khôi phục ở nơi an toàn, mỗi mã chỉ dùng một lần.</p><pre>' +
                esc(r.codes.join('\n')) +
                '</pre>';
            b.disabled = true;
            toast('Đã bật xác thực hai bước.');
        }
        if (a === 'mfa-disable') {
            const password = prompt('Mật khẩu hiện tại'),
                code = prompt('Mã xác thực hoặc mã khôi phục');
            if (!password || !code) return;
            await post('/account/mfa/disable', { password, code });
            nav('/account');
        }
        if (a === 'verify') {
            await post('/account/verify/request');
            toast('Đã xếp yêu cầu gửi thư.');
        }
        if (a.startsWith('session:')) {
            await api('/account/sessions/' + a.slice(8), 'DELETE');
            b.closest('.listrow').remove();
        }
        if (a === 'export') {
            const data = await get('/account/export'),
                url = URL.createObjectURL(
                    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
                );
            const link = document.createElement('a');
            link.href = url;
            link.download = 'findback-data.json';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        if (a === 'push') {
            if (!s.pushPublicKey) throw Error('Chưa cấu hình khóa VAPID.');
            if (!('serviceWorker' in navigator) || !('PushManager' in window))
                throw Error('Trình duyệt không hỗ trợ.');
            if ((await Notification.requestPermission()) !== 'granted')
                throw Error('Bạn chưa cấp quyền.');
            const reg = await navigator.serviceWorker.ready;
            const key = Uint8Array.from(
                atob(s.pushPublicKey.replace(/-/g, '+').replace(/_/g, '/')),
                (c) => c.charCodeAt(0)
            );
            const sub = await reg.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: key,
            });
            await post('/push/subscribe', { subscription: sub.toJSON() });
            toast('Đã bật.');
        }
        if (a === 'unpush') {
            const reg = await navigator.serviceWorker.ready,
                sub = await reg.pushManager.getSubscription();
            if (sub) {
                await post('/push/unsubscribe', { endpoint: sub.endpoint });
                await sub.unsubscribe();
            }
            await api('/account/settings', 'PATCH', { push_enabled: false });
            toast('Đã tắt.');
        }
    });
}
export async function recover(root, ctx, path) {
    const { post, toast, nav } = ctx;
    const code = location.hash.slice(1);
    if (path === '/verify-email') {
        root.innerHTML =
            '<div class="panel"><h1>Xác thực email</h1><button data-v2="verify" class="primary">Xác nhận địa chỉ email</button></div>';
        click(root, ctx, async () => {
            await post('/account/verify', { token: code });
            toast('Email đã được xác thực.');
            nav('/account');
        });
        return;
    }
    root.innerHTML = `<div class="panel auth"><h1>${path === '/forgot-password' ? 'Quên mật khẩu' : 'Đặt lại mật khẩu'}</h1><form>${path === '/forgot-password' ? '<label>Email<input name="email" type="email" required></label>' : '<label>Mật khẩu mới<input name="password" type="password" minlength="8" required></label>'}<button class="primary">Xác nhận</button></form></div>`;
    handle(root, ctx, async (f, b) => {
        if (path === '/forgot-password') {
            await post('/account/password/request', b);
            toast('Nếu địa chỉ tồn tại, hệ thống sẽ gửi liên kết.');
        } else {
            await post('/account/password/reset', { ...b, token: code });
            toast('Đã đổi mật khẩu.');
            nav('/login');
        }
    });
}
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
export async function handover(root, ctx, cid) {
    const { get, post, esc, toast, nav } = ctx,
        c = await get('/claims/' + cid),
        rows = await get('/claims/' + cid + '/appointments');
    const finder = c.finderId === ctx.user.id;
    root.innerHTML = `<h1>Lịch hẹn và bàn giao</h1><a data-nav href="/claims/${cid}">← ${esc(c.foundTitle)}</a><div class="panel"><h2>Lịch hẹn</h2>${rows.map((a) => `<div class="listrow"><div>${esc(a.place)} · ${date(a.starts_at)} · ${esc({ PROPOSED: 'Đề xuất', ACCEPTED: 'Đã chấp nhận', SUPERSEDED: 'Đã thay thế', DECLINED: 'Từ chối', CANCELLED: 'Đã hủy' }[a.status])}</div><div class="actions">${c.status === 'ACCEPTED' && a.status === 'PROPOSED' && a.proposed_by !== ctx.user.id ? button('Chấp nhận', 'appointment:' + a.id + ':ACCEPTED') + button('Từ chối', 'appointment:' + a.id + ':DECLINED') : ''}${c.status === 'ACCEPTED' && ['PROPOSED', 'ACCEPTED'].includes(a.status) ? button('Hủy lịch', 'appointment:' + a.id + ':CANCELLED') : ''}${a.status === 'ACCEPTED' ? button('Tải lịch', 'ics:' + a.id) : ''}</div></div>`).join('') || '<p>Chưa có lịch.</p>'}${c.status === 'ACCEPTED' ? `<form id="appointment"><label>Địa điểm công cộng<input name="place" required minlength="5"></label><label>Giờ Việt Nam<input type="datetime-local" name="startsAt" required></label>${locationFields(null)}<button class="primary">Đề xuất lịch</button></form>` : ''}</div>${c.status === 'ACCEPTED' ? `<div class="panel"><h2>Mã bàn giao dùng một lần</h2><p>Mã có hiệu lực 5 phút. Sau khi kiểm tra mã, hai bên vẫn xác nhận bàn giao ở trang yêu cầu.</p>${finder ? button('Tạo mã QR', 'qr') + '<div id="qr-result"></div>' : '<form id="redeem"><label>Mã từ người giao<input name="code" required minlength="48" maxlength="48"></label><button class="primary">Kiểm tra mã</button> <button type="button" class="secondary" data-v2="scan">Quét bằng camera</button></form><video id="qr-camera" hidden playsinline></video>'}</div>` : ''}${c.status === 'COMPLETED' ? '<div class="panel"><h2>Đánh giá sau giao dịch</h2><form id="review"><label>Điểm<select name="rating"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label><label>Nhận xét<textarea name="comment" maxlength="500"></textarea></label><button class="primary">Gửi đánh giá</button></form></div>' : ''}`;
    const cleanup = await mountPicker(root);
    let camera = null,
        scanTimer;
    handle(root, ctx, async (f, b) => {
        if (f.id === 'appointment') {
            const l = readLocation(b);
            await post('/claims/' + cid + '/appointments', {
                place: b.place,
                startsAt: b.startsAt + ':00+07:00',
                lat: l?.lat,
                lng: l?.lng,
            });
        }
        if (f.id === 'redeem') await post('/claims/' + cid + '/qr/redeem', b);
        if (f.id === 'review')
            await post('/claims/' + cid + '/review', {
                rating: Number(b.rating),
                comment: b.comment,
            });
        toast('Đã xử lý.');
        nav('/handover/' + cid);
    });
    click(root, ctx, async (b) => {
        const [a, id, status] = b.dataset.v2.split(':');
        if (a === 'appointment') {
            await post('/claims/' + cid + '/appointments/' + id + '/decision', { status });
            nav('/handover/' + cid);
        }
        if (a === 'qr') {
            const r = await post('/claims/' + cid + '/qr');
            root.querySelector('#qr-result').innerHTML =
                `${r.image ? `<img width="240" height="240" src="${r.image}" alt="Mã QR">` : ''}<p class="v2-code">${esc(r.code)}</p>`;
        }
        if (a === 'scan') {
            if (!('BarcodeDetector' in window))
                throw Error('Trình duyệt chưa hỗ trợ quét QR. Hãy nhập mã thủ công.');
            const detector = new BarcodeDetector({ formats: ['qr_code'] }),
                v = root.querySelector('#qr-camera');
            camera = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' } },
            });
            v.hidden = false;
            v.srcObject = camera;
            await v.play();
            scanTimer = setInterval(async () => {
                try {
                    const r = await detector.detect(v);
                    if (r.length) {
                        root.querySelector('[name=code]').value = r[0].rawValue;
                        clearInterval(scanTimer);
                        camera.getTracks().forEach((t) => t.stop());
                        v.hidden = true;
                    }
                } catch {}
            }, 500);
        }
        if (a === 'ics') {
            const x = rows.find((a) => a.id === id),
                dt = x.starts_at.replace(/[-:]/g, '').replace(/\.\d+Z/, 'Z'),
                safe = (s) =>
                    String(s)
                        .replace(/\\/g, '\\\\')
                        .replace(/[\r\n]/g, ' ')
                        .replace(/[,;]/g, (m) => '\\' + m);
            const url = URL.createObjectURL(
                new Blob(
                    [
                        `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//FindBack//VI\r\nBEGIN:VEVENT\r\nUID:${id}@findback\r\nDTSTAMP:${new Date()
                            .toISOString()
                            .replace(/[-:]/g, '')
                            .replace(
                                /\.\d+Z/,
                                'Z'
                            )}\r\nDTSTART:${dt}\r\nSUMMARY:Bàn giao đồ FindBack\r\nLOCATION:${safe(x.place)}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`,
                    ],
                    { type: 'text/calendar' }
                )
            );
            const link = document.createElement('a');
            link.href = url;
            link.download = 'findback.ics';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
    });
    return () => {
        cleanup();
        clearInterval(scanTimer);
        camera?.getTracks().forEach((t) => t.stop());
    };
}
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
export async function insights(root, ctx) {
    const { get, post, esc, toast } = ctx;
    const [data, jobs, reports] = await Promise.all([
        get('/admin/insights'),
        get('/admin/email-jobs'),
        get('/admin/chat-reports'),
    ]);
    const n = Number(data.ai.total) || 0,
        max = Math.max(1, ...data.categories.map((c) => Number(c.count)));
    root.innerHTML = `<h1>Phân tích hệ thống</h1><div class="v2-metrics"><div class="panel"><small>Ảnh có đặc trưng</small><h2>${Number(data.ai.embedded) || 0}/${n}</h2></div><div class="panel"><small>Tin có vị trí</small><h2>${Number(data.locations.count)}</h2></div><div class="panel"><small>Cuộc trò chuyện</small><h2>${Number(data.chats.count)}</h2></div></div><div class="panel"><h2>Phân bố danh mục</h2>${data.categories.map((c) => `<div class="v2-row"><span>${esc(c.name)} · ${Number(c.count)}</span><div class="bar" style="min-width:100px;flex:1"><span style="width:${(100 * Number(c.count)) / max}%"></span></div></div>`).join('')}</div><div class="panel"><h2>Hoàn trả theo ngày cập nhật giao dịch</h2>${data.returned.map((x) => `<p>${esc(x.day)} · ${Number(x.count)} giao dịch</p>`).join('') || '<p>Chưa có giao dịch.</p>'}</div><div class="panel"><h2>Hàng đợi email</h2><p>${data.email.map((x) => `${esc(x.status)}: ${Number(x.count)}`).join(' · ')}</p>${jobs.map((j) => `<div class="listrow"><span>${esc(j.event_key.split(':')[0])} · ${esc(j.status)} · ${j.attempts} lần</span><small>${esc(j.last_error || '')}</small></div>`).join('')}</div><div class="panel"><h2>Báo cáo Messenger</h2>${reports.map((r) => `<div class="listrow"><div><p>${esc(r.reason)}</p><p>${esc(r.body)}</p><small>${esc(r.status)}</small></div>${r.status === 'OPEN' ? button('Bác bỏ', 'resolve:' + r.id + ':DISMISSED') + button('Ghi nhận', 'resolve:' + r.id + ':ACTIONED') : ''}</div>`).join('') || '<p>Không có báo cáo.</p>'}</div>`;
    click(root, ctx, async (b) => {
        const [, id, status] = b.dataset.v2.split(':');
        const reason = prompt('Kết luận (ít nhất 10 ký tự)');
        if (!reason) return;
        await post('/admin/chat-reports/' + id + '/resolve', { status, reason });
        toast('Đã xử lý báo cáo.');
        b.parentElement.querySelectorAll('button').forEach((el) => el.remove());
    });
}
