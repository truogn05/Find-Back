// Test-only entrypoint. No test-code delivery mode is exposed by the production server.
import { appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '../../backend/src/app.mjs';
import { PORT } from '../../backend/src/config/http.mjs';
if (process.env.NODE_ENV !== 'test' || !process.env.DATA_DIR) throw Error('Test only');
const server = await createApp({
    sendRegistrationEmail: async (email, job) => {
        if (email === 'unavailable@findback.test') return 'PENDING';
        const code = job.body.match(/\b\d{6}\b/)[0];
        await appendFile(
            join(process.env.DATA_DIR, 'test-mail.jsonl'),
            JSON.stringify({ email, code }) + '\n',
            { mode: 0o600 }
        );
        return 'SENT';
    },
});
server.listen(PORT);
