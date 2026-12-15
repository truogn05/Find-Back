import { $, app } from '../utils/dom.js';
import { fm } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { get, post, api, user, setSession, setUser } from '../services/api.js';
import { toast } from '../components/toast.js';
import { ask } from '../components/dialog.js';
import { openHandoverReviewModal } from '../components/review-modal.js';
import { nav, render } from './router.js';
import { cards } from '../components/post-card.js';
import { viewState } from '../stores/view-state.js';
import { embed } from '../features/matching/embedder.js';
import { readLocation } from '../features/map/map.js';
import { chat } from '../features/claims/pages.js';
import {
    registration,
    setRegistration,
    getPendingRegistration,
    setPendingRegistration,
    clearPendingRegistration,
} from '../features/auth/registration-state.js';
import { clearSettingsCache } from '../utils/preferences.js';

app.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-toggle-pw]');
    if (toggle) {
        const input = document.getElementById(toggle.dataset.togglePw);
        if (!input) return;
        const visible = input.type === 'password';
        input.type = visible ? 'text' : 'password';
        toggle.setAttribute('aria-pressed', String(visible));
        toggle.setAttribute('aria-label', visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
        toggle.innerHTML = icon(visible ? 'eye' : 'eyeOff', 'ico-sm', '1.9');
        return;
    }
    const button = event.target.closest('[data-password-toggle]');
    if (!button) return;
    const input = button.previousElementSibling;
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    button.textContent = visible ? 'Ẩn' : 'Hiện';
    button.setAttribute('aria-pressed', String(visible));
    button.setAttribute('aria-label', visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
});

