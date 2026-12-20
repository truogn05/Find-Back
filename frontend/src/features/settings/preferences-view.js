import { esc } from '../../components/ui.js';
import { icon } from '../../components/icons.js';
import { setUser } from '../../services/api.js';
import { header } from '../../layouts/header.js';
import {
    applyTheme,
    getLocale,
    getTheme,
    loadLocale,
    t,
    writeSettingsCache,
} from '../../utils/preferences.js';

let localeActionSeq = 0;

export function bindToggleGroup(panelRoot, ctx, toggles, signal, onSettingsUpdated) {
    for (const [sel, key] of toggles) {
        const el = panelRoot.querySelector(sel);
        el?.addEventListener(
            'change',
            async () => {
                try {
                    const res = await ctx.api('/account/settings', 'PATCH', { [key]: el.checked });
                    writeSettingsCache(ctx.user?.id, { settings: res.data });
                    onSettingsUpdated?.(res.data);
                    ctx.toast(t('settings.savedToast'));
                } catch (err) {
                    el.checked = !el.checked;
                    ctx.toast(err.message || t('settings.saveError'));
                }
            },
            { signal }
        );
    }
}

export async function mountPrivacyPanel(panelRoot, ctx, initialData, onSettingsUpdated) {
    const ac = new AbortController();
    const s = initialData?.settings || (await ctx.get('/account/settings'));
    panelRoot.innerHTML = `<div class="account-panel">
        <h1>${esc(t('settings.privacyTitle'))}</h1>
        <p class="account-panel-lead">${esc(t('settings.privacyLead'))}</p>
        <div class="security-list">
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box">${icon('eye', 'ico-md')}</div>
                    <div><h3>${esc(t('settings.privacyInfoLabel'))}</h3><p>${esc(t('settings.privacyInfoDesc'))}</p></div>
                </div>
                <label class="toggle-switch" aria-label="${esc(t('settings.privacyInfoLabel'))}">
                    <input type="checkbox" id="pref-show-info" ${s.showPersonalInfo !== false ? 'checked' : ''}><span class="toggle-switch-track"></span>
                </label>
            </div>
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box is-neutral">${icon('messageSquare', 'ico-md')}</div>
                    <div><h3>${esc(t('settings.privacyMsgLabel'))}</h3><p>${esc(t('settings.privacyMsgDesc'))}</p></div>
                </div>
                <label class="toggle-switch" aria-label="${esc(t('settings.privacyMsgLabel'))}">
                    <input type="checkbox" id="pref-allow-msg" ${s.allowMessages !== false ? 'checked' : ''}><span class="toggle-switch-track"></span>
                </label>
            </div>
        </div>
    </div>`;
    bindToggleGroup(
        panelRoot,
        ctx,
        [['#pref-show-info', 'showPersonalInfo'], ['#pref-allow-msg', 'allowMessages']],
        ac.signal,
        onSettingsUpdated
    );
    return () => ac.abort();
}

function renderPreferencesHtml(s, currentTheme, currentLocale) {
    const activeCls = (cond) => (cond ? ' is-active' : '');
    return `<div class="account-panel">
        <h1>${esc(t('settings.title'))}</h1>
        <p class="account-panel-lead">${esc(t('settings.lead'))}</p>
        <h2 class="info-panel-title">${esc(t('settings.appearanceTitle'))}</h2>
        <div class="security-list">
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box">${icon(currentTheme === 'dark' ? 'moon' : 'sun', 'ico-md')}</div>
                    <div><h3>${esc(t('settings.themeLabel'))}</h3><p>${esc(t('settings.themeDesc'))}</p></div>
                </div>
                <div class="settings-segment" role="group" aria-label="${esc(t('settings.themeLabel'))}">
                    <button type="button" class="settings-segment-btn${activeCls(currentTheme === 'light')}" data-theme-choice="light">${icon('sun', 'ico-xs')}<span>${esc(t('settings.themeLight'))}</span></button>
                    <button type="button" class="settings-segment-btn${activeCls(currentTheme === 'dark')}" data-theme-choice="dark">${icon('moon', 'ico-xs')}<span>${esc(t('settings.themeDark'))}</span></button>
                </div>
            </div>
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box is-neutral">${icon('globe', 'ico-md')}</div>
                    <div><h3>${esc(t('settings.language'))}</h3><p>${esc(t('settings.langDesc'))}</p></div>
                </div>
                <div class="settings-segment" role="group" aria-label="${esc(t('settings.language'))}">
                    <button type="button" class="settings-segment-btn${activeCls(currentLocale === 'vi')}" data-locale-choice="vi"><span>${esc(t('settings.langVi'))}</span></button>
                    <button type="button" class="settings-segment-btn${activeCls(currentLocale === 'en')}" data-locale-choice="en"><span>${esc(t('settings.langEn'))}</span></button>
                </div>
            </div>
        </div>
    </div>
    <div class="account-panel">
        <h2 class="info-panel-title">${esc(t('settings.notifTitle'))}</h2>
        <p class="account-panel-lead">${esc(t('settings.notifLead'))}</p>
        <div class="security-list">
            <div class="security-row">
                <div class="security-row-left"><div class="security-icon-box">${icon('mail', 'ico-md')}</div><div><h3>${esc(t('settings.notifEmail'))}</h3><p>${esc(t('settings.notifEmailDesc'))}</p></div></div>
                <label class="toggle-switch" aria-label="${esc(t('settings.notifEmail'))}"><input type="checkbox" id="pref-email-enabled" ${s.email_enabled ? 'checked' : ''}><span class="toggle-switch-track"></span></label>
            </div>
            <div class="security-row">
                <div class="security-row-left"><div class="security-icon-box is-neutral">${icon('bell', 'ico-md')}</div><div><h3>${esc(t('settings.notifMsg'))}</h3><p>${esc(t('settings.notifMsgDesc'))}</p></div></div>
                <label class="toggle-switch" aria-label="${esc(t('settings.notifMsg'))}"><input type="checkbox" id="pref-message-email" ${s.message_email ? 'checked' : ''}><span class="toggle-switch-track"></span></label>
            </div>
            <div class="security-row">
                <div class="security-row-left"><div class="security-icon-box is-neutral">${icon('fileText', 'ico-md')}</div><div><h3>${esc(t('settings.notifDigest'))}</h3><p>${esc(t('settings.notifDigestDesc'))}</p></div></div>
                <label class="toggle-switch" aria-label="${esc(t('settings.notifDigest'))}"><input type="checkbox" id="pref-weekly-digest" ${s.weeklyDigest ? 'checked' : ''}><span class="toggle-switch-track"></span></label>
            </div>
        </div>
    </div>`;
}

