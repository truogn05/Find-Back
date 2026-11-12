import { handle, click } from '../../components/panel-events.js';
import { link } from '../../components/ui.js';
import { accountFrame, passwordField } from './login-page.js';

export async function recover(root, ctx, path) {
    const { post, toast, nav } = ctx;
    const code = location.hash.slice(1);
    if (path === '/verify-email') {
        root.innerHTML = accountFrame(
            '<h1>Xác thực email</h1><p>Hoàn tất xác thực địa chỉ email của tài khoản hiện có.</p><button data-v2="verify" class="primary">Xác nhận địa chỉ email</button>'
        );
        click(root, ctx, async () => {
            await post('/account/verify', { token: code });
            toast('Email đã được xác thực.');
            nav('/account');
        });
        return;
    }
    const forgot = path === '/forgot-password';
    root.innerHTML = accountFrame(
        `<h1>${forgot ? 'Quên mật khẩu' : 'Đặt lại mật khẩu'}</h1><p class="account-description">${forgot ? 'Nhập email tài khoản. FindBack sẽ gửi liên kết đặt lại mật khẩu nếu tài khoản tồn tại.' : 'Chọn mật khẩu mới. Liên kết chỉ sử dụng một lần và có hiệu lực 30 phút.'}</p>
        <form class="account-form">${forgot ? '<label>Email<input name="email" type="email" required maxlength="254" autocomplete="email" placeholder="name@example.com"></label>' : passwordField('password', 'Mật khẩu mới', 'new-password') + passwordField('confirmPassword', 'Xác nhận mật khẩu', 'new-password')}<button type="submit" class="primary account-submit">${forgot ? 'Gửi liên kết đặt lại mật khẩu' : 'Lưu mật khẩu mới'}</button></form><p class="account-switch">${link('/login', 'Quay lại đăng nhập')}</p>`,
        'login'
    );
    handle(root, ctx, async (f, b) => {
        if (forgot) {
            await post('/account/password/request', b);
            f.innerHTML =
                '<p role="status">Nếu email thuộc tài khoản hợp lệ, bạn sẽ nhận được liên kết đặt lại mật khẩu. Hãy kiểm tra cả thư rác.</p>';
        } else {
            if (b.password !== b.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
            await post('/account/password/reset', {
                password: b.password,
                confirmPassword: b.confirmPassword,
                token: code,
            });
            toast('Đã đổi mật khẩu. Vui lòng đăng nhập lại.');
            nav('/login', true);
        }
    });
}
