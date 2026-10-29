import { init, close } from './db.mjs';
await init();
await close();
console.log('Schema ready');
