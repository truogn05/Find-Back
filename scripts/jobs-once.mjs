import { init, close } from '../backend/src/database/connection.mjs';
import { runJobs } from '../backend/src/jobs/notifications.mjs';
await init();
try {
    await runJobs();
    console.log('Đã xử lý hàng đợi.');
} finally {
    await close();
}
