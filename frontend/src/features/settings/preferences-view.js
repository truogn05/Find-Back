import { esc } from '../../components/ui.js';
import { icon } from '../../components/icons.js';
import { setUser } from '../../services/api.js';
import { header } from '../../layouts/header.js';
import { applyLocale, applyTheme, getLocale, getTheme, t, writeSettingsCache } from '../../utils/preferences.js';

export function bindToggleGroup(panelRoot, ctx, toggles, signal) {
    for (const [sel, key] of toggles) {
        const el = panelRoot.querySelector(sel);
        el?.addEventListener('change', async () => {
            try {
                const res = await ctx.api('/account/settings', 'PATCH', { [key]: el.checked });
                writeSettingsCache(ctx.user?.id, { settings: res.data });
                ctx.toast('Đã lưu cài đặt.');
            } catch (err) {
                el.checked = !el.checked;
                ctx.toast(err.message);
            }
        }, { signal });
    }
}

export async function mountPrivacyPanel(panelRoot, ctx, initialData) {
    const ac = new AbortController();
    const s = initialData?.settings || (await ctx.get('/account/settings'));
    panelRoot.innerHTML = `<div class="account-panel">
        <h1>${esc(t('priv_title'))}</h1>
        <p class="account-panel-lead">${esc(t('priv_lead'))}</p>
        <div class="security-list">
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box">${icon('eye', 'ico-md')}</div>
                    <div><h3>${esc(t('set_privacy_info_label'))}</h3><p>${esc(t('set_privacy_info_desc'))}</p></div>
                </div>
                <label class="toggle-switch" aria-label="${esc(t('set_privacy_info_label'))}">
                    <input type="checkbox" id="pref-show-info" ${s.showPersonalInfo !== false ? 'checked' : ''}><span class="toggle-switch-track"></span>
                </label>
            </div>
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box is-neutral">${icon('messageSquare', 'ico-md')}</div>
                    <div><h3>${esc(t('set_privacy_msg_label'))}</h3><p>${esc(t('set_privacy_msg_desc'))}</p></div>
                </div>
                <label class="toggle-switch" aria-label="${esc(t('set_privacy_msg_label'))}">
                    <input type="checkbox" id="pref-allow-msg" ${s.allowMessages !== false ? 'checked' : ''}><span class="toggle-switch-track"></span>
                </label>
            </div>
        </div>
    </div>`;
    bindToggleGroup(panelRoot, ctx, [['#pref-show-info', 'showPersonalInfo'], ['#pref-allow-msg', 'allowMessages']], ac.signal);
    return () => ac.abort();
}

