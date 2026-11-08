import { button, date, handle, click } from '../../components/panel-events.js';
import { googleButton } from './identity.js';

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
