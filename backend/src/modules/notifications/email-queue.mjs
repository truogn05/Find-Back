import { id, now } from '../../database/connection.mjs';

export async function enqueue(d, uid, key, subject, body) {
    await d.run(
        'INSERT INTO email_jobs(id,user_id,event_key,subject,body,next_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,event_key) DO NOTHING',
        id(),
        uid,
        key,
        subject,
        body,
        now()
    );
}
