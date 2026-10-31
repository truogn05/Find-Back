import { transaction, now, id } from '../../db.mjs';
import { enqueue } from '../accounts/routes.mjs';
import { notice } from '../common/helpers.mjs';
import { distance } from '../geo/service.mjs';
import { similarity, MODEL } from '../../ai.mjs';
const day = 86400000;
const labels = {
    NEW_LOGIN: 'Có phiên đăng nhập mới',
    MODERATED: 'Tin đăng đã được kiểm duyệt',
    MATCH: 'Có tin đồ vật tương đồng',
    CLAIM_SUBMITTED: 'Có yêu cầu nhận đồ',
    CLAIM_ACCEPTED: 'Yêu cầu đã được chấp nhận',
    CLAIM_COMPLETED: 'Bàn giao hoàn tất',
    CHAT_REQUEST: 'Có yêu cầu trò chuyện',
    CHAT_MESSAGE: 'Có tin nhắn mới',
    MESSAGE: 'Có tin nhắn mới',
    WATCH_MATCH: 'Có tin phù hợp với theo dõi',
    APPOINTMENT: 'Lịch bàn giao thay đổi',
    APPOINTMENT_REMINDER: 'Sắp đến lịch bàn giao',
    POST_EXPIRING: 'Tin đăng đã quá 25 ngày',
};
async function prepare(d) {
    const monday = new Date();
    monday.setUTCHours(0, 0, 0, 0);
    monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() + 6) % 7));
    const digestUsers = await d.all(
        'SELECT a.user_id FROM account_settings a JOIN digest_preferences p ON p.user_id=a.user_id AND p.enabled=1 WHERE a.verified_at IS NOT NULL AND a.email_enabled=1 LIMIT 500'
    );
    for (const u of digestUsers) {
        const n = await d.get(
            'SELECT COUNT(*) AS n FROM notifications WHERE user_id=? AND created_at>=? AND created_at<?',
            u.user_id,
            new Date(+monday - 7 * day).toISOString(),
            monday.toISOString()
        );
        if (Number(n.n) > 0)
            await enqueue(
                d,
                u.user_id,
                'digest:' + monday.toISOString(),
                'Bản tin FindBack hằng tuần',
                `Tuần trước bạn có ${Number(n.n)} thông báo. Xem tại ${process.env.FRONTEND_ORIGIN || 'http://localhost:3000'}/notifications`
            );
    }
    const ns = await d.all(
        'SELECT n.*,s.email_enabled,s.message_email FROM notifications n JOIN account_settings s ON s.user_id=n.user_id AND s.verified_at IS NOT NULL WHERE n.created_at>? AND NOT EXISTS(SELECT 1 FROM email_jobs e WHERE e.user_id=n.user_id AND e.event_key=n.event_key) ORDER BY n.created_at LIMIT 200',
        new Date(Date.now() - 7 * day).toISOString()
    );
    for (const n of ns) {
        if (
            !n.email_enabled ||
            !labels[n.type] ||
            (['MESSAGE', 'CHAT_MESSAGE'].includes(n.type) && !n.message_email)
        ) {
            await enqueue(d, n.user_id, n.event_key, '', '');
            await d.run(
                "UPDATE email_jobs SET status='SKIPPED' WHERE user_id=? AND event_key=?",
                n.user_id,
                n.event_key
            );
            continue;
        }
        const p = JSON.parse(n.payload);
        const path = p.conversationId
            ? '/messenger/' + p.conversationId
            : p.claimId
              ? '/claims/' + p.claimId
              : p.postId
                ? '/posts/' + p.postId
                : '/notifications';
        await enqueue(
            d,
            n.user_id,
            n.event_key,
            labels[n.type],
            `Bạn có thông báo mới tại FindBack. Xem chi tiết: ${process.env.FRONTEND_ORIGIN || 'http://localhost:3000'}${path}`
        );
    }
    const appts = await d.all(
        "SELECT a.*,c.finder_id,c.claimant_id FROM appointments a JOIN claims c ON c.id=a.claim_id WHERE a.status='ACCEPTED' AND c.status='ACCEPTED' AND a.starts_at BETWEEN ? AND ?",
        now(),
        new Date(Date.now() + 60 * 60000).toISOString()
    );
    for (const a of appts)
        for (const uid of [a.finder_id, a.claimant_id])
            await notice(d, uid, 'reminder:' + a.id, 'APPOINTMENT_REMINDER', {
                claimId: a.claim_id,
            });
    const old = await d.all(
        "SELECT id,author_id FROM posts WHERE status='OPEN' AND created_at<?",
        new Date(Date.now() - 25 * day).toISOString()
    );
    for (const p of old)
        await notice(d, p.author_id, 'expiry:' + p.id, 'POST_EXPIRING', { postId: p.id });
    const watches = await d.all('SELECT * FROM watches WHERE expires_at>? LIMIT 500', now());
    const posts = await d.all(
        "SELECT p.*,l.lat,l.lng FROM posts p LEFT JOIN post_locations l ON l.post_id=p.id WHERE p.status='OPEN' AND p.created_at>? ORDER BY p.created_at DESC LIMIT 1000",
        new Date(Date.now() - 30 * day).toISOString()
    );
    for (const w of watches)
        for (const p of posts) {
            if (
                p.author_id === w.user_id ||
                p.created_at < w.created_at ||
                p.type !== 'FOUND' ||
                (w.category_id && w.category_id !== p.category_id)
            )
                continue;
            if (
                w.keyword &&
                !`${p.title} ${p.description}`
                    .toLocaleLowerCase('vi')
                    .includes(w.keyword.toLocaleLowerCase('vi'))
            )
                continue;
            if (w.lat != null && (p.lat == null || distance(w, p) > w.radius_m)) continue;
            if (w.embedding) {
                const vecs = await d.all(
                    'SELECT embedding FROM post_images WHERE post_id=? AND model_version=?',
                    p.id,
                    MODEL
                );
                const v = JSON.parse(w.embedding);
                if (!vecs.some((x) => similarity(v, JSON.parse(x.embedding)) >= 0.8)) continue;
            }
            await notice(d, w.user_id, `watch:${w.id}:${p.id}`, 'WATCH_MATCH', { postId: p.id });
        }
}
async function sendEmail(job) {
    const user = await transaction((d) =>
        d.get('SELECT email,status FROM users WHERE id=?', job.user_id)
    );
    if (!user || user.status !== 'ACTIVE') return 'SKIPPED';
    if (user.email.endsWith('.test')) return 'SKIPPED';
    if (process.env.RESEND_API_KEY) {
        const r = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
                Authorization: 'Bearer ' + process.env.RESEND_API_KEY,
                'Content-Type': 'application/json',
                'Idempotency-Key': job.id,
            },
            body: JSON.stringify({
                from: process.env.EMAIL_FROM,
                to: [user.email],
                subject: job.subject,
                text: job.body,
            }),
            signal: AbortSignal.timeout(12000),
        });
        if (!r.ok) throw Error('Email API HTTP ' + r.status);
        return 'SENT';
    }
    if (process.env.GMAIL_APP_PASSWORD) {
        const { default: nodemailer } = await import('nodemailer');
        const transport = nodemailer.createTransport({
            service: 'gmail',
            auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
            connectionTimeout: 10000,
            socketTimeout: 15000,
        });
        await transport.sendMail({
            from: process.env.GMAIL_USER,
            to: user.email,
            subject: job.subject,
            text: job.body,
            messageId: `<${job.id}@findback.local>`,
        });
        return 'SENT';
    }
    return 'PENDING';
}
let busy = false;
export async function runJobs() {
    if (busy) return;
    busy = true;
    try {
        await transaction(prepare);
        if (process.env.RESEND_API_KEY || process.env.GMAIL_APP_PASSWORD) {
            const jobs = await transaction(async (d) => {
                const rows = await d.all(
                    "SELECT * FROM email_jobs WHERE status IN ('PENDING','SENDING') AND next_at<=? AND attempts<5 LIMIT 10",
                    now()
                );
                for (const j of rows)
                    await d.run(
                        "UPDATE email_jobs SET status='SENDING',attempts=attempts+1,next_at=? WHERE id=?",
                        new Date(Date.now() + 120000).toISOString(),
                        j.id
                    );
                return rows;
            });
            for (const j of jobs) {
                try {
                    const s = await sendEmail(j);
                    await transaction((d) =>
                        d.run(
                            'UPDATE email_jobs SET status=?,body=?,last_error=NULL WHERE id=?',
                            s,
                            s === 'SENT' || s === 'SKIPPED' ? '[đã xử lý]' : j.body,
                            j.id
                        )
                    );
                } catch (e) {
                    await transaction((d) =>
                        d.run(
                            'UPDATE email_jobs SET status=?,next_at=?,last_error=? WHERE id=?',
                            j.attempts >= 4 ? 'FAILED' : 'PENDING',
                            new Date(Date.now() + 60000 * 2 ** j.attempts).toISOString(),
                            String(e.message).slice(0, 120),
                            j.id
                        )
                    );
                }
            }
        }
        await sendPush();
    } finally {
        busy = false;
    }
}
async function sendPush() {
    if (!process.env.VAPID_PRIVATE_KEY || !process.env.VAPID_PUBLIC_KEY) return;
    const { default: webpush } = await import('web-push');
    webpush.setVapidDetails(
        process.env.VAPID_SUBJECT || 'mailto:admin@example.com',
        process.env.VAPID_PUBLIC_KEY,
        process.env.VAPID_PRIVATE_KEY
    );
    const rows = await transaction(async (d) => {
        const r = await d.all(
            'SELECT n.id AS nid,s.id AS sid,s.subscription FROM notifications n JOIN push_subscriptions s ON s.user_id=n.user_id JOIN account_settings a ON a.user_id=n.user_id AND a.push_enabled=1 WHERE n.created_at>? AND n.read_at IS NULL AND NOT EXISTS(SELECT 1 FROM push_deliveries x WHERE x.notification_id=n.id AND x.subscription_id=s.id) LIMIT 25',
            new Date(Date.now() - day).toISOString()
        );
        for (const x of r)
            await d.run(
                'INSERT INTO push_deliveries(notification_id,subscription_id,status,next_at) VALUES(?,?,?,?) ON CONFLICT DO NOTHING',
                x.nid,
                x.sid,
                'PENDING',
                now()
            );
        return d.all(
            "SELECT x.*,s.subscription FROM push_deliveries x JOIN push_subscriptions s ON s.id=x.subscription_id WHERE x.status='PENDING' AND x.next_at<=? AND x.attempts<5 LIMIT 25",
            now()
        );
    });
    for (const x of rows) {
        let status = 'SENT';
        try {
            await webpush.sendNotification(
                JSON.parse(x.subscription),
                JSON.stringify({
                    title: 'FindBack',
                    body: 'Bạn có thông báo mới.',
                    url: '/notifications',
                }),
                { TTL: 3600, timeout: 10000 }
            );
        } catch (e) {
            status = [404, 410].includes(e.statusCode) || x.attempts >= 4 ? 'FAILED' : 'PENDING';
        }
        await transaction((d) =>
            d.run(
                'UPDATE push_deliveries SET status=?,attempts=attempts+1,next_at=? WHERE notification_id=? AND subscription_id=?',
                status,
                new Date(Date.now() + 120000).toISOString(),
                x.notification_id,
                x.subscription_id
            )
        );
    }
}
export function startJobs() {
    setInterval(
        () => runJobs().catch((e) => console.error('Notification job:', e.message)),
        30000
    ).unref();
}
