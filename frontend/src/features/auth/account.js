import { accountShell } from '../../components/account-shell.js';
import { t } from '../../utils/preferences.js';
import { renderSecurityPanelHtml } from './security/panel-view.js';
import { wirePasswordModals } from './security/password-modal.js';
import { wireRecoveryEmails } from './security/recovery-emails.js';
import { wireDeleteDialog } from './security/delete-modal.js';
import { wireSecurityHandlers } from './security/handlers.js';

export async function mountSecurityPanel(panelRoot, ctx, initialData = null) {
    const { get, post, api, toast } = ctx;
    const ac = new AbortController();
    const { signal } = ac;
    const timers = new Set();
    const trackTimer = (id) => (timers.add(id), id);

    const [s, sessions, mfa] = initialData?.settings
        ? [initialData.settings, initialData.sessions || [], initialData.mfa || { enabled: false }]
        : await Promise.all([
              get('/account/settings'),
              get('/account/sessions'),
              get('/account/mfa'),
          ]);

    let recoveryEmails = Array.isArray(s.recoveryEmails) ? [...s.recoveryEmails] : [];
    const hasPassword = s.hasPassword !== false;
    const pwActionLabel = hasPassword ? t('settings.secChangePwBtn') : t('settings.secSetupPwBtn');

    panelRoot.innerHTML = renderSecurityPanelHtml({
        s,
        sessions,
        mfa,
        recoveryEmails,
        userEmail: ctx.user?.email,
        hasPassword,
        pwActionLabel,
    });

    const pwApi = wirePasswordModals(panelRoot, {
        post,
        toast,
        userEmail: ctx.user?.email,
        getRecoveryEmails: () => recoveryEmails,
        signal,
        trackTimer,
    });
    const recApi = wireRecoveryEmails(panelRoot, {
        ctx,
        api,
        post,
        toast,
        s,
        getRecoveryEmails: () => recoveryEmails,
        setRecoveryEmails: (next) => (recoveryEmails = next),
        syncForgotOptions: pwApi.syncForgotOptions,
        signal,
        trackTimer,
    });
    const delApi = wireDeleteDialog(panelRoot, { signal, timers, trackTimer });

    wireSecurityHandlers(panelRoot, {
        ctx,
        s,
        sessions,
        mfa,
        hasPassword,
        pwApi,
        recApi,
        delApi,
        setRecoveryEmails: (next) => (recoveryEmails = next),
        getRecoveryEmails: () => recoveryEmails,
        remount: (nextData) => mountSecurityPanel(panelRoot, ctx, nextData),
        signal,
    });

    return () => {
        ac.abort();
        for (const id of timers) clearInterval(id);
        timers.clear();
    };
}

export async function account(root, ctx) {
    root.innerHTML = accountShell('security', ctx.user, `<div class="loading">${t('common.loading')}</div>`);
    const main = root.querySelector('.account-workspace-main');
    return mountSecurityPanel(main, ctx);
}
