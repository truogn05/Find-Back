import { createApp } from './app.mjs';
import { dbInfo } from './database/connection.mjs';
import { storageInfo } from './integrations/storage/images.mjs';
import { startJobs } from './jobs/notifications.mjs';
import { startImageCleanup } from './jobs/image-cleanup.mjs';
import { PORT as port } from './config/http.mjs';

const server = await createApp();
startJobs();
server.listen(port, () => {
    const dbMeta = dbInfo();
    const stMeta = storageInfo();
    console.log(
        `FindBack: http://localhost:${port} | DB: ${dbMeta.driver}${dbMeta.isSupabase ? ' (Supabase)' : ''} | Storage: ${stMeta.driver}`
    );
});
startImageCleanup();
