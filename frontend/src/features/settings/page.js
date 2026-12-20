import { accountShell } from '../../components/account-shell.js';
import { mountInfoPanel } from '../users/profile.js';
import { mountSecurityPanel } from '../auth/account.js';
import { setUser } from '../../services/api.js';
import {
    readSettingsCache,
    syncPreferencesFromUser,
    t,
    writeSettingsCache,
} from '../../utils/preferences.js';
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

function captureFormDraft(slot) {
    const fields = [];
    for (const el of slot.querySelectorAll('input, textarea, select')) {
        if (el.type === 'file') continue;
        const selector = el.id
            ? `#${CSS.escape(el.id)}`
            : el.name
              ? `${el.tagName.toLowerCase()}[name="${CSS.escape(el.name)}"]`
              : '';
        if (!selector) continue;
        fields.push({
            selector,
            checked: el.type === 'checkbox' || el.type === 'radio' ? el.checked : undefined,
            value: el.value,
        });
    }
    return { editing: slot.dataset.editing === '1', fields };
}

function restoreFormDraft(slot, draft) {
    if (!draft) return;
    if (draft.editing) {
        slot.querySelector('#info-edit-toggle')?.click();
    }
    for (const f of draft.fields) {
        const el = slot.querySelector(f.selector);
        if (!el) continue;
        if (f.checked !== undefined) el.checked = f.checked;
        else if (el.value !== f.value) el.value = f.value;
    }
    slot.querySelector('#info-profile-form')?.dispatchEvent(new Event('input', { bubbles: true }));
}

function syncSidebarLabels(root, ctx, activeTab) {
    const map = {
        info: 'settings.tabInfo',
        security: 'settings.tabSecurity',
        privacy: 'settings.tabPrivacy',
        settings: 'settings.tabSettings',
    };
    const navEl = root.querySelector('.account-nav');
    if (navEl) navEl.setAttribute('aria-label', t('header.accountNavAria'));
    for (const el of root.querySelectorAll('[data-settings-tab]')) {
        const tab = el.dataset.settingsTab;
        el.classList.toggle('is-active', tab === activeTab);
        const span = el.querySelector('span');
        if (span && map[tab]) span.textContent = t(map[tab]);
    }
    for (const a of root.querySelectorAll('.account-nav a[data-nav]')) {
        const href = a.getAttribute('href');
        const span = a.querySelector('span');
        if (span && href === '/admin') span.textContent = t('header.menuAdmin');
        if (span && href === '/admin/insights') span.textContent = t('header.menuInsights');
    }
    const sideHandle = root.querySelector('#account-sidebar-handle');
    if (sideHandle && ctx.user) {
        const identity = ctx.user.username ? `@${ctx.user.username}` : ctx.user.email || '';
        sideHandle.textContent = `${identity} · ${t('settings.verifiedBadge')}`;
    }
    const logoutSpan = root.querySelector('[data-act="logout"] span');
    if (logoutSpan) logoutSpan.textContent = t('header.menuLogout');
}

export async function mountSettingsWorkspace(root, ctx) {
    const ac = new AbortController();
    const { signal } = ac;
    await syncPreferencesFromUser(ctx.user);
    if (signal.aborted) return () => {};

    let activeTab = resolveTab();
    let prefsMutationSeq = 0;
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

    const updateSettingsSnapshot = (nextSettings) => {
        if (!nextSettings) return;
        prefsMutationSeq++;
        snapshot.settings = nextSettings;
        if (snapshot.me) {
            snapshot.me = {
                ...snapshot.me,
                theme: nextSettings.theme ?? snapshot.me.theme,
                locale: nextSettings.locale ?? snapshot.me.locale,
            };
        }
        if (ctx.user) {
            ctx.user = {
                ...ctx.user,
                theme: nextSettings.theme ?? ctx.user.theme,
                locale: nextSettings.locale ?? ctx.user.locale,
            };
            setUser(ctx.user);
        }
    };

    const mountTabInto = async (tab, slot) => {
        if (tab === 'info') return mountInfoPanel(slot, ctx, { me: snapshot.me, areas: snapshot.areas });
        if (tab === 'security') return mountSecurityPanel(slot, ctx, snapshot);
        if (tab === 'privacy') return mountPrivacyPanel(slot, ctx, snapshot, updateSettingsSnapshot);
        return mountPreferencesPanel(
            slot,
            ctx,
            snapshot,
            async (nextSettings, scrollY) => {
                updateSettingsSnapshot(nextSettings);
                syncSidebarLabels(root, ctx, activeTab);
                for (const [k, entry] of [...mountedTabs.entries()]) {
                    const draft = k === 'info' || k === 'security' ? captureFormDraft(entry.slot) : null;
                    entry.cleanup?.();
                    entry.cleanup = await mountTabInto(k, entry.slot);
                    entry.slot.hidden = k !== activeTab;
                    if (draft) restoreFormDraft(entry.slot, draft);
                }
                requestAnimationFrame(() => window.scrollTo(0, scrollY));
            },
            updateSettingsSnapshot
        );
    };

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
        entry.cleanup = await mountTabInto(tab, slot);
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
        const seqAtStart = prefsMutationSeq;
        try {
            const fresh = await fetchSettingsBundle(ctx);
            if (signal.aborted || seqAtStart !== prefsMutationSeq) return;
            snapshot = fresh;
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
