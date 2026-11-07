import { transaction, now } from '../database/connection.mjs';
import { remove } from '../integrations/storage/images.mjs';

export function startImageCleanup() {
    // Retry removal of superseded images; no deletion if an image is still referenced.
    setInterval(
        () =>
            transaction(async (d) => {
                for (const j of await d.all(
                    "SELECT * FROM cleanup_jobs WHERE status='PENDING' AND next_attempt_at<=? AND attempts<5 LIMIT 10",
                    now()
                )) {
                    if (
                        await d.get('SELECT id FROM post_images WHERE storage_key=?', j.storage_key)
                    )
                        continue;
                    try {
                        await remove(j.storage_key);
                        await d.run("UPDATE cleanup_jobs SET status='DONE' WHERE id=?", j.id);
                    } catch {
                        await d.run(
                            'UPDATE cleanup_jobs SET attempts=attempts+1,last_error=?,next_attempt_at=? WHERE id=?',
                            'storage error',
                            new Date(Date.now() + 60000).toISOString(),
                            j.id
                        );
                    }
                }
            }).catch(() => {}),
        60000
    ).unref();
}
