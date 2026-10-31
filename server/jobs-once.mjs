import { init, close } from './db.mjs';
import { runJobs } from './modules/notifications/jobs.mjs';
await init();
try {
    await runJobs();
    console.log('Đã xử lý hàng đợi.');
} finally {
    await close();
}
