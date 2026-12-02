import { refresh, user } from '../services/api.js';
import { render } from './router.js';
import {
    applyLocale,
    applyTheme,
    getLocale,
    getTheme,
    syncPreferencesFromUser,
} from '../utils/preferences.js';
import './events.js';

applyTheme(getTheme());
applyLocale(getLocale());
await refresh();
syncPreferencesFromUser(user);
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
