import { get, post, api, user, token, setSession, prefetchApi } from '../services/api.js';
import { $, app } from '../utils/dom.js';
import { empty, esc, btn, link, fm } from '../components/ui.js';
import { toast } from '../components/toast.js';
import { choose } from '../components/dialog.js';
import { hydrate } from '../components/post-card.js';
import { viewState } from '../stores/view-state.js';
import { header } from '../layouts/header.js';
import { isV2, publicV2, mountV2, mountPicker } from '../features/index.js';
import { googleButton, antiBot } from '../features/auth/identity.js';
import { home, homeShell, mountHome } from '../pages/home.js';
import { listPosts, exploreShell, mountExplore } from '../features/posts/list.js';
import { catalogs } from '../features/posts/catalogs.js';
import { auth, onboarding, registerComplete } from '../features/auth/login-page.js';
import { getPendingRegistration } from '../features/auth/registration-state.js';
import { detail, mountDetail } from '../features/posts/detail.js';
import { publicProfile, mountPublicProfile } from '../features/users/public-profile.js';
import { postForm, mountPostForm } from '../features/posts/form.js';
import { matches, search } from '../features/matching/pages.js';
import { chat, claimDetail } from '../features/claims/pages.js';
import { notifications } from '../features/notifications/page.js';
import { adminHome, adminList, caseDetail } from '../features/admin/pages.js';

