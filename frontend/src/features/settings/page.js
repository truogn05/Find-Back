import { esc } from '../../components/ui.js';
import { icon } from '../../components/icons.js';
import { accountShell } from '../../components/account-shell.js';
import { mountInfoPanel } from '../users/profile.js';
import { mountSecurityPanel } from '../auth/account.js';
import { header } from '../../layouts/header.js';
import { setUser } from '../../services/api.js';
import {
    applyLocale,
    applyTheme,
    getLocale,
    getTheme,
    readSettingsCache,
    syncPreferencesFromUser,
    t,
    writeSettingsCache,
} from '../../utils/preferences.js';

const VALID_TABS = new Set(['info', 'security', 'privacy', 'settings']);

function resolveTabFromUrl() {
    const raw = new URLSearchParams(location.search).get('tab') || 'info';
    return VALID_TABS.has(raw) ? raw : 'info';
}

function bindToggleGroup(panelRoot, ctx, toggles, signal) {
    for (const [sel, key] of toggles) {
        const el = panelRoot.querySelector(sel);
        el?.addEventListener(
            'change',
            async () => {
                try {
                    const res = await ctx.api('/account/settings', 'PATCH', { [key]: el.checked });
                    writeSettingsCache(ctx.user?.id, { settings: res.data });
                    toastOk(ctx.toast);
                } catch (err) {
                    el.checked = !el.checked;
                    ctx.toast(err.message);
                }
            },
            { signal }
        );
    }
}

function toastOk(toast) {
    toast('Đã lưu cài đặt.');
}

async function mountPrivacyPanel(panelRoot, ctx, initialData) {
    const ac = new AbortController();
    const s = initialData?.settings || (await ctx.get('/account/settings'));
    panelRoot.innerHTML = `
        <div class="account-panel">
            <h1>${esc(t('priv_title'))}</h1>
            <p class="account-panel-lead">${esc(t('priv_lead'))}</p>
            <div class="security-list">
                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box">${icon('eye', 'ico-md')}</div>
                        <div>
                            <h3>${esc(t('set_privacy_info_label'))}</h3>
                            <p>${esc(t('set_privacy_info_desc'))}</p>
                        </div>
                    </div>
                    <label class="toggle-switch" aria-label="${esc(t('set_privacy_info_label'))}">
                        <input type="checkbox" id="pref-show-info" ${s.showPersonalInfo !== false ? 'checked' : ''}>
                        <span class="toggle-switch-track"></span>
                    </label>
                </div>

                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box is-neutral">${icon('messageSquare', 'ico-md')}</div>
                        <div>
                            <h3>${esc(t('set_privacy_msg_label'))}</h3>
                            <p>${esc(t('set_privacy_msg_desc'))}</p>
                        </div>
                    </div>
                    <label class="toggle-switch" aria-label="${esc(t('set_privacy_msg_label'))}">
                        <input type="checkbox" id="pref-allow-msg" ${s.allowMessages !== false ? 'checked' : ''}>
                        <span class="toggle-switch-track"></span>
                    </label>
                </div>
            </div>
        </div>
    `;
    bindToggleGroup(
        panelRoot,
        ctx,
        [
            ['#pref-show-info', 'showPersonalInfo'],
            ['#pref-allow-msg', 'allowMessages'],
        ],
        ac.signal
    );
    return () => ac.abort();
}

