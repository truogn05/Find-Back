import { googleButton, antiBot } from './features/identity.js';
import {
    isV2,
    publicV2,
    mountV2,
    locationFields,
    mountPicker,
    readLocation,
} from './features/index.js';
let v2Cleanup;
import { embed } from './ai.js';
const $ = (s) => document.querySelector(s),
    app = $('#app');
let user = null,
    token = null,
    refreshing = null,
    epoch = 0,
    urls = [],
    timer,
    toastTimer,
    dialogResolve;
const names = {
    LOST: 'Mất đồ',
    FOUND: 'Nhặt được',
    PENDING: 'Chờ duyệt',
    OPEN: 'Đang mở',
    REJECTED: 'Từ chối',
    RESERVED: 'Đang bàn giao',
    RESOLVED: 'Đã tìm lại',
    CLOSED: 'Đã đóng',
    HIDDEN: 'Đã ẩn',
    SUBMITTED: 'Chờ phản hồi',
    ACCEPTED: 'Đã chấp nhận',
    CANCELLED: 'Đã hủy',
    DISPUTED: 'Tranh chấp',
    COMPLETED: 'Hoàn tất',
    ACTIVE: 'Hoạt động',
    LOCKED: 'Bị khóa',
    DISMISSED: 'Bác báo cáo',
    ACTIONED: 'Đã xử lý',
};
const esc = (x) =>
    String(x ?? '').replace(
        /[&<>"']/g,
        (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]
    );
const date = (x) =>
    x
        ? new Date(x).toLocaleString('vi-VN', {
              timeZone: 'Asia/Ho_Chi_Minh',
              dateStyle: 'short',
              timeStyle: 'short',
          })
        : '—';
const badge = (x) => `<span class="badge ${esc(x?.toLowerCase())}">${esc(names[x] || x)}</span>`;
const link = (p, t, c = '') => `<a href="${esc(p)}" class="${c}" data-nav>${esc(t)}</a>`;
const btn = (t, a, c = 'secondary', d = {}) =>
    `<button type="button" class="${c}" data-act="${a}" ${Object.entries(d)
        .map(([k, v]) => `data-${k}="${esc(v)}"`)
        .join(' ')}>${esc(t)}</button>`;
const empty = (t) => `<div class="empty">${esc(t)}</div>`;
const opts = (items, v = '', placeholder = '') =>
    (placeholder ? `<option value="">${esc(placeholder)}</option>` : '') +
    items
        .map(
            (x) =>
                `<option value="${esc(x.id)}" ${x.id === v ? 'selected' : ''}>${esc(x.name)}</option>`
        )
        .join('');
const enums = (values, v = '', p = '') =>
    opts(
        values.map((id) => ({ id, name: names[id] || id })),
        v,
        p
    );
const fm = (f) => Object.fromEntries(new FormData(f));
const head = (t, s = '') =>
    `<div style="margin-bottom:20px"><h1>${esc(t)}</h1><p>${esc(s)}</p></div>`;
const pager = (m) =>
    m?.nextCursor
        ? `<div class="pagination">${btn('Trang tiếp theo', 'next', 'secondary', { cursor: m.nextCursor })}</div>`
        : '';
function toast(t) {
    const x = $('#toast');
    x.textContent = t;
    x.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => x.classList.remove('show'), 4500);
}
async function refresh() {
    if (!refreshing)
        refreshing = (async () => {
            const r = await fetch('/api/v1/auth/refresh', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: '{}',
            });
            if (!r.ok) {
                token = null;
                user = null;
                return false;
            }
            const { data } = await r.json();
            token = data.accessToken;
            user = data.user;
            return true;
        })()
            .catch(() => false)
            .finally(() => (refreshing = null));
    return refreshing;
}
async function api(path, method = 'GET', body, raw = false, retry = true) {
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    if (body !== undefined && !(body instanceof FormData))
        headers['Content-Type'] = 'application/json';
    const r = await fetch('/api/v1' + path, {
        method,
        headers,
        body: body === undefined || body instanceof FormData ? body : JSON.stringify(body),
    });
    if (r.status === 401 && retry && token && !path.startsWith('/auth/') && (await refresh()))
        return api(path, method, body, raw, false);
    if (!r.ok) {
        let j;
        try {
            j = await r.json();
        } catch {}
        throw Error(j?.error?.message || 'Không thể kết nối hệ thống.');
    }
    return raw ? r.blob() : r.status === 204 ? null : r.json();
}
const get = async (p) => (await api(p)).data,
    post = async (p, b = {}) => (await api(p, 'POST', b))?.data;
