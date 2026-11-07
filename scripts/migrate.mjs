import { init, close } from '../backend/src/database/connection.mjs';
await init();
await close();
console.log('Schema ready');
