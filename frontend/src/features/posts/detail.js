import { get, user } from '../../services/api.js';
import { link, btn, opts, badge, esc, date, empty } from '../../components/ui.js';
import { icon } from '../../components/icons.js';
import { img } from '../../components/post-card.js';

export async function detail(pid) {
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
        `<div class="detail"><div class="panel gallery">${p.images.length ? p.images.map((i) => `<div>${img(p, i)}${own && !i.hasEmbedding && ['OPEN', 'PENDING', 'REJECTED'].includes(p.status) ? btn('Bổ sung đặc trưng AI', 'reembed', 'secondary', { pid, iid: i.id }) : ''}</div>`).join('') : empty('Chưa có hình ảnh.')}</div><div><div class="panel"><div class="row">${badge(p.type)}${badge(p.status)}${p.hasReward ? `<span class="listing-reward-tag">${icon('gift', 'ico-2xs')}<span>Có hậu tạ</span></span>` : ''}</div><h1 style="margin-top:14px">${esc(p.title)}</h1><div class="info">${esc(p.categoryName)} · ${esc([p.ward, p.areaName].filter(Boolean).join(', '))} · ${date(p.eventAt)}</div>${p.locationDetail ? `<p class="info" style="margin-top:6px">Địa chỉ chi tiết: <strong>${esc(p.locationDetail)}</strong></p>` : ''}<p class="description">${esc(p.description)}</p><p>Người đăng: <strong>${esc(p.authorName)}</strong></p>${p.location ? `<p>Vị trí gần đúng: ${Number(p.location.lat).toFixed(4)}, ${Number(p.location.lng).toFixed(4)} · ${link('/map?postId=' + pid, 'Xem bản đồ')}</p>` : ''}${p.moderationReason ? `<div class="notice warn">${esc(p.moderationReason)}</div>` : ''}${p.closeReason ? `<div class="notice">${esc(p.closeReason)}</div>` : ''}<div class="actions">${a}</div></div>${cf}</div></div>`
    );
}