export async function mountPreferencesPanel(panelRoot, ctx, initialData, onLocaleChanged) {
    const { get, api, toast } = ctx;
    const ac = new AbortController();
    const { signal } = ac;
    const s = initialData?.settings || (await get('/account/settings'));

    const currentTheme = s.theme === 'dark' || s.theme === 'light' ? s.theme : getTheme();
    const currentLocale = s.locale === 'en' || s.locale === 'vi' ? s.locale : getLocale();
    applyTheme(currentTheme);
    applyLocale(currentLocale);

    panelRoot.innerHTML = `
        <div class="account-panel">
            <h1>${esc(t('set_title'))}</h1>
            <p class="account-panel-lead">${esc(t('set_lead'))}</p>

            <h2 style="margin-top:0">${esc(t('set_appearance_title'))}</h2>
            <div class="security-list">
                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box">${icon(currentTheme === 'dark' ? 'moon' : 'sun', 'ico-md')}</div>
                        <div>
                            <h3>${esc(t('set_theme_label'))}</h3>
                            <p>${esc(t('set_theme_desc'))}</p>
                        </div>
                    </div>
                    <div class="settings-segment" role="group" aria-label="${esc(t('set_theme_label'))}">
                        <button type="button" class="settings-segment-btn${currentTheme === 'light' ? ' is-active' : ''}" data-theme-choice="light">
                            ${icon('sun', 'ico-xs')}<span>${esc(t('set_theme_light'))}</span>
                        </button>
                        <button type="button" class="settings-segment-btn${currentTheme === 'dark' ? ' is-active' : ''}" data-theme-choice="dark">
                            ${icon('moon', 'ico-xs')}<span>${esc(t('set_theme_dark'))}</span>
                        </button>
                    </div>
                </div>

                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box is-neutral">${icon('globe', 'ico-md')}</div>
                        <div>
                            <h3>${esc(t('set_lang_label'))}</h3>
                            <p>${esc(t('set_lang_desc'))}</p>
                        </div>
                    </div>
                    <div class="settings-segment" role="group" aria-label="${esc(t('set_lang_label'))}">
                        <button type="button" class="settings-segment-btn${currentLocale === 'vi' ? ' is-active' : ''}" data-locale-choice="vi">
                            <span>${esc(t('set_lang_vi'))}</span>
                        </button>
                        <button type="button" class="settings-segment-btn${currentLocale === 'en' ? ' is-active' : ''}" data-locale-choice="en">
                            <span>${esc(t('set_lang_en'))}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>

        <div class="account-panel">
            <h2 style="margin-top:0">${esc(t('notif_title'))}</h2>
            <p class="account-panel-lead">${esc(t('notif_lead'))}</p>
            <div class="security-list">
                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box">${icon('mail', 'ico-md')}</div>
                        <div>
                            <h3>${esc(t('set_notif_email'))}</h3>
                            <p>${esc(t('set_notif_email_desc'))}</p>
                        </div>
                    </div>
                    <label class="toggle-switch" aria-label="${esc(t('set_notif_email'))}">
                        <input type="checkbox" id="pref-email-enabled" ${s.email_enabled ? 'checked' : ''}>
                        <span class="toggle-switch-track"></span>
                    </label>
                </div>

                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box is-neutral">${icon('bell', 'ico-md')}</div>
                        <div>
                            <h3>${esc(t('set_notif_msg'))}</h3>
                            <p>${esc(t('set_notif_msg_desc'))}</p>
                        </div>
                    </div>
                    <label class="toggle-switch" aria-label="${esc(t('set_notif_msg'))}">
                        <input type="checkbox" id="pref-message-email" ${s.message_email ? 'checked' : ''}>
                        <span class="toggle-switch-track"></span>
                    </label>
                </div>

                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box is-neutral">${icon('fileText', 'ico-md')}</div>
                        <div>
                            <h3>${esc(t('set_notif_digest'))}</h3>
                            <p>${esc(t('set_notif_digest_desc'))}</p>
                        </div>
                    </div>
                    <label class="toggle-switch" aria-label="${esc(t('set_notif_digest'))}">
                        <input type="checkbox" id="pref-weekly-digest" ${s.weeklyDigest ? 'checked' : ''}>
                        <span class="toggle-switch-track"></span>
                    </label>
                </div>
            </div>
        </div>
    `;

    bindToggleGroup(
        panelRoot,
        ctx,
        [
            ['#pref-email-enabled', 'email_enabled'],
            ['#pref-message-email', 'message_email'],
            ['#pref-weekly-digest', 'weeklyDigest'],
        ],
        signal
    );

    panelRoot.addEventListener(
        'click',
        async (ev) => {
            const themeBtn = ev.target.closest('[data-theme-choice]');
            if (themeBtn) {
                const nextTheme = applyTheme(themeBtn.dataset.themeChoice);
                for (const b of panelRoot.querySelectorAll('[data-theme-choice]')) {
                    b.classList.toggle('is-active', b.dataset.themeChoice === nextTheme);
                }
                try {
                    const res = await api('/account/settings', 'PATCH', { theme: nextTheme });
                    writeSettingsCache(ctx.user?.id, { settings: res.data });
                    if (ctx.user) {
                        ctx.user = { ...ctx.user, theme: nextTheme };
                        setUser(ctx.user);
                    }
                    toast(nextTheme === 'dark' ? 'Đã bật giao diện tối.' : 'Đã bật giao diện sáng.');
                } catch (err) {
                    toast(err.message);
                }
                return;
            }

            const locBtn = ev.target.closest('[data-locale-choice]');
            if (locBtn) {
                const nextLocale = applyLocale(locBtn.dataset.localeChoice);
                try {
                    const res = await api('/account/settings', 'PATCH', { locale: nextLocale });
                    writeSettingsCache(ctx.user?.id, { settings: res.data });
                    if (ctx.user) {
                        ctx.user = { ...ctx.user, locale: nextLocale };
                        setUser(ctx.user);
                    }
                    header();
                    onLocaleChanged?.();
                    toast(nextLocale === 'en' ? 'Switched language to English.' : 'Đã chuyển sang Tiếng Việt.');
                } catch (err) {
                    toast(err.message);
                }
            }
        },
        { signal }
    );

    return () => ac.abort();
}

