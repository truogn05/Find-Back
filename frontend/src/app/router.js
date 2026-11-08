import { get, post, api, user, token, setSession } from '../services/api.js';
import { $, app } from '../utils/dom.js';
import { empty, esc, btn, link, fm } from '../components/ui.js';
import { toast } from '../components/toast.js';
import { hydrate } from '../components/post-card.js';
import { viewState } from '../stores/view-state.js';
import { header } from '../layouts/header.js';
import { isV2, publicV2, mountV2, mountPicker } from '../features/index.js';
import { googleButton, antiBot } from '../features/auth/identity.js';
import { home } from '../pages/home.js';
import { listPosts } from '../features/posts/list.js';
import { auth } from '../features/auth/login-page.js';
import { detail } from '../features/posts/detail.js';
import { postForm } from '../features/posts/form.js';
import { matches, search } from '../features/matching/pages.js';
import { claims, chat, claimDetail } from '../features/claims/pages.js';
import { notifications } from '../features/notifications/page.js';
import { profile } from '../features/users/profile.js';
import { adminHome, adminList, caseDetail } from '../features/admin/pages.js';

export function nav(p, replace = false) {
    history[replace ? 'replaceState' : 'pushState']({}, '', p);
    scrollTo(0, 0);
    render();
}
addEventListener('popstate', render);
document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-nav]');
    if (a && !e.ctrlKey && !e.metaKey && e.button === 0) {
        e.preventDefault();
        nav(a.getAttribute('href'));
    }
});
function requireUser(admin = false) {
    if (!user) {
        nav('/login?next=' + encodeURIComponent(location.pathname), true);
        return false;
    }
    if (admin && user.role !== 'ADMIN') {
        app.innerHTML = empty('Bạn không có quyền quản trị.');
        return false;
    }
    return true;
}
export async function render() {
    const e = ++viewState.epoch;
    viewState.cleanup?.();
    viewState.cleanup = null;
    clearInterval(viewState.timer);
    viewState.urls.forEach(URL.revokeObjectURL);
    viewState.urls = [];
    header();
    app.innerHTML = '<div class="loading">Đang tải dữ liệu…</div>';
    const p = location.pathname;
    try {
        let out, m;
        if (isV2(p)) {
            if (!publicV2(p) && !requireUser(p === '/admin/insights')) return;
            const root = document.createElement('section');
            app.replaceChildren(root);
            const cleanup = await mountV2(
                root,
                { get, post, api, esc, user, toast, nav, token: () => token },
                p
            );
            if (e !== viewState.epoch) {
                cleanup?.();
                return;
            }
            viewState.cleanup = typeof cleanup === 'function' ? cleanup : null;
            return;
        }
        if (p === '/') out = await home();
        else if (p === '/posts') out = await listPosts();
        else if (p === '/login' || p === '/register') out = auth(p === '/register');
        else if (p === '/new') {
            if (!requireUser()) return;
            out = await postForm();
        } else if ((m = p.match(/^\/posts\/([^/]+)\/edit$/))) {
            if (!requireUser()) return;
            out = await postForm(m[1]);
        } else if ((m = p.match(/^\/posts\/([^/]+)$/))) out = await detail(m[1]);
        else if (p === '/image-search') {
            if (!requireUser()) return;
            out = await search();
        } else if (p === '/me/posts') {
            if (!requireUser()) return;
            out = await listPosts('own');
        } else if ((m = p.match(/^\/me\/posts\/([^/]+)\/matches$/))) {
            if (!requireUser()) return;
            out = await matches(m[1]);
        } else if (p === '/me/claims') {
            if (!requireUser()) return;
            out = await claims();
        } else if ((m = p.match(/^\/claims\/([^/]+)$/))) {
            if (!requireUser()) return;
            out = await claimDetail(m[1]);
        } else if (p === '/profile' || p === '/notifications') {
            if (!requireUser()) return;
            out = p === '/profile' ? profile() : await notifications();
        } else if (p.startsWith('/admin')) {
            if (!requireUser(true)) return;
            if (p === '/admin') out = await adminHome();
            else if (p === '/admin/posts') out = await listPosts('admin');
            else if ((m = p.match(/^\/admin\/(reports|disputes)\/([^/]+)$/)))
                out = await caseDetail(m[1], m[2]);
            else if ((m = p.match(/^\/admin\/(reports|disputes|users|audit)$/)))
                out = await adminList(m[1]);
        }
        if (e !== viewState.epoch) return;
        app.innerHTML = out || empty('Không tìm thấy trang.');
        await hydrate();
        if (p === '/login' || p === '/register') {
            try {
                const cfg = await get('/account/google/config');
                if (e !== viewState.epoch) return;
                if (p === '/register')
                    viewState.cleanup = await antiBot($('#turnstile-box'), cfg.turnstileSiteKey);
                await googleButton($('#google-login'), cfg.clientId, async (credential) => {
                    try {
                        const r = await post('/auth/google', {
                            credential,
                            mfaCode: $('#app [name=mfaCode]')?.value || '',
                        });
                        setSession(r.accessToken, r.user);
                        nav('/');
                    } catch (err) {
                        toast(err.message);
                    }
                });
            } catch (err) {
                toast(err.message);
            }
        }
        if (p === '/new' || p.endsWith('/edit')) {
            const cleanup = await mountPicker(app);
            if (e !== viewState.epoch) {
                cleanup?.();
                return;
            }
            viewState.cleanup = cleanup;
            if (p === '/new') {
                const f = app.querySelector('[data-form=post]'),
                    key = 'findback-draft:' + user.id;
                $('#save-draft').onclick = () => {
                    const b = fm(f);
                    delete b.images;
                    delete b.keep;
                    localStorage.setItem(key, JSON.stringify(b));
                    toast('Đã lưu bản nháp văn bản trên thiết bị; ảnh không được lưu.');
                };
                $('#load-draft').onclick = () => {
                    try {
                        const b = JSON.parse(localStorage.getItem(key) || '{}');
                        for (const k of [
                            'type',
                            'categoryId',
                            'title',
                            'description',
                            'areaId',
                            'eventAt',
                            'lat',
                            'lng',
                            'precision',
                        ])
                            if (b[k] != null && f.elements[k]) f.elements[k].value = b[k];
                        toast('Đã khôi phục văn bản; kiểm tra lại vị trí và ảnh.');
                    } catch {
                        toast('Không đọc được bản nháp.');
                    }
                };
            }
        }
        if (p.startsWith('/claims/')) {
            const x = $('#chat');
            if (x) x.scrollTop = x.scrollHeight;
            viewState.timer = setInterval(async () => {
                if (document.hidden || e !== viewState.epoch || !$('#chat')) return;
                try {
                    const x = $('#chat'),
                        h = await chat(x.dataset.id);
                    if (e === viewState.epoch && h !== x.innerHTML) {
                        x.innerHTML = h;
                        x.scrollTop = x.scrollHeight;
                    }
                } catch {}
            }, 6000);
        } else if (p === '/notifications')
            viewState.timer = setInterval(async () => {
                if (document.hidden || e !== viewState.epoch) return;
                try {
                    const h = await notifications();
                    if (e === viewState.epoch) app.innerHTML = h;
                } catch {}
            }, 10000);
    } catch (err) {
        if (e === viewState.epoch)
            app.innerHTML = `<div class="notice error">${esc(err.message)}</div>${btn('Thử lại', 'reload')} ${link('/', 'Trang chủ', 'secondary')}`;
    }
}
