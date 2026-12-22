import {
    api,
    post,
    refresh,
    setAccountLockedHandler,
    setSession,
    user,
    getCachedUserHint,
} from '../services/api.js';
import { nav, render } from './router.js';
import { header } from '../layouts/header.js';
import { homeShell } from '../pages/home.js';
import { exploreShell } from '../features/posts/list.js';
import { app } from '../utils/dom.js';
import { initCustomSelects } from '../components/custom-select.js';
import { showAccountLockedModal } from '../components/account-locked-modal.js';
import {
    applyTheme,
    getLocale,
    getTheme,
    loadLocale,
    syncPreferencesFromUser,
} from '../utils/preferences.js';
import './events.js';

setAccountLockedHandler((errInfo) => {
    showAccountLockedModal({
        lockReason: errInfo?.lockReason || '',
        appealToken: errInfo?.appealToken || '',
        hasPendingAppeal: Boolean(errInfo?.hasPendingAppeal),
        isLoggedIn: true,
        onLogout: async () => {
            try {
                await post('/auth/logout', {});
            } catch {}
            setSession(null, null);
            header();
            nav('/login', true);
        },
    });
});

setInterval(() => {
    if (!user || document.hidden) return;
    api('/auth/status', 'GET', undefined, false, false).catch(() => {});
}, 15000);

applyTheme(getTheme());
await loadLocale(getLocale()).catch(() => {});
initCustomSelects();
header(getCachedUserHint());
const initPath = location.pathname;
app.classList.toggle('is-home', initPath === '/');
if (initPath === '/') app.innerHTML = homeShell();
else if (initPath === '/posts') app.innerHTML = exploreShell('public');
await refresh();
await syncPreferencesFromUser(user);
header();
render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
