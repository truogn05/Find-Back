import { transaction } from '../../database/connection.mjs';

export async function sendDirectEmail({ to, subject, text, idempotencyKey }) {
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
