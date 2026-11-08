import { button, date, handle, click } from '../../components/panel-events.js';
import { locationFields, mountPicker, readLocation } from '../map/map.js';

export async function handover(root, ctx, cid) {
    const { get, post, esc, toast, nav } = ctx,
        c = await get('/claims/' + cid),
        rows = await get('/claims/' + cid + '/appointments');
    const finder = c.finderId === ctx.user.id;
    root.innerHTML = `<h1>Lịch hẹn và bàn giao</h1><a data-nav href="/claims/${cid}">← ${esc(c.foundTitle)}</a><div class="panel"><h2>Lịch hẹn</h2>${rows.map((a) => `<div class="listrow"><div>${esc(a.place)} · ${date(a.starts_at)} · ${esc({ PROPOSED: 'Đề xuất', ACCEPTED: 'Đã chấp nhận', SUPERSEDED: 'Đã thay thế', DECLINED: 'Từ chối', CANCELLED: 'Đã hủy' }[a.status])}</div><div class="actions">${c.status === 'ACCEPTED' && a.status === 'PROPOSED' && a.proposed_by !== ctx.user.id ? button('Chấp nhận', 'appointment:' + a.id + ':ACCEPTED') + button('Từ chối', 'appointment:' + a.id + ':DECLINED') : ''}${c.status === 'ACCEPTED' && ['PROPOSED', 'ACCEPTED'].includes(a.status) ? button('Hủy lịch', 'appointment:' + a.id + ':CANCELLED') : ''}${a.status === 'ACCEPTED' ? button('Tải lịch', 'ics:' + a.id) : ''}</div></div>`).join('') || '<p>Chưa có lịch.</p>'}${c.status === 'ACCEPTED' ? `<form id="appointment"><label>Địa điểm công cộng<input name="place" required minlength="5"></label><label>Giờ Việt Nam<input type="datetime-local" name="startsAt" required></label>${locationFields(null)}<button class="primary">Đề xuất lịch</button></form>` : ''}</div>${c.status === 'ACCEPTED' ? `<div class="panel"><h2>Mã bàn giao dùng một lần</h2><p>Mã có hiệu lực 5 phút. Sau khi kiểm tra mã, hai bên vẫn xác nhận bàn giao ở trang yêu cầu.</p>${finder ? button('Tạo mã QR', 'qr') + '<div id="qr-result"></div>' : '<form id="redeem"><label>Mã từ người giao<input name="code" required minlength="48" maxlength="48"></label><button class="primary">Kiểm tra mã</button> <button type="button" class="secondary" data-v2="scan">Quét bằng camera</button></form><video id="qr-camera" hidden playsinline></video>'}</div>` : ''}${c.status === 'COMPLETED' ? '<div class="panel"><h2>Đánh giá sau giao dịch</h2><form id="review"><label>Điểm<select name="rating"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label><label>Nhận xét<textarea name="comment" maxlength="500"></textarea></label><button class="primary">Gửi đánh giá</button></form></div>' : ''}`;
    const cleanup = await mountPicker(root);
    let camera = null,
        scanTimer;
    handle(root, ctx, async (f, b) => {
        if (f.id === 'appointment') {
            const l = readLocation(b);
            await post('/claims/' + cid + '/appointments', {
                place: b.place,
                startsAt: b.startsAt + ':00+07:00',
                lat: l?.lat,
                lng: l?.lng,
            });
        }
        if (f.id === 'redeem') await post('/claims/' + cid + '/qr/redeem', b);
        if (f.id === 'review')
            await post('/claims/' + cid + '/review', {
                rating: Number(b.rating),
                comment: b.comment,
            });
        toast('Đã xử lý.');
        nav('/handover/' + cid);
    });
    click(root, ctx, async (b) => {
        const [a, id, status] = b.dataset.v2.split(':');
        if (a === 'appointment') {
            await post('/claims/' + cid + '/appointments/' + id + '/decision', { status });
            nav('/handover/' + cid);
        }
        if (a === 'qr') {
            const r = await post('/claims/' + cid + '/qr');
            root.querySelector('#qr-result').innerHTML =
                `${r.image ? `<img width="240" height="240" src="${r.image}" alt="Mã QR">` : ''}<p class="v2-code">${esc(r.code)}</p>`;
        }
        if (a === 'scan') {
            if (!('BarcodeDetector' in window))
                throw Error('Trình duyệt chưa hỗ trợ quét QR. Hãy nhập mã thủ công.');
            const detector = new BarcodeDetector({ formats: ['qr_code'] }),
                v = root.querySelector('#qr-camera');
            camera = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: 'environment' } },
            });
            v.hidden = false;
            v.srcObject = camera;
            await v.play();
            scanTimer = setInterval(async () => {
                try {
                    const r = await detector.detect(v);
                    if (r.length) {
                        root.querySelector('[name=code]').value = r[0].rawValue;
                        clearInterval(scanTimer);
                        camera.getTracks().forEach((t) => t.stop());
                        v.hidden = true;
                    }
                } catch {}
            }, 500);
        }
        if (a === 'ics') {
            const x = rows.find((a) => a.id === id),
                dt = x.starts_at.replace(/[-:]/g, '').replace(/\.\d+Z/, 'Z'),
                safe = (s) =>
                    String(s)
                        .replace(/\\/g, '\\\\')
                        .replace(/[\r\n]/g, ' ')
                        .replace(/[,;]/g, (m) => '\\' + m);
            const url = URL.createObjectURL(
                new Blob(
                    [
                        `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//FindBack//VI\r\nBEGIN:VEVENT\r\nUID:${id}@findback\r\nDTSTAMP:${new Date()
                            .toISOString()
                            .replace(/[-:]/g, '')
                            .replace(
                                /\.\d+Z/,
                                'Z'
                            )}\r\nDTSTART:${dt}\r\nSUMMARY:Bàn giao đồ FindBack\r\nLOCATION:${safe(x.place)}\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n`,
                    ],
                    { type: 'text/calendar' }
                )
            );
            const link = document.createElement('a');
            link.href = url;
            link.download = 'findback.ics';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
    });
    return () => {
        cleanup();
        clearInterval(scanTimer);
        camera?.getTracks().forEach((t) => t.stop());
    };
}
