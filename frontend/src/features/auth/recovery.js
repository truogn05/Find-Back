import { button, handle, click } from '../../components/panel-events.js';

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
