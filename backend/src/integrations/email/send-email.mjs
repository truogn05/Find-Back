import { transaction } from '../../database/connection.mjs';

export async function sendEmail(job) {
    const user = await transaction((d) =>
        d.get('SELECT email,status FROM users WHERE id=?', job.user_id)
    );
    if (!user || user.status !== 'ACTIVE') return 'SKIPPED';
    if (user.email.endsWith('.test')) return 'SKIPPED';
    return sendToEmail(user.email, job);
}

export async function sendToEmail(email, job) {
    if (email.toLowerCase().endsWith('.test')) return 'SKIPPED';
    if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
        const r = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
                'Content-Type': 'application/json',
                'Idempotency-Key': job.id,
            },
            body: JSON.stringify({
                from: process.env.EMAIL_FROM,
                to: [email],
                subject: job.subject,
                text: job.body,
            }),
            signal: AbortSignal.timeout(12000),
        });
        if (!r.ok) throw Error('Email API HTTP ' + r.status);
        return 'SENT';
    }
    if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
        const { default: nodemailer } = await import('nodemailer');
        const transport = nodemailer.createTransport({
            service: 'gmail',
            auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
            connectionTimeout: 10000,
            socketTimeout: 15000,
        });
        const delivery = await transport.sendMail({
            from: process.env.GMAIL_USER,
            to: email,
            subject: job.subject,
            text: job.body,
            messageId: `<${job.id}@findback.local>`,
        });
        if (!delivery.accepted?.length) throw Error('Email recipient not accepted');
        return 'SENT';
    }
    return 'PENDING';
}
