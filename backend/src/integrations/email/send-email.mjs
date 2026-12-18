import { transaction } from '../../database/connection.mjs';

function escapeHtml(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

export function buildOtpEmailHtml({ title, intro, code, targetEmail, expiryMinutes = 10 }) {
    return `<!doctype html>
<html lang="vi">
<body style="margin:0;padding:24px 12px;background:#f4f7f5;font-family:system-ui,-apple-system,'Segoe UI',Arial,sans-serif;color:#172b2a;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #dfe5e1;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#0d5c4d;padding:20px 24px;color:#ffffff;">
        <div style="font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;opacity:0.88;">FindBack</div>
        <div style="font-size:18px;font-weight:800;margin-top:4px;">${escapeHtml(title)}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <p style="margin:0 0 12px;font-size:15px;line-height:1.6;">${escapeHtml(intro)}</p>
        ${
            targetEmail
                ? `<p style="margin:0 0 18px;font-size:14px;color:#475569;">Email nhận mã: <strong style="color:#0f2924;">${escapeHtml(targetEmail)}</strong></p>`
                : ''
        }
        <div style="margin:20px 0;padding:18px 20px;text-align:center;background:#edf8f2;border:2px dashed #0d5c4d;border-radius:12px;">
          <div style="font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#0d5c4d;margin-bottom:6px;">Mã xác thực OTP của bạn</div>
          <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#0d5c4d;font-family:'Courier New',monospace;">${escapeHtml(code)}</div>
        </div>
        <p style="margin:0 0 8px;font-size:14px;line-height:1.6;">Mã có hiệu lực trong <strong style="color:#0f2924;">${Number(expiryMinutes)} phút</strong>.</p>
        <p style="margin:0;font-size:13.5px;line-height:1.6;color:#991b1b;"><strong>Lưu ý bảo mật:</strong> Tuyệt đối <strong>không chia sẻ mã OTP này cho bất kỳ ai</strong>, kể cả nhân viên hỗ trợ.</p>
      </td>
    </tr>
    <tr>
      <td style="padding:14px 24px;background:#f8faf9;border-top:1px solid #e5ece9;font-size:12px;color:#64748b;">
        Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email.
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function isEmailConfigured() {
    return Boolean(
        process.env.RESEND_API_KEY ||
            (String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '') &&
                process.env.GMAIL_USER)
    );
}

export async function sendDirectEmail({ to, subject, text, html, idempotencyKey }) {
    if (!to) return 'SKIPPED';
    if (to.toLowerCase().endsWith('.test')) return 'TEST_SKIP';
    if (process.env.RESEND_API_KEY) {
        const headers = {
            Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
            'Content-Type': 'application/json',
        };
        if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
        const r = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers,
            body: JSON.stringify({
                from: process.env.EMAIL_FROM || 'FindBack <onboarding@resend.dev>',
                to: [to],
                subject,
                text,
                ...(html ? { html } : {}),
            }),
            signal: AbortSignal.timeout(12000),
        });
        if (!r.ok) throw Error('Email API HTTP ' + r.status);
        return 'SENT';
    }
    const gmailPass = String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
    if (gmailPass && process.env.GMAIL_USER) {
        const { default: nodemailer } = await import('nodemailer');
        const transport = nodemailer.createTransport({
            service: 'gmail',
            auth: { user: process.env.GMAIL_USER, pass: gmailPass },
            connectionTimeout: 10000,
            socketTimeout: 15000,
        });
        const delivery = await transport.sendMail({
            from: `"FindBack" <${process.env.GMAIL_USER}>`,
            to,
            subject,
            text,
            ...(html ? { html } : {}),
            messageId: `<${idempotencyKey || Date.now()}@findback.local>`,
        });
        if (!delivery.accepted?.length) throw Error('Email recipient not accepted');
        return 'SENT';
    }
    return 'DEV_FALLBACK';
}

export async function sendToEmail(email, job) {
    const result = await sendDirectEmail({
        to: email,
        subject: job.subject,
        text: job.body,
        idempotencyKey: job.id,
    });
    return result === 'SENT' ? 'SENT' : result === 'TEST_SKIP' ? 'SKIPPED' : 'PENDING';
}

export async function sendEmail(job) {
    const user = await transaction((d) =>
        d.get('SELECT email,status FROM users WHERE id=?', job.user_id)
    );
    if (!user || user.status !== 'ACTIVE') return 'SKIPPED';
    return sendToEmail(user.email, job);
}
