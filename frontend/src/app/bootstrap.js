import { refresh, user, getCachedUserHint } from '../services/api.js';
import { render } from './router.js';
import { header } from '../layouts/header.js';
import { homeShell } from '../pages/home.js';
import { exploreShell } from '../features/posts/list.js';
import { app } from '../utils/dom.js';
import { initCustomSelects } from '../components/custom-select.js';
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
initCustomSelects();
header(getCachedUserHint());
const initPath = location.pathname;
app.classList.toggle('is-home', initPath === '/');
if (initPath === '/') app.innerHTML = homeShell();
else if (initPath === '/posts') app.innerHTML = exploreShell('public');
await refresh();
syncPreferencesFromUser(user);
header();
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