app.addEventListener('change', (e) => {
    if (e.target.name === 'images' && $('#previews')) {
        $('#previews').innerHTML = '';
        for (const f of [...e.target.files].slice(0, 3)) {
            const el = document.createElement('img'),
                u = URL.createObjectURL(f);
            viewState.urls.push(u);
            el.src = u;
            el.alt = f.name;
            $('#previews').append(el);
        }
    }
});
app.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-form]');
    if (!f) return;
    e.preventDefault();
    const submit = f.querySelector('button:not([type=button])');
    if (submit?.disabled) return;
    if (submit) {
        submit.disabled = true;
        submit.dataset.busy = 'true';
    }
    const error = f.querySelector('.account-error');
    if (error) error.hidden = true;
    try {
        const a = f.dataset.form,
            b = fm(f);
        if (a === 'filter') {
            nav(
                location.pathname +
                    '?' +
                    new URLSearchParams(Object.entries(b).filter(([, v]) => v))
            );
            return;
        }
        if (a === 'register') {
            const email = String(b.email || '').trim();
            const otpCode = String(b.otpCode || '').trim();
            if (!email || !/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) {
                f.querySelector('[name=email]')?.focus();
                throw Error('Vui lòng nhập địa chỉ email hợp lệ.');
            }
            if (!/^\d{6}$/.test(otpCode)) {
                f.querySelector('[name=otpCode]')?.focus();
                throw Error('Vui lòng nhập đúng mã xác nhận OTP gồm 6 chữ số.');
            }
            const r = await post('/auth/register-otp/verify', {
                email,
                otpCode,
                ...(b.turnstileToken ? { turnstileToken: b.turnstileToken } : {}),
            });
            setPendingRegistration({
                email: r.email,
                registrationToken: r.registrationToken,
            });
            toast('Xác thực email thành công! Vui lòng hoàn tất thông tin tài khoản.');
            nav('/register/complete');
        }
        if (a === 'register-complete') {
            const pendingReg = getPendingRegistration();
            if (!pendingReg?.email || !pendingReg?.registrationToken) {
                nav('/register', true);
                throw Error('Phiên xác thực email đã hết hạn. Vui lòng xác thực lại OTP.');
            }
            const password = String(b.password || '');
            const confirmPassword = String(b.confirmPassword || '');
            const displayName = String(b.displayName || '').trim();
            const username = String(b.username || '').trim();
            const birthDate = String(b.birthDate || '').trim();
            if (password.length < 8) {
                f.querySelector('[name=password]')?.focus();
                throw Error('Mật khẩu cần tối thiểu 8 ký tự.');
            }
            if (password !== confirmPassword) {
                f.querySelector('[name=confirmPassword]')?.focus();
                throw Error('Mật khẩu xác nhận không khớp.');
            }
            if (displayName.length < 2 || displayName.length > 80) {
                f.querySelector('[name=displayName]')?.focus();
                throw Error('Tên hiển thị cần từ 2 đến 80 ký tự.');
            }
            if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
                f.querySelector('[name=username]')?.focus();
                throw Error('Tên đăng nhập cần 3–30 ký tự (chỉ gồm chữ cái, số, ".", "_" hoặc "-").');
            }
            if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) {
                f.querySelector('[name=birthDate]')?.focus();
                throw Error('Vui lòng chọn ngày sinh hợp lệ.');
            }
            if (!b.provinceId) {
                f.querySelector('[name=provinceId]')?.focus();
                throw Error('Vui lòng chọn Tỉnh / Thành phố.');
            }
            if (!b.ward) {
                f.querySelector('#reg-ward-search')?.focus();
                throw Error('Vui lòng chọn Phường / Xã hợp lệ từ danh sách.');
            }
            const r = await post('/auth/register', {
                ...b,
                email: pendingReg.email,
                registrationToken: pendingReg.registrationToken,
            });
            clearPendingRegistration();
            setSession(r.accessToken, r.user);
            toast('Đăng ký tài khoản thành công!');
            nav('/');
        }
        if (a === 'login') {
            if (!String(b.identifier || '').trim()) {
                f.querySelector('[name=identifier]')?.focus();
                throw Error('Vui lòng nhập email hoặc tên đăng nhập.');
            }
            if (!String(b.password || '')) {
                f.querySelector('[name=password]')?.focus();
                throw Error('Vui lòng nhập mật khẩu.');
            }
            try {
                const r = await post('/auth/login', {
                    identifier: b.identifier,
                    password: b.password,
                    remember: !!b.remember,
                    ...(b.mfaCode ? { mfaCode: b.mfaCode } : {}),
                });
                setSession(r.accessToken, r.user);
                const next = new URLSearchParams(location.search).get('next');
                const fallback = r.user?.role === 'ADMIN' ? '/admin' : '/';
                nav(next && /^\/(?![\/\\])/.test(next) ? next : fallback);
            } catch (err) {
                if (err.code === 'MFA_REQUIRED') {
                    const box = $('#mfa-fallback-box');
                    if (box && !box.querySelector('[name=mfaCode]')) {
                        box.innerHTML =
                            '<div class="auth-field"><label class="auth-field-label" for="auth-mfa-fallback">Mã xác thực 2 bước (tài khoản đã bật 2FA)</label><div class="auth-input-wrap"><input id="auth-mfa-fallback" name="mfaCode" autocomplete="one-time-code" maxlength="20" required placeholder="Nhập mã TOTP 6 số hoặc mã khôi phục" style="padding-left:14px"></div></div>';
                        box.querySelector('input')?.focus();
                    }
                }
                throw err;
            }
        }
        if (a === 'onboarding') {
            const displayName = String(b.displayName || '').trim();
            const username = String(b.username || '').trim();
            if (displayName.length < 2 || displayName.length > 80) {
                f.querySelector('[name=displayName]')?.focus();
                throw Error('Tên hiển thị cần từ 2 đến 80 ký tự.');
            }
            if (!/^[a-zA-Z0-9._-]{3,30}$/.test(username)) {
                f.querySelector('[name=username]')?.focus();
                throw Error('Tên đăng nhập cần 3–30 ký tự (chỉ gồm chữ cái, số, ".", "_" hoặc "-").');
            }
            setUser((await api('/me', 'PATCH', { ...b, onboarding: true })).data);
            toast('Hoàn thiện thông tin thành công!');
            nav('/');
        }
        if (a === 'profile') {
            setUser((await api('/me', 'PATCH', b)).data);
            toast('Đã lưu.');
            render();
        }
        if (a === 'post' || a === 'image-search') {
            const files = [...f.querySelector('[name=images]').files];
            if (
                files.length > 3 ||
                files.some(
                    (x) =>
                        x.size > 5 * 1024 * 1024 ||
                        !['image/jpeg', 'image/png', 'image/webp'].includes(x.type)
                )
            )
                throw Error('Chỉ nhận tối đa 3 ảnh JPEG/PNG/WebP, 5 MB/ảnh.');
            if (a === 'post') {
                if (!b.categoryId) {
                    throw Error('Vui lòng chọn danh mục đồ vật.');
                }
                const keepImageIds = new FormData(f).getAll('keep');
                if (b.type === 'FOUND' && files.length === 0 && keepImageIds.length === 0) {
                    throw Error('Tin nhặt được cần tải lên ít nhất 1 ảnh.');
                }
                const eventAt =
                    b.eventDate && b.eventTime
                        ? `${b.eventDate}T${b.eventTime}:00+07:00`
                        : b.eventAt
                          ? b.eventAt + ':00+07:00'
                          : '';
                if (!eventAt) {
                    throw Error('Vui lòng chọn đầy đủ ngày và giờ xảy ra.');
                }
                const wardSearchVal = f.querySelector('#ward-search')?.value.trim() || '';
                if (
                    wardSearchVal &&
                    !b.ward &&
                    !(b.type === 'LOST' && wardSearchVal === 'Không rõ')
                ) {
                    throw Error('Vui lòng chọn Xã/Phường hợp lệ từ danh sách gợi ý.');
                }
                const features = [];
                for (const [i, file] of files.entries()) {
                    if (b.useAI) {
                        $('#ai-progress').textContent = `Đang xử lý ảnh ${i + 1}/${files.length}…`;
                        try {
                            features.push(await embed(file));
                        } catch (err) {
                            features.push({ embedding: null });
                            $('#ai-progress').textContent = 'AI chưa khả dụng: ' + err.message;
                        }
                    } else features.push({ embedding: null });
                }
                const form = new FormData(),
                    pid = f.dataset.id;
                form.append(
                    'payload',
                    JSON.stringify({
                        type: b.type,
                        title: b.title,
                        description: b.description,
                        categoryId: b.categoryId,
                        areaId: b.areaId,
                        ward: b.ward || null,
                        locationDetail: b.locationDetail || null,
                        hasReward: b.type === 'LOST' && !!b.hasReward,
                        contactName: b.contactName || null,
                        contactPhone: b.contactPhone || null,
                        contactNote: b.contactNote || null,
                        hideContact: !!b.hideContact,
                        eventAt,
                        keepImageIds,
                        imageFeatures: features,
                        location: readLocation(b),
                        version: Number(f.dataset.version),
                    })
                );
                files.forEach((x) => form.append('images', x));
                const r = await api(pid ? '/posts/' + pid : '/posts', pid ? 'PATCH' : 'POST', form);
                if (!pid && user?.id) {
                    try {
                        localStorage.removeItem('findback-draft:' + user.id);
                    } catch {}
                }
                toast(
                    features.some((x) => !x.embedding) && b.useAI
                        ? 'Đã đăng; một số ảnh chưa có đặc trưng AI.'
                        : 'Đã đăng tin thành công.'
                );
                viewState.beforeLeave = null;
                nav('/posts/' + r.data.id, false, { skipGuard: true });
            } else {
                $('#ai-progress').textContent = 'Đang trích xuất đặc trưng…';
                const v = await embed(files[0]);
                const r = await post('/search/image', {
                    ...v,
                    type: b.type,
                    filters: Object.fromEntries(
                        ['categoryId', 'areaId', 'from', 'to']
                            .filter((k) => b[k])
                            .map((k) => [k, b[k]])
                    ),
                });
                $('#ai-progress').textContent = 'Đã xử lý ảnh.';
                $('#results').innerHTML =
                    '<div class="notice">Chỉ hiện tin đã có vector. Điểm không xác minh quyền sở hữu.</div>' +
                    cards(r);
            }
        }
        if (a === 'claim') {
            const r = await post('/claims', { ...b, foundPostId: f.dataset.id });
            toast('Đã gửi yêu cầu.');
            nav('/claims/' + r.id);
        }
        if (a === 'message') {
            await post('/claims/' + f.dataset.id + '/messages', {
                body: b.body,
                clientMsgId: crypto.randomUUID(),
            });
            f.reset();
            $('#chat').innerHTML = await chat(f.dataset.id);
            $('#chat').scrollTop = $('#chat').scrollHeight;
        }
    } catch (err) {
        if (f.dataset.form === 'login' && err.code === 'MFA_REQUIRED') {
            const box = f.querySelector('#legacy-mfa');
            box.hidden = false;
            f.elements.mfaCode.disabled = false;
            f.elements.mfaCode.focus();
        }
        if (error) {
            error.textContent = err.message;
            error.hidden = false;
        } else toast(err.message);
        if ($('#ai-progress') && f.dataset.form === 'image-search')
            $('#ai-progress').textContent = err.message;
    } finally {
        if (submit) {
            delete submit.dataset.busy;
            submit.disabled = false;
        }
    }
});
async function act(el) {
    if (el.dataset.act === 'v2-conversation') {
        const c = await post('/messenger/conversations', { postId: el.dataset.id });
        nav('/messenger/' + c.id);
        return;
    }
    const a = el.dataset.act,
        d = el.dataset;
    let r;
    if (a === 'next') {
        const q = new URLSearchParams(location.search);
        q.set('cursor', d.cursor);
        nav(location.pathname + '?' + q);
        return;
    }
    if (a === 'reload') {
        render();
        return;
    }
    if (a === 'logout') {
        try {
            if ('serviceWorker' in navigator) {
                const reg = await navigator.serviceWorker.getRegistration();
                const sub = await reg?.pushManager?.getSubscription();
                if (sub) {
                    await post('/push/unsubscribe', { endpoint: sub.endpoint });
                    await sub.unsubscribe();
                }
            }
        } catch {}
        await post('/auth/logout');
        clearSettingsCache();
        setSession(null, null);
        nav('/');
        return;
    }
    if (a === 'post-close') {
        r = await ask('Đóng tin', 'Tin đã đóng không thể mở lại.');
        if (!r) return;
        await post('/posts/' + d.id + '/close', { ...r, version: Number(d.version) });
    } else if (a === 'moderate') {
        r = await ask(
            'Kiểm duyệt tin',
            'Kiểm tra nội dung trước khi xác nhận.',
            d.action !== 'APPROVE'
        );
        if (!r) return;
        await post('/admin/posts/' + d.id + '/moderate', {
            ...r,
            version: Number(d.version),
            action: d.action,
        });
    } else if (a === 'claim-action') {
        r = await ask(
            {
                accept: 'Chấp nhận yêu cầu',
                reject: 'Từ chối yêu cầu',
                withdraw: 'Rút yêu cầu',
                confirm: 'Xác nhận bàn giao thực tế',
                dispute: 'Mở tranh chấp',
                'cancel-intent': 'Thay đổi ý định hủy',
            }[d.action],
            d.action === 'confirm'
                ? 'Chỉ xác nhận nếu bạn thực sự đã giao hoặc nhận đồ.'
                : 'Kiểm tra trước khi xác nhận.',
            ['reject', 'dispute'].includes(d.action)
        );
        if (!r) return;
        const claimRes = await post('/claims/' + d.id + '/' + d.action, {
            ...r,
            agree: d.agree === 'true',
        });
        if (d.action === 'confirm' && claimRes?.status === 'COMPLETED') {
            toast('Bàn giao hoàn tất! Hãy đánh giá trải nghiệm của bạn.');
            const peerName =
                user?.id === claimRes.finderId ? claimRes.claimantName : claimRes.finderName;
            openHandoverReviewModal({
                claimId: d.id,
                peerName: peerName || 'đối phương',
                autoSkipOnDismiss: true,
                onDone: () => render(),
            });
            return;
        }
    } else if (a === 'report-post' || a === 'report-message') {
        r = await ask('Báo cáo vi phạm');
        if (!r) return;
        await post('/reports', { ...r, [a === 'report-post' ? 'postId' : 'messageId']: d.id });
    } else if (a === 'read') await api('/notifications/' + d.id + '/read', 'PATCH', { read: true });
    else if (a === 'read-all') await post('/notifications/read-all');
    else if (a === 'user-status') {
        r = await ask('Thay đổi trạng thái tài khoản');
        if (!r) return;
        await api('/admin/users/' + d.id + '/status', 'PATCH', { ...r, status: d.status });
    } else if (a === 'resolve-case') {
        r = await ask('Giải quyết vụ việc', 'Ghi lý do và hành động đã thực hiện.');
        if (!r) return;
        await post('/admin/' + d.kind + '/' + d.id + '/resolve', { ...r, action: d.action });
    } else if (a === 'reembed') {
        toast('Đang trích xuất đặc trưng…');
        const b = await api(`/posts/${d.pid}/images/${d.iid}`, 'GET', undefined, true);
        const v = await embed(b);
        await api(`/posts/${d.pid}/images/${d.iid}/embedding`, 'PUT', v);
    } else return;
    toast('Thao tác thành công.');
    render();
}
document.addEventListener('click', async (e) => {
    const navPageBtn = e.target.closest('[data-nav-page]');
    if (navPageBtn && !navPageBtn.disabled) {
        const nextPage = Math.max(1, Math.floor(Number(navPageBtn.dataset.navPage) || 1));
        const q = new URLSearchParams(location.search);
        if (nextPage > 1) q.set('page', String(nextPage));
        else q.delete('page');
        q.delete('cursor');
        nav(location.pathname + (q.toString() ? '?' + q.toString() : ''));
        return;
    }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    el.disabled = true;
    try {
        await act(el);
    } catch (err) {
        toast(err.message);
    } finally {
        el.disabled = false;
    }
});