function nav(p, replace = false) {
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
function header() {
    const n = (p, t) => link(p, t, location.pathname === p ? 'active' : '');
    $('#header').innerHTML =
        `<div class="shell nav"><a href="/" data-nav class="brand"><span class="logo">⌕</span>FindBack</a><nav class="navlinks">${n('/posts', 'Khám phá')}${n('/image-search', 'Tìm bằng ảnh')}${n('/map', 'Bản đồ')}${user ? n('/messenger', 'Tin nhắn') : ''}${user ? n('/me/posts', 'Tin của tôi') + n('/me/claims', 'Yêu cầu') : ''}</nav><div class="navend">${user ? link('/notifications', 'Thông báo', 'secondary') + link('/new', '+ Đăng tin', 'btn primary') : link('/login', 'Đăng nhập', 'secondary') + link('/register', 'Đăng ký', 'btn primary')}</div></div>${user ? `<div class="subnav"><div class="shell"><span>${esc(user.displayName)}</span>${n('/profile', 'Hồ sơ')}${n('/account', 'Bảo mật')}${n('/watches', 'Theo dõi')}${n('/centers', 'Điểm tiếp nhận')}${user.role === 'ADMIN' ? n('/admin', 'Quản trị') + n('/admin/insights', 'Phân tích') : ''}<span style="margin-left:auto"></span>${btn('Đăng xuất', 'logout', 'linkbtn')}</div></div>` : ''}`;
}
function img(p, i) {
    return `<img ${!['OPEN', 'RESERVED'].includes(p.status) ? `data-private="${esc(i.url)}"` : `src="${esc(i.url)}"`} alt="${esc(p.title)}" loading="lazy">`;
}
async function hydrate() {
    const e = epoch;
    for (const el of document.querySelectorAll('[data-private]')) {
        try {
            const b = await api(el.dataset.private.slice(7), 'GET', undefined, true);
            if (e === epoch) {
                const u = URL.createObjectURL(b);
                urls.push(u);
                el.src = u;
            }
        } catch {
            el.alt = 'Không tải được ảnh';
        }
    }
}
function card(p, s) {
    return `<a class="post-card" data-nav href="/posts/${p.id}"><div class="thumb">${p.images.length ? img(p, p.images[0]) : 'Không có ảnh'}</div><div class="card-body"><div class="row">${badge(p.type)}${badge(p.status)}</div><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><div class="info">${esc(p.areaName)} · ${date(p.eventAt)}</div>${s != null ? `<small>Điểm xếp hạng: ${(100 * s).toFixed(1)}/100</small><div class="bar"><span style="width:${100 * s}%"></span></div>` : ''}</div></a>`;
}
const cards = (rows) =>
    rows.length
        ? `<div class="grid">${rows.map((x) => card(x.post || x, x.score)).join('')}</div>`
        : empty('Chưa có tin phù hợp.');
const catalogs = () => Promise.all([get('/categories'), get('/areas')]);
async function home() {
    return `<section class="hero"><div><p class="eyebrow">Cộng đồng tìm đồ thất lạc</p><h1>Đồ thất lạc.<br>Hy vọng tìm lại.</h1><p>Đăng tin mất đồ, kết nối với người nhặt được và tìm kiếm bằng hình ảnh. FindBack giúp việc hoàn trả đồ vật đơn giản và an toàn hơn.</p><div class="actions">${link('/posts', 'Tìm đồ ngay', 'btn primary')}${link('/new', 'Đăng tin thất lạc', 'secondary')}</div></div><div class="hero-visual">${[
        ['＋', '1. Đăng tin', 'Ảnh, khu vực và thời gian'],
        ['⌕', '2. Tìm đối ứng', 'Gợi ý bằng trí tuệ nhân tạo'],
        ['✓', '3. Nhận lại đồ', 'Xác minh và bàn giao hai phía'],
    ]
        .map(
            ([a, b, c]) =>
                `<div class="hero-line"><div class="hero-icon">${a}</div><div><strong>${b}</strong><small>${c}</small></div></div>`
        )
        .join(
            ''
        )}</div></section><div class="section-head"><h2>Tin mới nhất</h2>${link('/posts', 'Xem tất cả →')}</div>${cards(await get('/posts?limit=6'))}<div class="notice">Không công khai giấy tờ hoặc dấu hiệu bí mật. Hãy hẹn bàn giao ở nơi công cộng. AI chỉ hỗ trợ tìm kiếm, không chứng minh quyền sở hữu.</div>`;
}
async function listPosts(mode = 'public') {
    const q = new URLSearchParams(location.search),
        [cats, areas] = await catalogs(),
        path = mode === 'own' ? '/me/posts' : mode === 'admin' ? '/admin/posts' : '/posts',
        r = await api(path + '?' + q);
    return (
        head(
            mode === 'own'
                ? 'Tin của tôi'
                : mode === 'admin'
                  ? 'Kiểm duyệt tin đăng'
                  : 'Khám phá đồ thất lạc',
            `${r.meta.total} tin phù hợp`
        ) +
        (mode === 'admin' ? adminNav() : '') +
        `<form class="panel filters" data-form="filter"><label>Từ khóa<input name="q" value="${esc(q.get('q'))}" placeholder="Tai nghe, sách, ví…"></label><label>Loại tin<select name="type">${enums(['LOST', 'FOUND'], q.get('type'), 'Tất cả')}</select></label><label>Danh mục<select name="categoryId">${opts(cats, q.get('categoryId'), 'Tất cả')}</select></label><label>Khu vực<select name="areaId">${opts(areas, q.get('areaId'), 'Tất cả')}</select></label><label>Trạng thái<select name="status">${enums(mode === 'public' ? ['OPEN', 'RESERVED'] : ['PENDING', 'OPEN', 'REJECTED', 'RESERVED', 'RESOLVED', 'CLOSED', 'HIDDEN'], q.get('status'), 'Tất cả')}</select></label><label>Từ ngày<input type="date" name="from" value="${esc(q.get('from'))}"></label><label>Đến ngày<input type="date" name="to" value="${esc(q.get('to'))}"></label><div class="actions"><button class="primary">Lọc tin</button>${link(path, 'Xóa lọc', 'secondary')}</div></form>` +
        cards(r.data) +
        pager(r.meta)
    );
}
function auth(reg) {
    return `<div class="auth">${head(reg ? 'Tạo tài khoản' : 'Chào mừng trở lại', reg ? 'Tham gia cộng đồng FindBack.' : 'Đăng nhập để quản lý tin và yêu cầu nhận đồ.')}<div class="panel"><form data-form="${reg ? 'register' : 'login'}">${reg ? '<label>Tên hiển thị<input name="displayName" required minlength="2" maxlength="80"></label>' : ''}<label>Email<input name="email" type="email" required autocomplete="email"></label><label>Mật khẩu<input name="password" type="password" required minlength="${reg ? 8 : 1}" maxlength="128" autocomplete="${reg ? 'new-password' : 'current-password'}"></label>${reg ? '<div id="turnstile-box"></div>' : '<label>Mã xác thực hai bước (nếu đã bật)<input name="mfaCode" autocomplete="one-time-code" maxlength="20"></label>'}<button class="primary">${reg ? 'Đăng ký' : 'Đăng nhập'}</button>${reg ? '' : link('/forgot-password', 'Quên mật khẩu?')}<p>${reg ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'} ${link(reg ? '/login' : '/register', reg ? 'Đăng nhập' : 'Đăng ký')}</p></form><div id="google-login"></div></div></div>`;
}
async function detail(pid) {
    const p = await get('/posts/' + pid),
        own = user?.id === p.authorId,
        adm = user?.role === 'ADMIN';
    let a = '',
        cf = '';
    if (own && ['OPEN', 'PENDING', 'REJECTED'].includes(p.status))
        a +=
            link(`/posts/${pid}/edit`, 'Sửa tin', 'secondary') +
            btn('Đóng tin', 'post-close', 'danger', { id: pid, version: p.version });
    if (own && p.status === 'OPEN')
        a += link(`/me/posts/${pid}/matches`, 'Gợi ý đối ứng', 'btn primary');
    if (adm) {
        if (p.status === 'PENDING')
            a +=
                btn('Duyệt tin', 'moderate', 'primary', {
                    id: pid,
                    version: p.version,
                    action: 'APPROVE',
                }) +
                btn('Từ chối', 'moderate', 'danger', {
                    id: pid,
                    version: p.version,
                    action: 'REJECT',
                });
        if (!['RESERVED', 'HIDDEN'].includes(p.status))
            a += btn('Ẩn tin', 'moderate', 'danger', {
                id: pid,
                version: p.version,
                action: 'HIDE',
            });
    }
    if (user && !own && ['OPEN', 'RESERVED'].includes(p.status))
        a += btn('Nhắn tin', 'v2-conversation', 'primary', { id: pid });
    if (user && !own) a += btn('Báo cáo tin', 'report-post', 'secondary', { id: pid });
    if (!own && p.type === 'FOUND' && p.status === 'OPEN') {
        if (user) {
            const lost = (await get('/me/posts?type=LOST&status=OPEN&limit=50')).map((x) => ({
                id: x.id,
                name: x.title,
            }));
            cf = `<div class="panel"><h2>Yêu cầu nhận lại đồ</h2><p>Dấu hiệu nhận biết chỉ được chia sẻ với người nhặt.</p><form data-form="claim" data-id="${pid}"><label>Tin mất đồ liên kết<select name="lostPostId">${opts(lost, '', 'Không liên kết')}</select></label><label>Dấu hiệu nhận biết<textarea name="evidence" required minlength="10" maxlength="2000"></textarea></label><div class="actions"><button class="primary">Gửi yêu cầu</button></div></form></div>`;
        } else
            cf = `<div class="notice">${link('/login', 'Đăng nhập')} để gửi yêu cầu nhận đồ.</div>`;
    }
    return (
        link('/posts', '← Danh sách tin', 'back') +
        `<div class="detail"><div class="panel gallery">${p.images.length ? p.images.map((i) => `<div>${img(p, i)}${own && !i.hasEmbedding && ['OPEN', 'PENDING', 'REJECTED'].includes(p.status) ? btn('Bổ sung đặc trưng AI', 'reembed', 'secondary', { pid, iid: i.id }) : ''}</div>`).join('') : empty('Chưa có hình ảnh.')}</div><div><div class="panel"><div class="row">${badge(p.type)}${badge(p.status)}</div><h1 style="margin-top:14px">${esc(p.title)}</h1><div class="info">${esc(p.categoryName)} · ${esc(p.areaName)} · ${date(p.eventAt)}</div><p class="description">${esc(p.description)}</p><p>Người đăng: <strong>${esc(p.authorName)}</strong></p>${p.location ? `<p>Vị trí gần đúng: ${Number(p.location.lat).toFixed(4)}, ${Number(p.location.lng).toFixed(4)} · ${link('/map?postId=' + pid, 'Xem bản đồ')}</p>` : ''}${p.moderationReason ? `<div class="notice warn">${esc(p.moderationReason)}</div>` : ''}${p.closeReason ? `<div class="notice">${esc(p.closeReason)}</div>` : ''}<div class="actions">${a}</div></div>${cf}</div></div>`
    );
}
async function postForm(pid) {
    const [cats, areas] = await catalogs(),
        p = pid ? await get('/posts/' + pid) : null;
    const dt = new Date((p ? Date.parse(p.eventAt) : Date.now()) + 7 * 3600000)
        .toISOString()
        .slice(0, 16);
    return (
        head(
            p ? 'Chỉnh sửa tin' : 'Đăng tin mới',
            'Không đưa thông tin giấy tờ hoặc dấu hiệu bí mật vào mô tả công khai.'
        ) +
        `<form class="panel formgrid" data-form="post" data-id="${p?.id || ''}" data-version="${p?.version || ''}"><label>Loại tin<select name="type" ${p ? 'disabled' : ''}>${enums(['LOST', 'FOUND'], p?.type || 'LOST')}</select></label><label>Danh mục<select name="categoryId" required>${opts(cats, p?.categoryId, 'Chọn danh mục')}</select></label><label class="full">Tiêu đề<input name="title" minlength="5" maxlength="120" required value="${esc(p?.title)}"></label><label class="full">Mô tả<textarea name="description" minlength="10" maxlength="2000" required>${esc(p?.description)}</textarea></label><label>Khu vực<select name="areaId" required>${opts(areas, p?.areaId, 'Chọn khu vực')}</select></label><label>Thời điểm (giờ Việt Nam)<input name="eventAt" type="datetime-local" required value="${dt}"></label>${locationFields(p)}${p?.images.length ? `<div class="full"><h3>Ảnh hiện tại</h3><div class="preview">${p.images.map((i) => `<label>${img(p, i)}<span><input name="keep" type="checkbox" value="${i.id}" checked> Giữ ảnh</span></label>`).join('')}</div></div>` : ''}<label class="full">Hình ảnh (tối đa 3, 5 MB mỗi ảnh)<input name="images" type="file" accept="image/jpeg,image/png,image/webp" multiple></label><div class="preview full" id="previews"></div><label class="full" style="display:block"><input type="checkbox" name="useAI" checked> Trích xuất đặc trưng bằng AI</label><p class="full" id="ai-progress">Mô hình được tải khi cần. Nếu AI lỗi, vẫn có thể đăng tin.</p><div class="notice full">Tin nhặt được cần ít nhất một ảnh. Tin đăng phải được duyệt.</div><div class="actions full"><button class="primary">Gửi tin để kiểm duyệt</button>${p ? '' : '<button type="button" class="secondary" id="save-draft">Lưu bản nháp trên thiết bị</button><button type="button" class="secondary" id="load-draft">Khôi phục bản nháp</button>'}${link('/me/posts', 'Quay lại', 'secondary')}</div></form>`
    );
}
async function matches(pid) {
    const p = await get('/posts/' + pid),
        m = await get('/posts/' + pid + '/matches');
    return (
        link('/posts/' + pid, '← Chi tiết tin', 'back') +
        head('Gợi ý đối ứng', p.title) +
        `<div class="notice">Điểm xếp hạng không phải xác suất. Nhóm có ảnh và nhóm theo thông tin được xếp riêng.</div><div class="section-head"><h2>Gợi ý bằng ảnh</h2></div>${cards(m.ai)}<div class="section-head"><h2>Gợi ý theo thông tin</h2></div>${cards(m.metadata)}`
    );
}
async function search() {
    const [cats, areas] = await catalogs();
    return (
        head(
            'Tìm kiếm bằng hình ảnh',
            'Ảnh truy vấn được xử lý trên thiết bị, không lưu trên máy chủ.'
        ) +
        `<form class="panel formgrid" data-form="image-search"><label>Loại tin<select name="type">${enums(['FOUND', 'LOST'], 'FOUND')}</select></label><label>Danh mục<select name="categoryId">${opts(cats, '', 'Tất cả')}</select></label><label>Khu vực<select name="areaId">${opts(areas, '', 'Tất cả')}</select></label><label>Ảnh truy vấn<input name="images" type="file" accept="image/jpeg,image/png,image/webp" required></label><label>Từ ngày<input type="date" name="from"></label><label>Đến ngày<input type="date" name="to"></label><div class="preview full" id="previews"></div><p class="full" id="ai-progress"></p><div class="actions full"><button class="primary">Tìm ảnh tương đồng</button>${link('/posts', 'Tìm thủ công', 'secondary')}</div></form><div id="results"></div>`
    );
}
async function claims() {
    const r = await api('/me/claims?' + location.search.slice(1));
    return (
        head('Yêu cầu nhận đồ', 'Theo dõi yêu cầu đã gửi và yêu cầu từ người khác.') +
        `<div class="actions" style="margin-bottom:15px">${link('/me/claims', 'Tất cả', 'secondary')}${link('/me/claims?role=finder', 'Yêu cầu đến', 'secondary')}${link('/me/claims?role=claimant', 'Đã gửi', 'secondary')}</div><div class="list">${r.data.length ? r.data.map((c) => `<a class="listrow" data-nav href="/claims/${c.id}"><div><h3>${esc(c.foundTitle)}</h3><p>${c.finderId === user.id ? 'Từ ' + esc(c.claimantName) : 'Gửi cho ' + esc(c.finderName)} · ${date(c.createdAt)}</p></div>${badge(c.status)}</a>`).join('') : empty('Chưa có yêu cầu.')}</div>${pager(r.meta)}`
    );
}
async function chat(cid) {
    const r = await api('/claims/' + cid + '/messages?limit=50');
    return r.data.length
        ? r.data
              .slice()
              .reverse()
              .map(
                  (m) =>
                      `<div class="bubble ${m.sender_id === user.id ? 'mine' : ''}"><small>${esc(m.sender_name)} · ${date(m.created_at)}</small>${esc(m.body)}<small>${btn('Báo cáo', 'report-message', 'linkbtn', { id: m.id })}</small></div>`
              )
              .join('')
        : empty('Chưa có tin nhắn.');
}
async function claimDetail(cid) {
    const c = await get('/claims/' + cid),
        finder = c.finderId === user.id,
        side = finder ? 'finder' : 'claimant',
        act = (t, a, cl = 'secondary', d = {}) =>
            btn(t, 'claim-action', cl, { id: cid, action: a, ...d });
    let actions = '';
    if (c.status === 'SUBMITTED')
        actions = finder
            ? act('Chấp nhận', 'accept', 'primary') + act('Từ chối', 'reject', 'danger')
            : act('Rút yêu cầu', 'withdraw', 'danger');
    if (c.status === 'ACCEPTED') {
        if (!c[side + 'ConfirmedAt'] && !c.finderCancelAt && !c.claimantCancelAt)
            actions += act(
                'Xác nhận đã ' + (finder ? 'giao' : 'nhận') + ' đồ',
                'confirm',
                'primary'
            );
        if (!c.finderConfirmedAt && !c.claimantConfirmedAt)
            actions += act(
                c[side + 'CancelAt'] ? 'Rút ý định hủy' : 'Đề nghị hủy',
                'cancel-intent',
                'secondary',
                { agree: !c[side + 'CancelAt'] }
            );
        actions += act('Mở tranh chấp', 'dispute', 'danger');
    }
    return (
        link('/me/claims', '← Yêu cầu nhận đồ', 'back') +
        head(c.foundTitle) +
        `<div class="detail"><div class="panel"><div class="row"><h2>Thông tin yêu cầu</h2>${badge(c.status)}</div><p>Người yêu cầu: ${esc(c.claimantName)}</p><p>Người nhặt: ${esc(c.finderName)}</p><p>${link('/posts/' + c.foundPostId, 'Tin nhặt được')}${c.lostPostId ? ' · ' + link('/posts/' + c.lostPostId, 'Tin mất đồ') : ''}</p><h3>Dấu hiệu nhận biết riêng tư</h3><p class="description">${esc(c.evidence)}</p>${c.decisionReason ? `<div class="notice">${esc(c.decisionReason)}</div>` : ''}<h3>Bàn giao</h3>${link('/handover/' + cid, 'Lịch hẹn, QR và đánh giá', 'secondary')}<p>Người nhặt: ${c.finderConfirmedAt ? 'Đã giao · ' + date(c.finderConfirmedAt) : 'Chưa xác nhận'}</p><p>Người nhận: ${c.claimantConfirmedAt ? 'Đã nhận · ' + date(c.claimantConfirmedAt) : 'Chưa xác nhận'}</p>${c.finderCancelAt || c.claimantCancelAt ? '<div class="notice warn">Đang có ý định hủy. Chưa thể xác nhận bàn giao.</div>' : ''}<div class="actions">${actions}</div></div><div class="panel"><h2>Trao đổi riêng</h2><p>Hãy thống nhất nơi bàn giao công cộng.</p><div class="chat" id="chat" data-id="${cid}">${await chat(cid)}</div>${['SUBMITTED', 'ACCEPTED', 'DISPUTED'].includes(c.status) ? `<form data-form="message" data-id="${cid}"><label>Tin nhắn<textarea name="body" required maxlength="2000" style="min-height:65px"></textarea></label><div class="actions"><button class="primary">Gửi</button></div></form>` : '<div class="notice">Cuộc trò chuyện đã kết thúc.</div>'}</div></div>`
    );
}
async function notifications() {
    const r = await api('/notifications?' + location.search.slice(1));
    const labels = {
        NEW_LOGIN: 'Có phiên đăng nhập mới',
        MATCH: 'Có gợi ý mới',
        MODERATED: 'Tin đã được kiểm duyệt',
        MESSAGE: 'Tin nhắn mới',
        CLAIM_SUBMITTED: 'Có yêu cầu nhận đồ',
        CLAIM_ACCEPTED: 'Yêu cầu được chấp nhận',
        CLAIM_CANCELLED: 'Yêu cầu bị hủy',
        CLAIM_REJECTED: 'Yêu cầu bị từ chối',
        CLAIM_DISPUTED: 'Có tranh chấp',
        CLAIM_COMPLETED: 'Bàn giao hoàn tất',
        CONFIRMED: 'Đối tác đã xác nhận bàn giao',
        CANCEL_INTENT: 'Ý định hủy thay đổi',
        CHAT_REQUEST: 'Yêu cầu trò chuyện mới',
        CHAT_MESSAGE: 'Tin nhắn mới',
        WATCH_MATCH: 'Có tin phù hợp theo dõi',
        APPOINTMENT: 'Lịch bàn giao thay đổi',
        APPOINTMENT_REMINDER: 'Sắp đến lịch bàn giao',
        QR_VERIFIED: 'Mã bàn giao đã được kiểm tra',
        POST_EXPIRING: 'Tin đã quá 25 ngày',
    };
    return (
        head('Thông báo') +
        `<div class="actions" style="margin-bottom:15px">${btn('Đọc tất cả', 'read-all')}</div><div class="list">${r.data.length ? r.data.map((n) => `<div class="listrow"><div><h3>${esc(labels[n.type] || n.type)} ${!n.read_at ? '<span class="badge found">Mới</span>' : ''}</h3><p>${date(n.created_at)}</p>${n.payload.conversationId ? link('/messenger/' + n.payload.conversationId, 'Xem tin nhắn') : n.payload.claimId ? link('/claims/' + n.payload.claimId, 'Xem yêu cầu') : n.payload.postId ? link('/posts/' + n.payload.postId, 'Xem tin') : ''}</div>${!n.read_at ? btn('Đã đọc', 'read', 'secondary', { id: n.id }) : ''}</div>`).join('') : empty('Chưa có thông báo.')}</div>${pager(r.meta)}`
    );
}
function profile() {
    return (
        head('Hồ sơ cá nhân') +
        `<div class="panel" style="max-width:600px"><form data-form="profile"><label>Email<input value="${esc(user.email)}" disabled></label><label>Tên hiển thị<input name="displayName" required minlength="2" maxlength="80" value="${esc(user.displayName)}"></label><div class="actions"><button class="primary">Lưu</button></div></form></div>`
    );
}
function adminNav() {
    return `<div class="panel actions" style="margin-top:0">${[
        ['/admin', 'Tổng quan'],
        ['/admin/posts?status=PENDING', 'Kiểm duyệt'],
        ['/admin/reports', 'Báo cáo'],
        ['/admin/disputes', 'Tranh chấp'],
        ['/admin/users', 'Tài khoản'],
        ['/admin/audit', 'Nhật ký'],
    ]
        .map(([p, t]) => link(p, t, 'secondary'))
        .join('')}</div>`;
}
async function adminHome() {
    const s = await get('/admin/stats'),
        sum = (x) => x.reduce((a, b) => a + Number(b.count), 0),
        count = (x, k) => Number(x.find((y) => y.status === k)?.count || 0);
    return (
        head('Quản trị hệ thống', 'Kiểm duyệt, quản lý tài khoản và theo dõi bàn giao.') +
        adminNav() +
        `<div class="metrics">${[
            ['Tài khoản', s.users],
            ['Tin đăng', sum(s.posts)],
            ['Chờ duyệt', count(s.posts, 'PENDING')],
            ['Hoàn tất', count(s.claims, 'COMPLETED')],
        ]
            .map(([t, v]) => `<div class="metric"><small>${t}</small><b>${v}</b></div>`)
            .join('')}</div><div class="detail" style="margin-top:18px">${[
            ['Trạng thái tin', s.posts],
            ['Trạng thái yêu cầu', s.claims],
        ]
            .map(
                ([t, x]) =>
                    `<div class="panel"><h2>${t}</h2>${x.map((y) => `<div class="row">${badge(y.status)}<b>${y.count}</b></div>`).join('') || '<p>Chưa có dữ liệu.</p>'}</div>`
            )
            .join(
                ''
            )}</div><div class="panel"><h2>Tin theo ngày</h2>${s.daily.map((x) => `<div class="row"><span>${esc(x.day)}</span><b>${x.count}</b></div><div class="bar" style="margin-bottom:12px"><span style="width:${(100 * Number(x.count)) / Math.max(1, ...s.daily.map((y) => Number(y.count)))}%"></span></div>`).join('')}</div>`
    );
}
async function adminList(k) {
    const r = await api('/admin/' + k + '?' + location.search.slice(1));
    const title = {
        users: 'Tài khoản',
        reports: 'Báo cáo vi phạm',
        disputes: 'Tranh chấp',
        audit: 'Nhật ký quản trị',
    }[k];
    return (
        head(title) +
        adminNav() +
        `<div class="list">${r.data.map((x) => (k === 'users' ? `<div class="listrow"><div><h3>${esc(x.display_name)}</h3><p>${esc(x.email)}</p>${badge(x.status)}</div>${x.role !== 'ADMIN' ? btn(x.status === 'ACTIVE' ? 'Khóa tài khoản' : 'Mở khóa', 'user-status', 'secondary', { id: x.id, status: x.status === 'ACTIVE' ? 'LOCKED' : 'ACTIVE' }) : 'Quản trị viên'}</div>` : k === 'audit' ? `<div class="listrow"><div><h3>${esc(x.action)}</h3><p>${esc(x.target_type)} · ${esc(x.target_id)}</p><p>${esc(x.reason)}</p></div><small>${date(x.created_at)}</small></div>` : `<a class="listrow" data-nav href="/admin/${k}/${x.id}"><div><h3>${esc(x.reason)}</h3><p>${date(x.created_at)}</p></div>${badge(x.status)}</a>`)).join('') || empty('Chưa có dữ liệu.')}</div>${pager(r.meta)}`
    );
}
async function caseDetail(k, rid) {
    const x = await get(`/admin/${k}/${rid}`);
    return (
        head(k === 'reports' ? 'Chi tiết báo cáo' : 'Chi tiết tranh chấp') +
        adminNav() +
        `<div class="panel">${badge(x.status)}<h2>Lý do</h2><p class="description">${esc(x.reason)}</p>${k === 'disputes' ? `<h3>${esc(x.claim.foundTitle)}</h3><p class="description">${esc(x.claim.evidence)}</p><h3>Trao đổi liên quan</h3>${x.messages.map((m) => `<div class="listrow">${esc(m.body)} <small>${date(m.created_at)}</small></div>`).join('')}` : x.target?.title ? link('/posts/' + x.target.id, x.target.title) : `<p class="description">${esc(x.target?.body)}</p>`}${x.resolution ? `<p>Kết quả: ${esc(x.resolution)}</p>` : ''}${
            x.status === 'OPEN'
                ? `<div class="actions">${(k === 'disputes'
                      ? [
                            ['RESUME', 'Tiếp tục bàn giao'],
                            ['CANCEL', 'Hủy giao dịch'],
                        ]
                      : [
                            ['DISMISS', 'Bác báo cáo'],
                            ['ACTION', 'Đánh dấu đã xử lý'],
                        ]
                  )
                      .map(([a, t]) =>
                          btn(t, 'resolve-case', 'secondary', { kind: k, id: rid, action: a })
                      )
                      .join('')}</div>`
                : ''
        }</div>`
    );
}
async function render() {
    const e = ++epoch;
    v2Cleanup?.();
    v2Cleanup = null;
    clearInterval(timer);
    urls.forEach(URL.revokeObjectURL);
    urls = [];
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
            if (e !== epoch) {
                cleanup?.();
                return;
            }
            v2Cleanup = typeof cleanup === 'function' ? cleanup : null;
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
        if (e !== epoch) return;
        app.innerHTML = out || empty('Không tìm thấy trang.');
        await hydrate();
        if (p === '/login' || p === '/register') {
            try {
                const cfg = await get('/account/google/config');
                if (e !== epoch) return;
                if (p === '/register')
                    v2Cleanup = await antiBot($('#turnstile-box'), cfg.turnstileSiteKey);
                await googleButton($('#google-login'), cfg.clientId, async (credential) => {
                    try {
                        const r = await post('/auth/google', {
                            credential,
                            mfaCode: $('#app [name=mfaCode]')?.value || '',
                        });
                        token = r.accessToken;
                        user = r.user;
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
            if (e !== epoch) {
                cleanup?.();
                return;
            }
            v2Cleanup = cleanup;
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
            timer = setInterval(async () => {
                if (document.hidden || e !== epoch || !$('#chat')) return;
                try {
                    const x = $('#chat'),
                        h = await chat(x.dataset.id);
                    if (e === epoch && h !== x.innerHTML) {
                        x.innerHTML = h;
                        x.scrollTop = x.scrollHeight;
                    }
                } catch {}
            }, 6000);
        } else if (p === '/notifications')
            timer = setInterval(async () => {
                if (document.hidden || e !== epoch) return;
                try {
                    const h = await notifications();
                    if (e === epoch) app.innerHTML = h;
                } catch {}
            }, 10000);
    } catch (err) {
        if (e === epoch)
            app.innerHTML = `<div class="notice error">${esc(err.message)}</div>${btn('Thử lại', 'reload')} ${link('/', 'Trang chủ', 'secondary')}`;
    }
}
function ask(title, note = '', need = true) {
    return new Promise((resolve) => {
        dialogResolve = resolve;
        $('#dialog-title').textContent = title;
        $('#dialog-note').textContent = note;
        const f = $('#dialog-field');
        f.style.display = need ? 'flex' : 'none';
        f.querySelector('textarea').required = need;
        f.querySelector('textarea').value = '';
        $('#dialog').showModal();
    });
}
$('#dialog-cancel').onclick = () => $('#dialog').close();
$('#dialog').addEventListener('close', () => {
    dialogResolve?.(null);
    dialogResolve = null;
});
$('#dialog-form').onsubmit = (e) => {
    e.preventDefault();
    const resolve = dialogResolve;
    dialogResolve = null;
    $('#dialog').close();
    resolve?.(fm(e.target));
};
app.addEventListener('change', (e) => {
    if (e.target.name === 'images' && $('#previews')) {
        $('#previews').innerHTML = '';
        for (const f of [...e.target.files].slice(0, 3)) {
            const el = document.createElement('img'),
                u = URL.createObjectURL(f);
            urls.push(u);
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
    if (submit) submit.disabled = true;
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
            await post('/auth/register', b);
            toast('Đăng ký thành công.');
            nav('/login');
        }
        if (a === 'login') {
            const r = await post('/auth/login', b);
            token = r.accessToken;
            user = r.user;
            const next = new URLSearchParams(location.search).get('next');
            nav(next && /^\/(?![\/\\])/.test(next) ? next : '/');
        }
        if (a === 'profile') {
            user = (await api('/me', 'PATCH', b)).data;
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
        toast(err.message);
        if ($('#ai-progress') && f.dataset.form === 'image-search')
            $('#ai-progress').textContent = err.message;
    } finally {
        if (submit) submit.disabled = false;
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
        token = null;
        user = null;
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
await refresh();
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
