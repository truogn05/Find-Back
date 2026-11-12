import { $, app } from '../utils/dom.js';
import { fm } from '../components/ui.js';
import { get, post, api, user, setSession, setUser } from '../services/api.js';
import { toast } from '../components/toast.js';
import { ask } from '../components/dialog.js';
import { nav, render } from './router.js';
import { cards } from '../components/post-card.js';
import { viewState } from '../stores/view-state.js';
import { embed } from '../features/matching/embedder.js';
import { readLocation } from '../features/map/map.js';
import { chat } from '../features/claims/pages.js';
import { registration, setRegistration } from '../features/auth/registration-state.js';

app.addEventListener('click', (event) => {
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
            if (b.password !== b.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
            setRegistration(await post('/auth/register', b));
            nav('/register/verify');
            return;
        }
        if (a === 'register-verify' || a === 'register-resend') {
            const pending = registration();
            if (!pending) throw Error('Vui lòng đăng ký lại.');
            if (a === 'register-verify') {
                await post('/auth/register/verify', {
                    registrationId: pending.registrationId,
                    code: b.code,
                });
                setRegistration(null);
                toast('Xác thực thành công. Bạn có thể đăng nhập.');
                nav('/login', true);
            } else {
                setRegistration(
                    await post('/auth/register/resend', { registrationId: pending.registrationId })
                );
                toast('Đã gửi mã mới.');
                render();
            }
            return;
        }
        if (a === 'login') {
            const r = await post('/auth/login', { ...b, remember: f.elements.remember.checked });
            setSession(r.accessToken, r.user);
            const next = new URLSearchParams(location.search).get('next');
            nav(next && /^\/(?![\/\\])/.test(next) ? next : '/');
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
                        eventAt: b.eventAt + ':00+07:00',
                        keepImageIds: new FormData(f).getAll('keep'),
                        imageFeatures: features,
                        location: readLocation(b),
                        version: Number(f.dataset.version),
                    })
                );
                files.forEach((x) => form.append('images', x));
                const r = await api(pid ? '/posts/' + pid : '/posts', pid ? 'PATCH' : 'POST', form);
                toast(
                    features.some((x) => !x.embedding) && b.useAI
                        ? 'Đã đăng; một số ảnh chưa có đặc trưng AI.'
                        : 'Đã gửi tin để kiểm duyệt.'
                );
                nav('/posts/' + r.data.id);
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
        await post('/claims/' + d.id + '/' + d.action, { ...r, agree: d.agree === 'true' });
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
