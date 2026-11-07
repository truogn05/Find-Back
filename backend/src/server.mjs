import { createApp } from './app.mjs';
import { startJobs } from './jobs/notifications.mjs';
import { startImageCleanup } from './jobs/image-cleanup.mjs';

import { PORT as port } from './config/http.mjs';
const server = await createApp();
startJobs();
server.listen(port, () =>
    console.log(
        `FindBack: http://localhost:${port} | ${process.env.DATABASE_URL ? 'PostgreSQL' : 'SQLite'}`
    )
);
startImageCleanup();