export async function nav(p, replace = false, { skipGuard = false } = {}) {
    if (!skipGuard && typeof viewState.beforeLeave === 'function') {
        const ok = await viewState.beforeLeave(p);
        if (!ok) return;
        viewState.beforeLeave = null;
    }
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

function prefetchForHref(href) {
    if (!href) return;
    const clean = href.split('#')[0];
    if (clean === '/posts') {
        catalogs().catch(() => {});
        prefetchApi('/posts?limit=24&page=1');
    } else if (clean === '/') {
        catalogs().catch(() => {});
        prefetchApi('/posts?limit=24');
    } else if (clean === '/me/posts' && user) {
        catalogs().catch(() => {});
        prefetchApi('/me/posts?limit=24&page=1');
    } else if (clean === '/profile' && user) {
        prefetchApi('/me/profile');
    } else {
        const m = clean.match(/^\/posts\/([^/?#]+)$/);
        if (m) prefetchApi('/posts/' + m[1]);
    }
}

document.addEventListener(
    'pointerenter',
    (e) => {
        const a = e.target?.closest?.('a[data-nav]');
        if (a) prefetchForHref(a.getAttribute('href'));
    },
    { capture: true }
);
document.addEventListener('focusin', (e) => {
    const a = e.target?.closest?.('a[data-nav]');
    if (a) prefetchForHref(a.getAttribute('href'));
});

function shellForPath(p) {
    if (p === '/') return homeShell();
    if (p === '/posts') return exploreShell('public');
    if (p === '/me/posts' && user) return exploreShell('own');
    if (p === '/admin/posts' && user?.role === 'ADMIN') return exploreShell('admin');
    if (/^\/posts\/[^/]+$/.test(p) && p !== '/posts/new') {
        return '<div class="skel-detail"><div class="fb-skel skel-media"></div><div class="skel-body"><div class="fb-skel skel-line skel-line--lg"></div><div class="fb-skel skel-line"></div><div class="fb-skel skel-line skel-line--short"></div></div></div>';
    }
    if (p === '/profile' || /^\/users\/[^/]+$/.test(p)) {
        const cards =
            '<div class="skel-card"><div class="fb-skel skel-media"></div><div class="skel-body"><div class="fb-skel skel-line"></div><div class="fb-skel skel-line skel-line--short"></div></div></div>'.repeat(
                3
            );
        return `<div class="skel-profile"><div class="fb-skel skel-media"></div><div class="skel-grid">${cards}</div></div>`;
    }
    return '<div class="loading">Đang tải dữ liệu…</div>';
}
function requireUser(admin = false) {
    if (!user) {
        nav('/login?next=' + encodeURIComponent(location.pathname + location.search), true);
        return false;
    }
    if (admin && user.role !== 'ADMIN') {
        app.innerHTML = empty('Bạn không có quyền quản trị.');
        return false;
    }
    return true;
}
export async function render() {
    let p = location.pathname;
    const legacyTabs = {
        '/info': 'info',
        '/account': 'security',
        '/watches': 'privacy',
    };
    if (legacyTabs[p]) {
        history.replaceState({}, '', `/settings?tab=${legacyTabs[p]}`);
        p = '/settings';
    }
    if (p === '/settings' && user) {
        const existingWs = app.querySelector('.account-workspace[data-settings-workspace="1"]');
        if (existingWs && typeof existingWs.__switchSettingsTab === 'function') {
            header();
            const nextTab = new URLSearchParams(location.search).get('tab') || 'info';
            await existingWs.__switchSettingsTab(nextTab, false);
            return;
        }
    }
    if (p === '/' && user?.role === 'ADMIN') {
        nav('/admin', true);
        return;
    }
    if (p === '/admin/posts' && user?.role === 'ADMIN') {
        nav('/admin', true);
        return;
    }
    if ((p === '/login' || p === '/register') && user) {
        nav(user.role === 'ADMIN' ? '/admin' : '/', true);
        return;
    }
    const e = ++viewState.epoch;
    viewState.controller?.abort();
    const controller = new AbortController();
    viewState.controller = controller;
    const { signal } = controller;
    viewState.beforeLeave = null;
    viewState.cleanup?.();
    viewState.cleanup = null;
    clearInterval(viewState.timer);
    viewState.urls.forEach(URL.revokeObjectURL);
    viewState.urls = [];
    header();
    document.body.classList.toggle('is-map-page', p === '/map');
    app.classList.toggle('is-home', p === '/');
    app.classList.toggle('is-messenger', p === '/messenger' || p.startsWith('/messenger/'));
    app.innerHTML = shellForPath(p);
    try {
        let out,
            m,
            detailPid = null,
            profileUid = null;
        if (isV2(p)) {
            if (!publicV2(p) && !requireUser(p.startsWith('/admin'))) return;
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
        if (p === '/') out = await home({ signal });
        else if (p === '/posts') out = await listPosts('public', { signal });
        else if (p === '/login' || p === '/register') out = auth(p === '/register');
        else if (p === '/register/complete') {
            const pendingReg = getPendingRegistration();
            if (!pendingReg?.email || !pendingReg?.registrationToken) {
                toast('Vui lòng xác thực email bằng mã OTP trước.');
                nav('/register', true);
                return;
            }
            out = registerComplete(pendingReg.email);
        } else if (p === '/onboarding') {
            if (!requireUser()) return;
            out = onboarding(user);
        } else if (p === '/new') {
            if (!requireUser()) return;
            out = await postForm();
        } else if ((m = p.match(/^\/posts\/([^/]+)\/edit$/))) {
            if (!requireUser()) return;
            out = await postForm(m[1]);
        } else if ((m = p.match(/^\/posts\/([^/]+)$/))) {
            detailPid = m[1];
            out = await detail(detailPid, { signal });
        } else if (p === '/profile') {
            if (!requireUser()) return;
            profileUid = 'me';
            out = await publicProfile('me', { signal });
        } else if ((m = p.match(/^\/users\/([^/]+)$/))) {
            profileUid = m[1];
            out = await publicProfile(profileUid, { signal });
        } else if (p === '/image-search') {
            if (!requireUser()) return;
            out = await search();
        } else if (p === '/me/posts') {
            if (!requireUser()) return;
            out = await listPosts('own', { signal });
        } else if ((m = p.match(/^\/me\/posts\/([^/]+)\/matches$/))) {
            if (!requireUser()) return;
            out = await matches(m[1]);
        } else if ((m = p.match(/^\/claims\/([^/]+)$/))) {
            if (!requireUser()) return;
            out = await claimDetail(m[1]);
        } else if (p === '/notifications') {
            if (!requireUser()) return;
            out = await notifications();
        } else if (p.startsWith('/admin')) {
            if (!requireUser(true)) return;
            if (p === '/admin') out = await adminHome();
            else if (p === '/admin/posts') out = await listPosts('admin', { signal });
            else if ((m = p.match(/^\/admin\/(reports|disputes)\/([^/]+)$/)))
                out = await caseDetail(m[1], m[2]);
            else if ((m = p.match(/^\/admin\/(reports|disputes|users|audit)$/)))
                out = await adminList(m[1]);
        }
        if (e !== viewState.epoch) return;
        app.innerHTML = out || empty('Không tìm thấy trang.');
        hydrate({ signal }).catch(() => {});
        if (p === '/') {
            viewState.cleanup = mountHome(app);
        } else if (p === '/posts') {
            viewState.cleanup = mountExplore(app);
        } else if (detailPid) {
            viewState.cleanup = mountDetail(app, detailPid);
        } else if (profileUid) {
            viewState.cleanup = mountPublicProfile(app, profileUid);
        }
        if (p === '/login' || p === '/register') {
            let otpTimer = null;
            let turnstileCleanup = null;

            const otpBtn = $('#send-register-otp');
            if (otpBtn) {
                otpBtn.addEventListener('click', async () => {
                    if (otpBtn.disabled) return;
                    const emailInput = $('#auth-reg-email');
                    const statusEl = $('#otp-status');
                    const email = emailInput?.value?.trim() || '';
                    if (!email || !/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) {
                        if (statusEl) {
                            statusEl.textContent =
                                'Vui lòng nhập địa chỉ email hợp lệ trước khi gửi OTP.';
                            statusEl.className = 'auth-hint is-error';
                        }
                        emailInput?.focus();
                        return;
                    }
                    otpBtn.disabled = true;
                    otpBtn.textContent = 'Đang gửi…';
                    try {
                        const res = await post('/auth/register-otp', { email });
                        if (e !== viewState.epoch) return;
                        if (statusEl) {
                            statusEl.className = 'auth-hint is-success';
                            statusEl.textContent = res.devCode
                                ? `Mã OTP thử nghiệm (dev): ${res.devCode}`
                                : `Đã gửi mã OTP 6 chữ số tới ${email}. Vui lòng kiểm tra hộp thư (cả mục Spam).`;
                        }
                        toast('Đã gửi mã OTP qua email.');
                        let left = Number(res.cooldownSeconds) || 60;
                        otpBtn.textContent = `Gửi lại (${left}s)`;
                        clearInterval(otpTimer);
                        otpTimer = setInterval(() => {
                            if (e !== viewState.epoch) {
                                clearInterval(otpTimer);
                                return;
                            }
                            left -= 1;
                            if (left <= 0) {
                                clearInterval(otpTimer);
                                otpTimer = null;
                                otpBtn.disabled = false;
                                otpBtn.textContent = 'Gửi lại mã';
                            } else {
                                otpBtn.textContent = `Gửi lại (${left}s)`;
                            }
                        }, 1000);
                    } catch (err) {
                        if (e !== viewState.epoch) return;
                        otpBtn.disabled = false;
                        otpBtn.textContent = 'Gửi mã OTP';
                        if (statusEl) {
                            statusEl.className = 'auth-hint is-error';
                            statusEl.textContent = err.message;
                        }
                        toast(err.message);
                    }
                });
            }

            const regAc = new AbortController();
            viewState.cleanup = () => {
                regAc.abort();
                clearInterval(otpTimer);
                turnstileCleanup?.();
            };

            try {
                const cfg = await get('/account/google/config');
                if (e !== viewState.epoch) return;
                if (p === '/register')
                    turnstileCleanup = await antiBot($('#turnstile-box'), cfg.turnstileSiteKey);
                await googleButton(
                    $('#google-login'),
                    cfg.clientId,
                    async (credential) => {
                        try {
                            const r = await post('/auth/google', {
                                credential,
                                mfaCode: $('#app [name=mfaCode]')?.value || '',
                            });
                            setSession(r.accessToken, r.user);
                            const fallback = r.user?.role === 'ADMIN' ? '/admin' : '/';
                            nav(r.needsProfileSetup ? '/onboarding' : fallback);
                        } catch (err) {
                            toast(err.message);
                        }
                    },
                    (msg) => toast(msg)
                );
            } catch (err) {
                toast(err.message);
            }
        }
        if (p === '/register/complete') {
            const regAc = new AbortController();
            const areaSelect = $('#reg-province-select');
            const wardSearch = $('#reg-ward-search');
            const wardValue = $('#reg-ward-value');
            const wardList = $('#reg-ward-list');
            let regWards = [];

            const renderRegWards = (q = '') => {
                if (!wardList || !wardValue) return;
                const norm = q.trim().toLocaleLowerCase('vi');
                const matches = norm
                    ? regWards.filter((w) => w.name.toLocaleLowerCase('vi').includes(norm))
                    : regWards;
                const limited = matches.slice(0, 60);
                wardList.innerHTML = limited.length
                    ? limited
                          .map(
                              (w) =>
                                  `<button type="button" class="ward-picker-option${w.name === wardValue.value ? ' is-selected' : ''}" data-ward-name="${esc(w.name)}">${esc(w.name)}</button>`
                          )
                          .join('')
                    : '<div class="ward-picker-empty">Không tìm thấy Xã/Phường phù hợp.</div>';
                wardList.hidden = false;
            };

            get('/areas')
                .then((areas) => {
                    if (e !== viewState.epoch || !areaSelect || !Array.isArray(areas)) return;
                    const zones = ['Miền Bắc', 'Miền Trung', 'Miền Nam'];
                    const byZone = new Map(zones.map((z) => [z, []]));
                    for (const a of areas) {
                        if (byZone.has(a.zone)) byZone.get(a.zone).push(a);
                    }
                    let html = '<option value="">-- Chọn Tỉnh / Thành phố --</option>';
                    for (const z of zones) {
                        const list = byZone.get(z);
                        if (list.length) {
                            html += `<optgroup label="${esc(z)}">${list
                                .map((a) => `<option value="${esc(a.id)}">${esc(a.name)}</option>`)
                                .join('')}</optgroup>`;
                        }
                    }
                    areaSelect.innerHTML = html;
                })
                .catch(() => {});

            areaSelect?.addEventListener(
                'change',
                async () => {
                    if (!wardSearch || !wardValue || !wardList) return;
                    wardValue.value = '';
                    wardSearch.value = '';
                    regWards = [];
                    wardList.hidden = true;
                    const areaId = areaSelect.value;
                    if (!areaId) {
                        wardSearch.disabled = true;
                        wardSearch.placeholder = 'Chọn Tỉnh/Thành phố trước…';
                        return;
                    }
                    wardSearch.disabled = true;
                    wardSearch.placeholder = 'Đang tải danh sách Xã/Phường…';
                    try {
                        const rows = await get(`/areas/${areaId}/wards`);
                        if (e !== viewState.epoch) return;
                        regWards = Array.isArray(rows) ? rows : [];
                        wardSearch.disabled = false;
                        wardSearch.placeholder = `Gõ để tìm trong ${regWards.length} Xã/Phường…`;
                    } catch {
                        if (e === viewState.epoch) {
                            wardSearch.placeholder = 'Không tải được danh sách Xã/Phường';
                        }
                    }
                },
                { signal: regAc.signal }
            );
            wardSearch?.addEventListener(
                'focus',
                () => {
                    if (regWards.length) renderRegWards(wardSearch.value);
                },
                { signal: regAc.signal }
            );
            wardSearch?.addEventListener(
                'input',
                () => {
                    if (!wardValue) return;
                    const exact = regWards.find((w) => w.name === wardSearch.value.trim());
                    wardValue.value = exact ? exact.name : '';
                    if (regWards.length) renderRegWards(wardSearch.value);
                },
                { signal: regAc.signal }
            );
            wardList?.addEventListener(
                'mousedown',
                (ev) => {
                    const btn = ev.target.closest('[data-ward-name]');
                    if (!btn || !wardValue || !wardSearch) return;
                    ev.preventDefault();
                    wardValue.value = btn.dataset.wardName;
                    wardSearch.value = btn.dataset.wardName;
                    wardList.hidden = true;
                },
                { signal: regAc.signal }
            );
            document.addEventListener(
                'click',
                (ev) => {
                    if (wardList && !ev.target.closest('.ward-picker')) wardList.hidden = true;
                },
                { signal: regAc.signal }
            );

            viewState.cleanup = () => {
                regAc.abort();
            };
        }
        if (p === '/new' || p.endsWith('/edit')) {
            const cleanupForm = mountPostForm(app);
            const cleanupPicker = await mountPicker(app);
            if (e !== viewState.epoch) {
                cleanupForm?.();
                cleanupPicker?.();
                return;
            }
            const f = app.querySelector('[data-form=post]');
            const cancelBtn = $('#post-cancel-btn');
            let removeUnload = null;

            viewState.cleanup = () => {
                removeUnload?.();
                viewState.beforeLeave = null;
                cleanupForm?.();
                cleanupPicker?.();
            };

            if (p !== '/new') {
                if (cancelBtn && f?.dataset.id) {
                    cancelBtn.onclick = () => nav('/posts/' + f.dataset.id);
                }
            } else if (f) {
                const key = 'findback-draft:' + user.id;
                const initSnapshot = {
                    contactName: f.elements.contactName?.value || '',
                    contactPhone: f.elements.contactPhone?.value || '',
                    contactNote: f.elements.contactNote?.value || '',
                };

                const readDraft = () => {
                    try {
                        const raw = localStorage.getItem(key);
                        if (!raw) return null;
                        const parsed = JSON.parse(raw);
                        return parsed && typeof parsed === 'object' ? parsed : null;
                    } catch {
                        return null;
                    }
                };
                const writeDraft = (data) => {
                    try {
                        localStorage.setItem(key, JSON.stringify(data));
                    } catch {}
                };
                const clearDraft = () => {
                    try {
                        localStorage.removeItem(key);
                    } catch {}
                };

                const collectDraft = () => {
                    const b = fm(f);
                    delete b.images;
                    delete b.keep;
                    b.hasReward = b.type === 'LOST' && Boolean(f.elements.hasReward?.checked);
                    b.hideContact = Boolean(f.elements.hideContact?.checked);
                    return b;
                };

                const isDirty = () => {
                    const hasFiles = Boolean(f.elements.images?.files?.length);
                    if (hasFiles) return true;
                    const fields = [
                        'title',
                        'description',
                        'categoryId',
                        'areaId',
                        'ward',
                        'locationDetail',
                        'lat',
                        'lng',
                    ];
                    if (fields.some((k) => String(f.elements[k]?.value || '').trim() !== '')) {
                        return true;
                    }
                    if (f.elements.type?.value === 'LOST' && f.elements.hasReward?.checked) {
                        return true;
                    }
                    if (f.elements.hideContact?.checked) return true;
                    if ((f.elements.contactName?.value || '') !== initSnapshot.contactName) return true;
                    if ((f.elements.contactPhone?.value || '') !== initSnapshot.contactPhone) return true;
                    if ((f.elements.contactNote?.value || '') !== initSnapshot.contactNote) return true;
                    return false;
                };

                const applyDraft = (b) => {
                    const normalized = { ...b };
                    if (normalized.eventAt && (!normalized.eventDate || !normalized.eventTime)) {
                        const [dPart, tPart] = String(normalized.eventAt).split('T');
                        if (!normalized.eventDate && dPart) normalized.eventDate = dPart.slice(0, 10);
                        if (!normalized.eventTime && tPart) normalized.eventTime = tPart.slice(0, 5);
                    }
                    for (const k of [
                        'type',
                        'categoryId',
                        'title',
                        'description',
                        'areaId',
                        'locationDetail',
                        'eventDate',
                        'eventTime',
                        'lat',
                        'lng',
                        'precision',
                        'contactName',
                        'contactPhone',
                        'contactNote',
                    ]) {
                        if (normalized[k] != null && f.elements[k]) {
                            f.elements[k].value = normalized[k];
                        }
                    }
                    if (f.elements.hasReward) {
                        f.elements.hasReward.checked =
                            normalized.type === 'LOST' && Boolean(normalized.hasReward);
                    }
                    if (f.elements.hideContact) {
                        f.elements.hideContact.checked = Boolean(normalized.hideContact);
                    }
                    f.elements.lat?.dispatchEvent(new Event('change'));
                    app.__syncPostFormUI?.();
                    if (normalized.areaId) {
                        app.__reloadWards?.(normalized.areaId, normalized.ward || '');
                        const areaOpt = f.elements.areaId?.selectedOptions?.[0];
                        if (areaOpt && normalized.areaId) {
                            app.__panMapToArea?.(
                                areaOpt.textContent.trim(),
                                normalized.ward || ''
                            );
                        }
                    }
                };

                const saveDraftBtn = $('#post-save-draft-btn');
                if (saveDraftBtn) {
                    saveDraftBtn.onclick = () => {
                        writeDraft(collectDraft());
                        toast('Đã lưu bản nháp.');
                    };
                }

                viewState.beforeLeave = async () => {
                    if (!isDirty()) return true;
                    const hasOld = Boolean(readDraft());
                    const ans = await choose(
                        'Lưu bài đang viết làm bản nháp?',
                        hasOld
                            ? 'Tài khoản đang có sẵn một bản nháp khác. Lưu bài này sẽ ghi đè bản nháp cũ. (Ảnh đã chọn sẽ không được lưu.)'
                            : 'Bạn đang điền dở bài đăng. Bạn có muốn lưu làm bản nháp để tiếp tục sau không? (Ảnh đã chọn sẽ không được lưu.)',
                        [
                            {
                                value: 'save',
                                label: hasOld ? 'Ghi đè bản nháp & rời đi' : 'Lưu bản nháp & rời đi',
                                cls: 'primary',
                            },
                            { value: 'discard', label: 'Không lưu, rời đi', cls: 'danger' },
                            { value: 'stay', label: 'Ở lại tiếp tục viết', cls: 'secondary' },
                        ]
                    );
                    if (ans === 'save') {
                        writeDraft(collectDraft());
                        toast('Đã lưu bản nháp.');
                        return true;
                    }
                    return ans === 'discard';
                };

                if (cancelBtn) {
                    cancelBtn.onclick = async () => {
                        if (history.length > 1) {
                            const ok = await viewState.beforeLeave?.();
                            if (!ok) return;
                            viewState.beforeLeave = null;
                            history.back();
                        } else {
                            nav('/');
                        }
                    };
                }

                const onBeforeUnload = (ev) => {
                    if (!isDirty()) return;
                    ev.preventDefault();
                    ev.returnValue = '';
                };
                addEventListener('beforeunload', onBeforeUnload);
                removeUnload = () => removeEventListener('beforeunload', onBeforeUnload);

                const existingDraft = readDraft();
                if (existingDraft) {
                    Promise.resolve().then(async () => {
                        if (e !== viewState.epoch) return;
                        const choice = await choose(
                            'Tiếp tục bản nháp trước đó?',
                            'Tài khoản của bạn đang có một bài đăng chưa hoàn tất. Bạn muốn xử lý bản nháp này như thế nào?',
                            [
                                { value: 'apply', label: 'Tiếp tục bài nháp', cls: 'primary' },
                                { value: 'delete', label: 'Xóa bản nháp', cls: 'danger' },
                                {
                                    value: 'keep',
                                    label: 'Giữ nháp, tạo bài mới',
                                    cls: 'secondary',
                                },
                            ]
                        );
                        if (e !== viewState.epoch) return;
                        if (choice === 'apply') {
                            applyDraft(existingDraft);
                            clearDraft();
                            toast('Đã khôi phục bản nháp; kiểm tra lại vị trí và ảnh.');
                        } else if (choice === 'delete') {
                            clearDraft();
                            toast('Đã xóa bản nháp cũ.');
                        }
                    });
                }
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
        if (err?.name === 'AbortError' || e !== viewState.epoch) return;
        app.innerHTML = `<div class="notice error">${esc(err.message)}</div>${btn('Thử lại', 'reload')} ${link('/', 'Trang chủ', 'secondary')}`;
    }
}