export async function mountSettingsWorkspace(root, ctx) {
    const ac = new AbortController();
    const { signal } = ac;
    syncPreferencesFromUser(ctx.user);

    let activeTab = resolveTabFromUrl();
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

    function syncSidebarLabels() {
        const map = {
            info: 'tab_info',
            security: 'tab_security',
            privacy: 'tab_privacy',
            settings: 'tab_settings',
        };
        for (const el of root.querySelectorAll('[data-settings-tab]')) {
            const tab = el.dataset.settingsTab;
            el.classList.toggle('is-active', tab === activeTab);
            const span = el.querySelector('span');
            if (span && map[tab]) span.textContent = t(map[tab]);
        }
        const sideHandle = root.querySelector('#account-sidebar-handle');
        if (sideHandle && ctx.user) {
            const handle = ctx.user.username ? `@${ctx.user.username}` : ctx.user.email || '';
            sideHandle.textContent = `${handle} · ${t('verified_badge')}`;
        }
        const logoutSpan = root.querySelector('[data-act="logout"] span');
        if (logoutSpan) logoutSpan.textContent = t('menu_logout');
    }

    function clearMountedTabs() {
        for (const entry of mountedTabs.values()) {
            entry.cleanup?.();
            entry.slot?.remove();
        }
        mountedTabs.clear();
    }

    async function ensureTabMounted(tab) {
        if (mountedTabs.has(tab)) {
            const entry = mountedTabs.get(tab);
            entry.slot.hidden = false;
            return;
        }
        const slot = document.createElement('div');
        slot.className = 'settings-tab-slot';
        slot.dataset.tab = tab;
        mainEl.appendChild(slot);
        const entry = { slot, cleanup: null };
        mountedTabs.set(tab, entry);

        if (tab === 'info') {
            entry.cleanup = await mountInfoPanel(slot, ctx, {
                me: snapshot.me,
                areas: snapshot.areas,
            });
        } else if (tab === 'security') {
            entry.cleanup = await mountSecurityPanel(slot, ctx, {
                settings: snapshot.settings,
                sessions: snapshot.sessions,
                mfa: snapshot.mfa,
                googleCfg: snapshot.googleCfg,
            });
        } else if (tab === 'privacy') {
            entry.cleanup = await mountPrivacyPanel(slot, ctx, { settings: snapshot.settings });
        } else {
            entry.cleanup = await mountPreferencesPanel(
                slot,
                ctx,
                { settings: snapshot.settings },
                () => {
                    syncSidebarLabels();
                    clearMountedTabs();
                    ensureTabMounted(activeTab);
                }
            );
        }
    }

    async function switchTab(nextTab, push = true) {
        const targetTab = VALID_TABS.has(nextTab) ? nextTab : 'info';
        if (push && targetTab !== activeTab) {
            history.pushState({}, '', `/settings?tab=${targetTab}`);
        }
        activeTab = targetTab;
        syncSidebarLabels();
        for (const [k, entry] of mountedTabs.entries()) {
            entry.slot.hidden = k !== activeTab;
        }
        await ensureTabMounted(activeTab);
    }

    async function revalidateInBackground() {
        try {
            const [me, settings, sessions, mfa, googleCfg, areas] = await Promise.all([
                ctx.get('/me'),
                ctx.get('/account/settings'),
                ctx.get('/account/sessions'),
                ctx.get('/account/mfa'),
                ctx.get('/account/google/config'),
                ctx.get('/areas').catch(() => []),
            ]);
            if (signal.aborted) return;
            snapshot = { me, settings, sessions, mfa, googleCfg, areas };
            setUser(me);
            ctx.user = me;
            writeSettingsCache(me.id, snapshot);

            for (const [tab, entry] of [...mountedTabs.entries()]) {
                if (tab === 'info' && entry.slot.dataset.editing === '1') continue;
                if (tab === activeTab && mountedTabs.size === 1 && !cached) continue;
                if (tab === activeTab && tab === 'security' && !entry.slot.querySelector('dialog[open]')) {
                    entry.cleanup?.();
                    entry.cleanup = await mountSecurityPanel(entry.slot, ctx, {
                        settings: snapshot.settings,
                        sessions: snapshot.sessions,
                        mfa: snapshot.mfa,
                    });
                    continue;
                }
                if (tab !== activeTab) {
                    entry.cleanup?.();
                    entry.slot.remove();
                    mountedTabs.delete(tab);
                }
            }
        } catch {}
    }

    if (workspace) {
        workspace.dataset.settingsWorkspace = '1';
        workspace.__switchSettingsTab = (tab, push = false) => switchTab(tab, push);
    }

    root.addEventListener(
        'click',
        (ev) => {
            const linkEl = ev.target.closest('[data-settings-tab]');
            if (!linkEl || ev.ctrlKey || ev.metaKey || ev.button !== 0) return;
            ev.preventDefault();
            const nextTab = linkEl.dataset.settingsTab;
            if (nextTab === activeTab) return;
            switchTab(nextTab, true);
        },
        { signal }
    );

    if (snapshot.settings && snapshot.areas && snapshot.me) {
        await ensureTabMounted(activeTab);
        revalidateInBackground();
    } else {
        const [me, settings, sessions, mfa, googleCfg, areas] = await Promise.all([
            ctx.get('/me'),
            ctx.get('/account/settings'),
            ctx.get('/account/sessions'),
            ctx.get('/account/mfa'),
            ctx.get('/account/google/config'),
            ctx.get('/areas').catch(() => []),
        ]);
        if (signal.aborted) return () => {};
        snapshot = { me, settings, sessions, mfa, googleCfg, areas };
        setUser(me);
        ctx.user = me;
        writeSettingsCache(me.id, snapshot);
        await ensureTabMounted(activeTab);
    }

    return () => {
        ac.abort();
        clearMountedTabs();
    };
}
