import { refresh } from '../services/api.js';
import { render } from './router.js';
import './events.js';

await refresh();
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
