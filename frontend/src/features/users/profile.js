import { api, get, setUser } from '../../services/api.js';
import { esc } from '../../components/ui.js';
import { icon, initials } from '../../components/icons.js';
import { accountShell } from '../../components/account-shell.js';
import { toast } from '../../components/toast.js';
import { header } from '../../layouts/header.js';

function renderProfileAvatar(u) {
    if (u?.avatarDataUrl) return `<img src="${esc(u.avatarDataUrl)}" alt="Avatar">`;
    return `<span>${esc(initials(u?.displayName || u?.username || 'FB'))}</span>`;
}

export async function profile() {
    const u = await get('/me');
    const content = `<div class="account-panel">
        <h1>Hồ sơ cá nhân</h1>
        <p class="account-panel-lead">Cập nhật ảnh đại diện và thông tin liên hệ để tăng độ tin cậy khi bàn giao đồ.</p>

        <div class="profile-avatar-card">
            <div class="profile-avatar-box" id="profile-avatar-box">${renderProfileAvatar(u)}</div>
            <div class="profile-avatar-info">
                <strong>Ảnh đại diện</strong>
                <small>Hỗ trợ JPG, PNG hoặc WebP tối đa 2MB.</small>
            </div>
            <div class="profile-avatar-actions">
                <label class="profile-upload-btn">
                    ${icon('upload', 'ico-xs', '1.8')}
                    <span>Tải ảnh lên</span>
                    <input type="file" id="profile-avatar-input" accept="image/jpeg,image/png,image/webp" hidden>
                </label>
                <button type="button" id="profile-avatar-reset" class="secondary" style="font-size:12.5px;padding:8px 12px">Xóa ảnh</button>
            </div>
        </div>

        <form class="profile-form-grid" data-form="profile">
            <label>Email<input value="${esc(u.email || '')}" disabled></label>
            <label>Tên hiển thị<input name="displayName" required minlength="2" maxlength="80" value="${esc(u.displayName || '')}"></label>
            <label>Tên đăng nhập<input name="username" minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" value="${esc(u.username || '')}" placeholder="Dùng để đăng nhập thay email"></label>
            <label>Giới tính<select name="gender"><option value="">Chưa chọn</option><option value="MALE"${u.gender === 'MALE' ? ' selected' : ''}>Nam</option><option value="FEMALE"${u.gender === 'FEMALE' ? ' selected' : ''}>Nữ</option><option value="OTHER"${u.gender === 'OTHER' ? ' selected' : ''}>Khác</option></select></label>
            <label>Số điện thoại<input name="phone" type="tel" maxlength="20" value="${esc(u.phone || '')}" placeholder="0912345678"></label>
            <label>Khu vực mặc định<input name="address" maxlength="200" value="${esc(u.address || '')}" placeholder="Quận/Huyện, Tỉnh/Thành phố"></label>
            <div class="profile-form-actions"><button class="primary">Lưu thay đổi</button></div>
        </form>
    </div>`;

    return accountShell('profile', u, content);
}

export function mountProfile(root) {
    const ac = new AbortController();
    const { signal } = ac;
    const fileInput = root.querySelector('#profile-avatar-input');
    const resetBtn = root.querySelector('#profile-avatar-reset');

    async function updateAvatar(dataUrl, msg) {
        try {
            const res = await api('/me', 'PATCH', { avatarDataUrl: dataUrl });
            setUser(res.data);
            const box = root.querySelector('#profile-avatar-box');
            const sideBox = root.querySelector('.account-sidebar-avatar');
            const html = renderProfileAvatar(res.data);
            if (box) box.innerHTML = html;
            if (sideBox) sideBox.innerHTML = html;
            header();
            toast(msg);
        } catch (err) {
            toast(err.message);
        }
    }

    async function compressAvatar(file) {
        const objectUrl = URL.createObjectURL(file);
        try {
            const img = await new Promise((resolve, reject) => {
                const el = new Image();
                el.onload = () => resolve(el);
                el.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
                el.src = objectUrl;
            });
            const size = 256;
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const ctx2d = canvas.getContext('2d');
            const scale = Math.max(size / img.width, size / img.height);
            const w = img.width * scale;
            const h = img.height * scale;
            ctx2d.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
            return canvas.toDataURL('image/jpeg', 0.85);
        } finally {
            URL.revokeObjectURL(objectUrl);
        }
    }

    if (fileInput) {
        fileInput.addEventListener(
            'change',
            async () => {
                const file = fileInput.files?.[0];
                if (!file) return;
                if (file.size > 2 * 1024 * 1024) {
                    toast('Ảnh đại diện tối đa 2MB.');
                    return;
                }
                try {
                    const dataUrl = await compressAvatar(file);
                    await updateAvatar(dataUrl, 'Đã cập nhật ảnh đại diện.');
                } catch (err) {
                    toast(err.message);
                } finally {
                    fileInput.value = '';
                }
            },
            { signal }
        );
    }

    if (resetBtn) {
        resetBtn.addEventListener(
            'click',
            () => updateAvatar('', 'Đã khôi phục ảnh đại diện mặc định.'),
            { signal }
        );
    }

    return () => ac.abort();
}
