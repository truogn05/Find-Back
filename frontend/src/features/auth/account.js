import { button, date, handle, click } from '../../components/panel-events.js';
import { icon } from '../../components/icons.js';
import { accountShell } from '../../components/account-shell.js';
import { googleButton } from './identity.js';

function passwordStrength(val) {
    if (!val) return { cls: '', text: 'Chưa nhập' };
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score++;
    if (/\d/.test(val) && /[^A-Za-z0-9]/.test(val)) score++;
    return [
        { cls: 'is-weak', text: 'Yếu' },
        { cls: 'is-medium', text: 'Trung bình' },
        { cls: 'is-strong', text: 'Mạnh' },
    ][Math.max(0, score - 1)];
}

export async function account(root, ctx) {
    const { get, post, api, esc, toast, nav } = ctx;
    const [s, sessions, rep, mfa, cfg] = await Promise.all([
        get('/account/settings'),
        get('/account/sessions'),
        get('/reputation/' + ctx.user.id),
        get('/account/mfa'),
        get('/account/google/config'),
    ]);

    const inner = `
        <div class="account-panel">
            <h1>Bảo mật &amp; Mật khẩu</h1>
            <p class="account-panel-lead">Bảo vệ tài khoản FindBack bằng mật khẩu mạnh và xác thực hai lớp.</p>
            <form id="password" class="pw-form-stack">
                <label>Mật khẩu hiện tại<input name="oldPassword" type="password" placeholder="••••••••" required></label>
                <div>
                    <label>Mật khẩu mới
                        <div class="pw-field-wrap">
                            <input id="sec-new-pw" name="password" type="password" minlength="3" required placeholder="Tối thiểu 8 ký tự, gồm chữ và số">
                            <button type="button" class="pw-toggle-btn" id="sec-toggle-pw" aria-label="Hiện hoặc ẩn mật khẩu">${icon('eye', 'ico-sm')}</button>
                        </div>
                    </label>
                    <div class="pw-strength">
                        <div class="pw-strength-track"><div class="pw-strength-bar" id="pw-strength-bar"></div></div>
                        <span class="pw-strength-label" id="pw-strength-label">Chưa nhập</span>
                    </div>
                </div>
                <label>Xác nhận mật khẩu mới<input name="confirmPassword" type="password" minlength="3" placeholder="Nhập lại mật khẩu mới" required></label>
                <div><button class="primary">Đổi mật khẩu</button></div>
            </form>
        </div>

        <div class="account-panel">
            <div class="security-list">
                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box">${icon('shieldCheck', 'ico-md')}</div>
                        <div>
                            <h3>Xác thực hai lớp (Email OTP)</h3>
                            <p>Yêu cầu mã OTP khi đăng nhập từ thiết bị lạ.</p>
                        </div>
                    </div>
                    <label class="toggle-switch" aria-label="Bật tắt xác thực hai lớp">
                        <input type="checkbox" id="sec-2fa-toggle" ${s.twoFactorEmail !== false ? 'checked' : ''}>
                        <span class="toggle-switch-track"></span>
                    </label>
                </div>

                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box is-neutral">${icon('monitor', 'ico-md')}</div>
                        <div>
                            <h3>Phiên đăng nhập đang hoạt động (${sessions.length})</h3>
                            <p>Trình duyệt hiện tại · Hết hạn ${date(sessions[0]?.expires_at || new Date())}</p>
                        </div>
                    </div>
                    ${button('Đăng xuất thiết bị khác', 'revoke-others', 'secondary')}
                </div>
            </div>
        </div>

        <div class="account-panel">
            <h2 style="margin-top:0">Thông báo &amp; Dữ liệu cá nhân</h2>
            <p class="account-panel-lead" style="margin-bottom:14px">${s.verified_at ? 'Email đã xác thực' : 'Email chưa xác thực'} · Đã hoàn trả: ${rep.completed} · Đánh giá: ${rep.average ?? 'Chưa có'}</p>
            <form id="preferences" style="display:grid;gap:10px;margin-bottom:16px">
                <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="email_enabled" ${s.email_enabled ? 'checked' : ''}> <span>Nhận email nghiệp vụ</span></label>
                <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="message_email" ${s.message_email ? 'checked' : ''}> <span>Nhận email tin nhắn</span></label>
                <label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" name="weeklyDigest" ${s.weeklyDigest ? 'checked' : ''}> <span>Nhận bản tin hằng tuần</span></label>
                <div><button class="primary">Lưu tùy chọn</button></div>
            </form>
            <div class="actions">
                ${button('Xuất dữ liệu cá nhân', 'export', 'secondary')}
                ${button('Yêu cầu xóa tài khoản', 'delete-account', 'danger')}
            </div>
            <div id="account-delete-box" style="margin-top:12px"></div>
            ${mfa.enabled ? `<div style="margin-top:14px">${button('Tắt xác thực hai bước', 'mfa-disable', 'secondary')}</div>` : ''}
            ${cfg.clientId ? '<div style="margin-top:14px" id="google-link"></div>' : ''}
        </div>
    `;

    root.innerHTML = accountShell('security', ctx.user, inner);

    const newPw = root.querySelector('#sec-new-pw');
    const togglePw = root.querySelector('#sec-toggle-pw');
    const bar = root.querySelector('#pw-strength-bar');
    const lbl = root.querySelector('#pw-strength-label');
    const twoFa = root.querySelector('#sec-2fa-toggle');

    if (togglePw && newPw) {
        togglePw.onclick = () => {
            const show = newPw.type === 'password';
            newPw.type = show ? 'text' : 'password';
            togglePw.innerHTML = icon(show ? 'eyeOff' : 'eye', 'ico-sm');
        };
    }

    if (newPw && bar && lbl) {
        newPw.oninput = () => {
            const st = passwordStrength(newPw.value);
            bar.className = 'pw-strength-bar ' + st.cls;
            lbl.textContent = st.text;
        };
    }

    if (twoFa) {
        twoFa.onchange = async () => {
            try {
                await api('/account/settings', 'PATCH', {
                    twoFactorEmail: twoFa.checked,
                    email_enabled: twoFa.checked,
                });
                toast('Đã cập nhật trạng thái xác thực hai lớp.');
            } catch (err) {
                toast(err.message);
            }
        };
    }

    if (cfg.clientId) {
        await googleButton(root.querySelector('#google-link'), cfg.clientId, async (credential) => {
            try {
                await post('/account/google/link', { credential });
                toast('Đã liên kết Google.');
            } catch (e) {
                toast(e.message);
            }
        });
    }

    handle(root, ctx, async (f, b) => {
        if (f.id === 'preferences') {
            await api('/account/settings', 'PATCH', {
                email_enabled: !!b.email_enabled,
                message_email: !!b.message_email,
                weeklyDigest: !!b.weeklyDigest,
            });
            toast('Đã lưu tùy chọn.');
            return;
        }
        if (f.id === 'delete-confirm') {
            await post('/account/delete-request', {
                password: b.password,
                reason: b.reason || 'Người dùng yêu cầu xóa dữ liệu',
            });
            toast('Đã gửi yêu cầu xóa tài khoản cho quản trị viên.');
            const box = root.querySelector('#account-delete-box');
            if (box) box.innerHTML = '';
            return;
        }
        if (f.id === 'password') {
            if (b.password !== b.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
            await post('/account/password/change', b);
            f.reset();
            if (bar && lbl) {
                bar.className = 'pw-strength-bar';
                lbl.textContent = 'Chưa nhập';
            }
            toast('Đã cập nhật mật khẩu mới.');
        }
    });

    click(root, ctx, async (b) => {
        const a = b.dataset.v2;
        if (a === 'revoke-others') {
            const others = sessions.filter((x) => !x.current);
            if (!others.length) {
                toast('Không có phiên đăng nhập nào khác.');
                return;
            }
            for (const x of others) {
                await api('/account/sessions/' + x.id, 'DELETE');
            }
            toast('Đã đăng xuất tất cả thiết bị khác.');
            nav('/account');
        } else if (a === 'export') {
            const data = await get('/account/export');
            const url = URL.createObjectURL(
                new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
            );
            const aEl = document.createElement('a');
            aEl.href = url;
            aEl.download = 'findback-data.json';
            aEl.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        } else if (a === 'delete-account') {
            const box = root.querySelector('#account-delete-box');
            if (!box) return;
            box.innerHTML = box.innerHTML
                ? ''
                : `<form id="delete-confirm" class="pw-form-stack" style="margin-top:8px"><label>Mật khẩu xác nhận<input name="password" type="password" required placeholder="Nhập mật khẩu để xác nhận xóa"></label><label>Lý do (tùy chọn)<input name="reason" maxlength="500" placeholder="Lý do yêu cầu xóa tài khoản"></label><div><button class="danger">Xác nhận gửi yêu cầu xóa</button></div></form>`;
        } else if (a === 'mfa-disable') {
            nav('/account');
        }
    });
}
