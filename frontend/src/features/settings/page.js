import { accountShell } from '../../components/account-shell.js';
import { mountInfoPanel } from '../users/profile.js';
import { mountSecurityPanel } from '../auth/account.js';
import { setUser } from '../../services/api.js';
import { readSettingsCache, syncPreferencesFromUser, t, writeSettingsCache } from '../../utils/preferences.js';
import { mountPrivacyPanel, mountPreferencesPanel } from './preferences-view.js';

export { mountPreferencesPanel };

const VALID_TABS = new Set(['info', 'security', 'privacy', 'settings']);
const resolveTab = () => {
    const raw = new URLSearchParams(location.search).get('tab') || 'info';
    return VALID_TABS.has(raw) ? raw : 'info';
};

async function fetchSettingsBundle(ctx) {
    const [me, settings, sessions, mfa, googleCfg, areas] = await Promise.all([
        ctx.get('/me'),
        ctx.get('/account/settings'),
        ctx.get('/account/sessions'),
        ctx.get('/account/mfa'),
        ctx.get('/account/google/config'),
        ctx.get('/areas').catch(() => []),
    ]);
    return { me, settings, sessions, mfa, googleCfg, areas };
}

function syncSidebarLabels(root, ctx, activeTab) {
    const map = { info: 'tab_info', security: 'tab_security', privacy: 'tab_privacy', settings: 'tab_settings' };
    for (const el of root.querySelectorAll('[data-settings-tab]')) {
        const tab = el.dataset.settingsTab;
        el.classList.toggle('is-active', tab === activeTab);
        const span = el.querySelector('span');
        if (span && map[tab]) span.textContent = t(map[tab]);
    }
    const sideHandle = root.querySelector('#account-sidebar-handle');
    if (sideHandle && ctx.user) {
        const identity = ctx.user.username ? `@${ctx.user.username}` : ctx.user.email || '';
        sideHandle.textContent = `${identity} · ${t('verified_badge')}`;
    }
    const logoutSpan = root.querySelector('[data-act="logout"] span');
    if (logoutSpan) logoutSpan.textContent = t('menu_logout');
}

export async function mountSettingsWorkspace(root, ctx) {
    const ac = new AbortController();
    const { signal } = ac;
    syncPreferencesFromUser(ctx.user);

    let activeTab = resolveTab();
    const mountedTabs = new Map();
    const cached = readSettingsCache(ctx.user?.id);
    let snapshot = {
        me: cached?.me || ctx.user || null,
        settings: cached?.settings || null,
        sessions: cached?.sessions || null,
        mfa: cached?.mfa || null,
        googleCfg: cached?.googleCfg || null,
        areas: cached?.areas || null,
    };

    root.innerHTML = accountShell(activeTab, snapshot.me || ctx.user, '');
    const workspace = root.querySelector('.account-workspace');
    const mainEl = root.querySelector('.account-workspace-main');

    const clearMounted = () => {
        for (const entry of mountedTabs.values()) { entry.cleanup?.(); entry.slot?.remove(); }
        mountedTabs.clear();
    };
    const ensureMounted = async (tab) => {
        if (mountedTabs.has(tab)) return (mountedTabs.get(tab).slot.hidden = false);
        const slot = document.createElement('div');
        slot.className = 'settings-tab-slot';
        slot.dataset.tab = tab;
        mainEl.appendChild(slot);
        const entry = { slot, cleanup: null };
        mountedTabs.set(tab, entry);
        if (tab === 'info') entry.cleanup = await mountInfoPanel(slot, ctx, { me: snapshot.me, areas: snapshot.areas });
        else if (tab === 'security') entry.cleanup = await mountSecurityPanel(slot, ctx, snapshot);
        else if (tab === 'privacy') entry.cleanup = await mountPrivacyPanel(slot, ctx, snapshot);
        else entry.cleanup = await mountPreferencesPanel(slot, ctx, snapshot, () => {
            syncSidebarLabels(root, ctx, activeTab);
            clearMounted();
            ensureMounted(activeTab);
        });
    };
    const switchTab = async (nextTab, push = true) => {
        const target = VALID_TABS.has(nextTab) ? nextTab : 'info';
        if (push && target !== activeTab) history.pushState({}, '', `/settings?tab=${target}`);
        activeTab = target;
        syncSidebarLabels(root, ctx, activeTab);
        for (const [k, entry] of mountedTabs.entries()) entry.slot.hidden = k !== activeTab;
        await ensureMounted(activeTab);
    };
    const revalidate = async () => {
        try {
            snapshot = await fetchSettingsBundle(ctx);
            if (signal.aborted) return;
            setUser(snapshot.me);
            ctx.user = snapshot.me;
            writeSettingsCache(snapshot.me.id, snapshot);
            for (const [tab, entry] of [...mountedTabs.entries()]) {
                if (tab === 'info' && entry.slot.dataset.editing === '1') continue;
                if (tab === activeTab && mountedTabs.size === 1 && !cached) continue;
                if (tab === activeTab && tab === 'security' && !entry.slot.querySelector('dialog[open]')) {
                    entry.cleanup?.();
                    entry.cleanup = await mountSecurityPanel(entry.slot, ctx, snapshot);
                    continue;
                }
                if (tab !== activeTab) { entry.cleanup?.(); entry.slot.remove(); mountedTabs.delete(tab); }
            }
        } catch {}
    };

    if (workspace) {
        workspace.dataset.settingsWorkspace = '1';
        workspace.__switchSettingsTab = (tab, push = false) => switchTab(tab, push);
    }
    root.addEventListener('click', (ev) => {
        const linkEl = ev.target.closest('[data-settings-tab]');
        if (!linkEl || ev.ctrlKey || ev.metaKey || ev.button !== 0) return;
        ev.preventDefault();
        if (linkEl.dataset.settingsTab !== activeTab) switchTab(linkEl.dataset.settingsTab, true);
    }, { signal });

    if (snapshot.settings && snapshot.areas && snapshot.me) {
        await ensureMounted(activeTab);
        revalidate();
    } else {
        snapshot = await fetchSettingsBundle(ctx);
        if (signal.aborted) return () => {};
        setUser(snapshot.me);
        ctx.user = snapshot.me;
        writeSettingsCache(snapshot.me.id, snapshot);
        await ensureMounted(activeTab);
    }
    return () => { ac.abort(); clearMounted(); };
}