function renderPreferencesHtml(s, currentTheme, currentLocale) {
    const activeCls = (cond) => (cond ? ' is-active' : '');
    return `<div class="account-panel">
        <h1>${esc(t('set_title'))}</h1>
        <p class="account-panel-lead">${esc(t('set_lead'))}</p>
        <h2 class="info-panel-title">${esc(t('set_appearance_title'))}</h2>
        <div class="security-list">
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box">${icon(currentTheme === 'dark' ? 'moon' : 'sun', 'ico-md')}</div>
                    <div><h3>${esc(t('set_theme_label'))}</h3><p>${esc(t('set_theme_desc'))}</p></div>
                </div>
                <div class="settings-segment" role="group" aria-label="${esc(t('set_theme_label'))}">
                    <button type="button" class="settings-segment-btn${activeCls(currentTheme === 'light')}" data-theme-choice="light">${icon('sun', 'ico-xs')}<span>${esc(t('set_theme_light'))}</span></button>
                    <button type="button" class="settings-segment-btn${activeCls(currentTheme === 'dark')}" data-theme-choice="dark">${icon('moon', 'ico-xs')}<span>${esc(t('set_theme_dark'))}</span></button>
                </div>
            </div>
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box is-neutral">${icon('globe', 'ico-md')}</div>
                    <div><h3>${esc(t('set_lang_label'))}</h3><p>${esc(t('set_lang_desc'))}</p></div>
                </div>
                <div class="settings-segment" role="group" aria-label="${esc(t('set_lang_label'))}">
                    <button type="button" class="settings-segment-btn${activeCls(currentLocale === 'vi')}" data-locale-choice="vi"><span>${esc(t('set_lang_vi'))}</span></button>
                    <button type="button" class="settings-segment-btn${activeCls(currentLocale === 'en')}" data-locale-choice="en"><span>${esc(t('set_lang_en'))}</span></button>
                </div>
            </div>
        </div>
    </div>
    <div class="account-panel">
        <h2 class="info-panel-title">${esc(t('notif_title'))}</h2>
        <p class="account-panel-lead">${esc(t('notif_lead'))}</p>
        <div class="security-list">
            <div class="security-row">
                <div class="security-row-left"><div class="security-icon-box">${icon('mail', 'ico-md')}</div><div><h3>${esc(t('set_notif_email'))}</h3><p>${esc(t('set_notif_email_desc'))}</p></div></div>
                <label class="toggle-switch" aria-label="${esc(t('set_notif_email'))}"><input type="checkbox" id="pref-email-enabled" ${s.email_enabled ? 'checked' : ''}><span class="toggle-switch-track"></span></label>
            </div>
            <div class="security-row">
                <div class="security-row-left"><div class="security-icon-box is-neutral">${icon('bell', 'ico-md')}</div><div><h3>${esc(t('set_notif_msg'))}</h3><p>${esc(t('set_notif_msg_desc'))}</p></div></div>
                <label class="toggle-switch" aria-label="${esc(t('set_notif_msg'))}"><input type="checkbox" id="pref-message-email" ${s.message_email ? 'checked' : ''}><span class="toggle-switch-track"></span></label>
            </div>
            <div class="security-row">
                <div class="security-row-left"><div class="security-icon-box is-neutral">${icon('fileText', 'ico-md')}</div><div><h3>${esc(t('set_notif_digest'))}</h3><p>${esc(t('set_notif_digest_desc'))}</p></div></div>
                <label class="toggle-switch" aria-label="${esc(t('set_notif_digest'))}"><input type="checkbox" id="pref-weekly-digest" ${s.weeklyDigest ? 'checked' : ''}><span class="toggle-switch-track"></span></label>
            </div>
        </div>
    </div>`;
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

    panelRoot.innerHTML = renderPreferencesHtml(s, currentTheme, currentLocale);
    bindToggleGroup(panelRoot, ctx, [['#pref-email-enabled', 'email_enabled'], ['#pref-message-email', 'message_email'], ['#pref-weekly-digest', 'weeklyDigest']], signal);

    panelRoot.addEventListener('click', async (ev) => {
        const themeBtn = ev.target.closest('[data-theme-choice]');
        if (themeBtn) {
            const nextTheme = applyTheme(themeBtn.dataset.themeChoice);
            for (const b of panelRoot.querySelectorAll('[data-theme-choice]')) b.classList.toggle('is-active', b.dataset.themeChoice === nextTheme);
            try {
                const res = await api('/account/settings', 'PATCH', { theme: nextTheme });
                writeSettingsCache(ctx.user?.id, { settings: res.data });
                if (ctx.user) { ctx.user = { ...ctx.user, theme: nextTheme }; setUser(ctx.user); }
                toast(nextTheme === 'dark' ? 'Đã bật giao diện tối.' : 'Đã bật giao diện sáng.');
            } catch (err) { toast(err.message); }
            return;
        }
        const locBtn = ev.target.closest('[data-locale-choice]');
        if (locBtn) {
            const nextLocale = applyLocale(locBtn.dataset.localeChoice);
            try {
                const res = await api('/account/settings', 'PATCH', { locale: nextLocale });
                writeSettingsCache(ctx.user?.id, { settings: res.data });
                if (ctx.user) { ctx.user = { ...ctx.user, locale: nextLocale }; setUser(ctx.user); }
                header();
                onLocaleChanged?.();
                toast(nextLocale === 'en' ? 'Switched language to English.' : 'Đã chuyển sang Tiếng Việt.');
            } catch (err) { toast(err.message); }
        }
    }, { signal });
    return () => ac.abort();
}