function setSegmentActive(panelRoot, attr, val) {
    for (const b of panelRoot.querySelectorAll(`[${attr}]`)) {
        b.classList.toggle('is-active', b.getAttribute(attr) === val);
    }
}

async function handleThemeChoice(panelRoot, ctx, nextTheme, onSettingsUpdated) {
    const prevTheme = getTheme();
    applyTheme(nextTheme);
    setSegmentActive(panelRoot, 'data-theme-choice', nextTheme);
    try {
        const res = await ctx.api('/account/settings', 'PATCH', { theme: nextTheme });
        writeSettingsCache(ctx.user?.id, { settings: res.data });
        if (ctx.user) { ctx.user = { ...ctx.user, theme: nextTheme }; setUser(ctx.user); }
        onSettingsUpdated?.(res.data);
        ctx.toast(t(nextTheme === 'dark' ? 'settings.themeDarkToast' : 'settings.themeLightToast'));
    } catch (err) {
        applyTheme(prevTheme);
        setSegmentActive(panelRoot, 'data-theme-choice', prevTheme);
        ctx.toast(err.message || t('settings.saveError'));
    }
}

async function handleLocaleChoice(panelRoot, ctx, target, onLocaleChanged) {
    const prevLocale = getLocale();
    const prevScrollY = window.scrollY;
    const seq = ++localeActionSeq;
    let loaded;
    try {
        loaded = await loadLocale(target);
    } catch {
        if (seq === localeActionSeq) ctx.toast(t('settings.localeLoadError'));
        return;
    }
    if (loaded.stale || seq !== localeActionSeq) return;
    setSegmentActive(panelRoot, 'data-locale-choice', loaded.locale);
    try {
        const res = await ctx.api('/account/settings', 'PATCH', { locale: loaded.locale });
        if (seq !== localeActionSeq) return;
        writeSettingsCache(ctx.user?.id, { settings: res.data });
        if (ctx.user) { ctx.user = { ...ctx.user, locale: loaded.locale }; setUser(ctx.user); }
        header();
        await onLocaleChanged?.(res.data, prevScrollY);
        ctx.toast(t('settings.localeSwitched'));
    } catch (err) {
        if (seq !== localeActionSeq) return;
        await loadLocale(prevLocale).catch(() => {});
        setSegmentActive(panelRoot, 'data-locale-choice', prevLocale);
        ctx.toast(err.message || t('settings.saveError'));
    }
}

export async function mountPreferencesPanel(panelRoot, ctx, initialData, onLocaleChanged, onSettingsUpdated) {
    const ac = new AbortController();
    const { signal } = ac;
    const s = initialData?.settings || (await ctx.get('/account/settings'));
    const currentTheme = s.theme === 'dark' || s.theme === 'light' ? s.theme : getTheme();
    const currentLocale = getLocale();
    applyTheme(currentTheme);

    panelRoot.innerHTML = renderPreferencesHtml(s, currentTheme, currentLocale);
    bindToggleGroup(
        panelRoot,
        ctx,
        [['#pref-email-enabled', 'email_enabled'], ['#pref-message-email', 'message_email'], ['#pref-weekly-digest', 'weeklyDigest']],
        signal,
        onSettingsUpdated
    );

    panelRoot.addEventListener(
        'click',
        (ev) => {
            const themeBtn = ev.target.closest('[data-theme-choice]');
            if (themeBtn) return handleThemeChoice(panelRoot, ctx, themeBtn.dataset.themeChoice, onSettingsUpdated);
            const locBtn = ev.target.closest('[data-locale-choice]');
            if (locBtn) return handleLocaleChoice(panelRoot, ctx, locBtn.dataset.localeChoice, onLocaleChanged);
        },
        { signal }
    );
    return () => ac.abort();
}
