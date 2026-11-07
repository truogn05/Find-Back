import { id, now } from '../../database/connection.mjs';

async function notice(d, user, key, type, payload) {
    await d.run(
        'INSERT INTO notifications(id,user_id,event_key,type,payload,created_at) VALUES(?,?,?,?,?,?) ON CONFLICT(user_id,event_key) DO NOTHING',
        id(),
        user,
        key,
        type,
        JSON.stringify(payload),
        now()
    );
}

export { notice };
