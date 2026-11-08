import { button, date, handle, click } from '../../components/panel-events.js';

export async function insights(root, ctx) {
    const { get, post, esc, toast } = ctx;
    const [data, jobs, reports] = await Promise.all([
        get('/admin/insights'),
        get('/admin/email-jobs'),
        get('/admin/chat-reports'),
    ]);
    const n = Number(data.ai.total) || 0,
        max = Math.max(1, ...data.categories.map((c) => Number(c.count)));
    root.innerHTML = `<h1>Phân tích hệ thống</h1><div class="v2-metrics"><div class="panel"><small>Ảnh có đặc trưng</small><h2>${Number(data.ai.embedded) || 0}/${n}</h2></div><div class="panel"><small>Tin có vị trí</small><h2>${Number(data.locations.count)}</h2></div><div class="panel"><small>Cuộc trò chuyện</small><h2>${Number(data.chats.count)}</h2></div></div><div class="panel"><h2>Phân bố danh mục</h2>${data.categories.map((c) => `<div class="v2-row"><span>${esc(c.name)} · ${Number(c.count)}</span><div class="bar" style="min-width:100px;flex:1"><span style="width:${(100 * Number(c.count)) / max}%"></span></div></div>`).join('')}</div><div class="panel"><h2>Hoàn trả theo ngày cập nhật giao dịch</h2>${data.returned.map((x) => `<p>${esc(x.day)} · ${Number(x.count)} giao dịch</p>`).join('') || '<p>Chưa có giao dịch.</p>'}</div><div class="panel"><h2>Hàng đợi email</h2><p>${data.email.map((x) => `${esc(x.status)}: ${Number(x.count)}`).join(' · ')}</p>${jobs.map((j) => `<div class="listrow"><span>${esc(j.event_key.split(':')[0])} · ${esc(j.status)} · ${j.attempts} lần</span><small>${esc(j.last_error || '')}</small></div>`).join('')}</div><div class="panel"><h2>Báo cáo Messenger</h2>${reports.map((r) => `<div class="listrow"><div><p>${esc(r.reason)}</p><p>${esc(r.body)}</p><small>${esc(r.status)}</small></div>${r.status === 'OPEN' ? button('Bác bỏ', 'resolve:' + r.id + ':DISMISSED') + button('Ghi nhận', 'resolve:' + r.id + ':ACTIONED') : ''}</div>`).join('') || '<p>Không có báo cáo.</p>'}</div>`;
    click(root, ctx, async (b) => {
        const [, id, status] = b.dataset.v2.split(':');
        const reason = prompt('Kết luận (ít nhất 10 ký tự)');
        if (!reason) return;
        await post('/admin/chat-reports/' + id + '/resolve', { status, reason });
        toast('Đã xử lý báo cáo.');
        b.parentElement.querySelectorAll('button').forEach((el) => el.remove());
    });
}
