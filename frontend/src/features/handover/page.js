import { button, date, handle, click } from '../../components/panel-events.js';
import { locationFields, mountPicker, readLocation } from '../map/map.js';

const APPT_STATUS = {
    PROPOSED: 'Đề xuất',
    ACCEPTED: 'Đã chấp nhận',
    SUPERSEDED: 'Đã thay thế',
    DECLINED: 'Từ chối',
    CANCELLED: 'Đã hủy',
};

function renderAppointmentRow(a, c, userId, esc) {
    const canDecide = c.status === 'ACCEPTED' && a.status === 'PROPOSED' && a.proposed_by !== userId;
    const canCancel = c.status === 'ACCEPTED' && ['PROPOSED', 'ACCEPTED'].includes(a.status);
    const decideBtns = canDecide
        ? button('Chấp nhận', 'appointment:' + a.id + ':ACCEPTED') +
          button('Từ chối', 'appointment:' + a.id + ':DECLINED')
        : '';
    const cancelBtn = canCancel ? button('Hủy lịch', 'appointment:' + a.id + ':CANCELLED') : '';
    const icsBtn = a.status === 'ACCEPTED' ? button('Tải lịch', 'ics:' + a.id) : '';
    return `<div class="listrow"><div>${esc(a.place)} · ${date(a.starts_at)} · ${esc(APPT_STATUS[a.status])}</div><div class="actions">${decideBtns}${cancelBtn}${icsBtn}</div></div>`;
}

function renderAppointmentSection(c, rows, userId, esc) {
    const listHtml = rows.map((a) => renderAppointmentRow(a, c, userId, esc)).join('') || '<p>Chưa có lịch.</p>';
    const formHtml =
        c.status === 'ACCEPTED'
            ? `<form id="appointment"><label>Địa điểm công cộng<input name="place" required minlength="5"></label><label>Giờ Việt Nam<input type="datetime-local" name="startsAt" required></label>${locationFields(null)}<button class="primary">Đề xuất lịch</button></form>`
            : '';
    return `<div class="panel"><h2>Lịch hẹn</h2>${listHtml}${formHtml}</div>`;
}

function renderQrSection(c, finder) {
    if (c.status !== 'ACCEPTED') return '';
    const body = finder
        ? button('Tạo mã QR', 'qr') + '<div id="qr-result"></div>'
        : '<form id="redeem"><label>Mã từ người giao<input name="code" required minlength="48" maxlength="48"></label><button class="primary">Kiểm tra mã</button> <button type="button" class="secondary" data-v2="scan">Quét bằng camera</button></form><video id="qr-camera" hidden playsinline></video>';
    return `<div class="panel"><h2>Mã bàn giao dùng một lần</h2><p>Mã có hiệu lực 5 phút. Sau khi kiểm tra mã, hai bên vẫn xác nhận bàn giao ở trang yêu cầu.</p>${body}</div>`;
}

function renderReviewSection(c) {
    if (c.status !== 'COMPLETED') return '';
    return '<div class="panel"><h2>Đánh giá sau giao dịch</h2><form id="review"><label>Điểm<select name="rating"><option>5</option><option>4</option><option>3</option><option>2</option><option>1</option></select></label><label>Nhận xét<textarea name="comment" maxlength="500"></textarea></label><button class="primary">Gửi đánh giá</button></form></div>';
}

function downloadIcs(id, rows) {
    const x = rows.find((item) => item.id === id);
    if (!x) return;
    const fmt = (iso) => iso.replace(/[-:]/g, '').replace(/\.\d+Z/, 'Z');
    const safe = (s) =>
        String(s)
            .replace(/\\/g, '\\\\')
            .replace(/[\r\n]/g, ' ')
            .replace(/[,;]/g, (m) => '\\' + m);
    const content = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//FindBack//VI',
        'BEGIN:VEVENT',
        `UID:${id}@findback`,
        `DTSTAMP:${fmt(new Date().toISOString())}`,
        `DTSTART:${fmt(x.starts_at)}`,
        'SUMMARY:Bàn giao đồ FindBack',
        `LOCATION:${safe(x.place)}`,
        'END:VEVENT',
        'END:VCALENDAR',
        '',
    ].join('\r\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'findback.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function startQrScanner(root, state) {
    if (!('BarcodeDetector' in window)) {
        throw Error('Trình duyệt chưa hỗ trợ quét QR. Hãy nhập mã thủ công.');
    }
    const detector = new BarcodeDetector({ formats: ['qr_code'] });
    const v = root.querySelector('#qr-camera');
    state.camera = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
    });
    v.hidden = false;
    v.srcObject = state.camera;
    await v.play();
    state.scanTimer = setInterval(async () => {
        try {
            const r = await detector.detect(v);
            if (!r.length) return;
            root.querySelector('[name=code]').value = r[0].rawValue;
            clearInterval(state.scanTimer);
            state.camera.getTracks().forEach((t) => t.stop());
            v.hidden = true;
        } catch {}
    }, 500);
}

export async function handover(root, ctx, cid) {
    const { get, post, esc, toast, nav } = ctx;
    const c = await get('/claims/' + cid);
    const rows = await get('/claims/' + cid + '/appointments');
    const finder = c.finderId === ctx.user.id;
    const state = { camera: null, scanTimer: null };

    root.innerHTML =
        `<h1>Lịch hẹn và bàn giao</h1><a data-nav href="/claims/${cid}">← ${esc(c.foundTitle)}</a>` +
        renderAppointmentSection(c, rows, ctx.user.id, esc) +
        renderQrSection(c, finder) +
        renderReviewSection(c);

    const cleanup = await mountPicker(root);

    handle(root, ctx, async (f, b) => {
        if (f.id === 'appointment') {
            const l = readLocation(b);
            await post('/claims/' + cid + '/appointments', {
                place: b.place,
                startsAt: b.startsAt + ':00+07:00',
                lat: l?.lat,
                lng: l?.lng,
            });
        } else if (f.id === 'redeem') {
            await post('/claims/' + cid + '/qr/redeem', b);
        } else if (f.id === 'review') {
            await post('/claims/' + cid + '/review', {
                rating: Number(b.rating),
                comment: b.comment,
            });
        }
        toast('Đã xử lý.');
        nav('/handover/' + cid);
    });

    click(root, ctx, async (b) => {
        const [a, id, status] = b.dataset.v2.split(':');
        if (a === 'appointment') {
            await post('/claims/' + cid + '/appointments/' + id + '/decision', { status });
            nav('/handover/' + cid);
        } else if (a === 'qr') {
            const r = await post('/claims/' + cid + '/qr');
            const imgHtml = r.image ? `<img width="240" height="240" src="${r.image}" alt="Mã QR">` : '';
            root.querySelector('#qr-result').innerHTML = `${imgHtml}<p class="v2-code">${esc(r.code)}</p>`;
        } else if (a === 'scan') {
            await startQrScanner(root, state);
        } else if (a === 'ics') {
            downloadIcs(id, rows);
        }
    });

    return () => {
        cleanup();
        clearInterval(state.scanTimer);
        state.camera?.getTracks().forEach((t) => t.stop());
    };
}
