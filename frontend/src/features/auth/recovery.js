import { handle, click } from '../../components/panel-events.js';
import { esc, link } from '../../components/ui.js';
import { t } from '../../utils/preferences.js';
import { accountFrame, passwordField } from './login-page.js';

function renderForgotMarkup() {
    return accountFrame(
        `<h1>${esc(t('auth.forgotTitle'))}</h1>
        <p class="account-description">${esc(t('auth.forgotSub'))}</p>
        <div class="settings-segment recover-segment" role="tablist">
            <button type="button" class="settings-segment-btn recover-segment-btn is-active" data-recover-mode="primary">${esc(t('auth.recoverPrimary'))}</button>
            <button type="button" class="settings-segment-btn recover-segment-btn" data-recover-mode="backup">${esc(t('auth.recoverBackup'))}</button>
        </div>
        <form class="account-form" id="forgot-primary-form">
            <label>${esc(t('auth.accountEmailLabel'))}<input name="email" type="email" required maxlength="254" autocomplete="email" placeholder="name@example.com"></label>
            <button type="submit" class="primary account-submit">${esc(t('auth.sendResetLink'))}</button>
        </form>
        <form class="account-form" id="forgot-backup-form" hidden>
            <label>${esc(t('auth.recoveryEmailLabel'))}
                <div class="recovery-inline-row recovery-inline-row--spaced">
                    <input id="forgot-rec-email" name="recoveryEmail" type="email" required maxlength="254" placeholder="backup@example.com" class="recovery-inline-input">
                    <button type="button" class="secondary" id="forgot-send-rec-otp">${esc(t('auth.sendOtpShort'))}</button>
                </div>
            </label>
            <p class="auth-hint" id="forgot-rec-hint" hidden></p>
            <label>${esc(t('auth.otp6Label'))}<input name="otp" inputmode="numeric" pattern="\\d{6}" maxlength="6" required placeholder="${esc(t('auth.otp6Ph'))}"></label>
            ${passwordField('password', esc(t('auth.newPwLabel')), 'new-password', 8, t('auth.newPwLabel'))}
            ${passwordField('confirmPassword', esc(t('auth.confirmNewPwLabel')), 'new-password', 8, t('auth.confirmNewPwLabel'))}
            <button type="submit" class="primary account-submit">${esc(t('auth.changeNewPwBtn'))}</button>
        </form>
        <p class="account-switch">${link('/login', t('auth.backToLogin'))}</p>`,
        'login'
    );
}

function bindForgotInteractions(root, ctx) {
    const { post, toast, nav } = ctx;
    const primaryForm = root.querySelector('#forgot-primary-form');
    const backupForm = root.querySelector('#forgot-backup-form');
    const sendRecOtpBtn = root.querySelector('#forgot-send-rec-otp');
    const recEmailInput = root.querySelector('#forgot-rec-email');
    const recHint = root.querySelector('#forgot-rec-hint');

    root.addEventListener('click', (ev) => {
        const modeBtn = ev.target.closest('[data-recover-mode]');
        if (!modeBtn) return;
        const isBackup = modeBtn.dataset.recoverMode === 'backup';
        for (const b of root.querySelectorAll('[data-recover-mode]')) {
            b.classList.toggle('is-active', b === modeBtn);
        }
        if (primaryForm) primaryForm.hidden = isBackup;
        if (backupForm) backupForm.hidden = !isBackup;
    });

    sendRecOtpBtn?.addEventListener('click', async () => {
        const email = (recEmailInput?.value || '').trim().toLowerCase();
        if (!email || !/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) {
            toast(t('auth.recoveryEmailInvalid'));
            recEmailInput?.focus();
            return;
        }
        sendRecOtpBtn.disabled = true;
        try {
            const res = await post('/account/password/recovery-otp', { recoveryEmail: email });
            if (recHint) {
                recHint.hidden = false;
                recHint.className = 'auth-hint is-success';
                recHint.textContent = res.devCode
                    ? t('auth.otpDevCode', { code: res.devCode })
                    : t('auth.recoveryOtpSent', { email });
            }
            toast(t('auth.recoveryOtpRequested'));
        } catch (err) {
            toast(err.message);
        } finally {
            sendRecOtpBtn.disabled = false;
        }
    });

    handle(root, ctx, async (f, b) => {
        if (f.id === 'forgot-backup-form') {
            if (b.password !== b.confirmPassword) throw Error(t('auth.pwMismatch'));
            await post('/account/password/recovery-reset', b);
            toast(t('auth.pwChangedRelogin'));
            nav('/login', true);
            return;
        }
        await post('/account/password/request', b);
        f.innerHTML = `<p role="status">${esc(t('auth.resetLinkSent'))}</p>`;
    });
}

function mountVerifyEmail(root, ctx, code) {
    const { post, toast, nav } = ctx;
    root.innerHTML = accountFrame(
        `<h1>${esc(t('auth.verifyEmailTitle'))}</h1><p>${esc(t('auth.verifyEmailSub'))}</p><button data-v2="verify" class="primary">${esc(t('auth.verifyEmailBtn'))}</button>`
    );
    click(root, ctx, async () => {
        await post('/account/verify', { token: code });
        toast(t('auth.emailVerifiedToast'));
        nav('/settings?tab=security');
    });
}

function mountResetPassword(root, ctx, code) {
    const { post, toast, nav } = ctx;
    root.innerHTML = accountFrame(
        `<h1>${esc(t('auth.resetTitle'))}</h1><p class="account-description">${esc(t('auth.resetSub'))}</p>
        <form class="account-form">${passwordField('password', esc(t('auth.newPwLabel')), 'new-password', 8, t('auth.newPwLabel')) + passwordField('confirmPassword', esc(t('auth.confirmPwLabel')), 'new-password', 8, t('auth.confirmPwLabel'))}<button type="submit" class="primary account-submit">${esc(t('auth.saveNewPwBtn'))}</button></form><p class="account-switch">${link('/login', t('auth.backToLogin'))}</p>`,
        'login'
    );
    handle(root, ctx, async (_f, b) => {
        if (b.password !== b.confirmPassword) throw Error(t('auth.pwMismatch'));
        await post('/account/password/reset', {
            password: b.password,
            confirmPassword: b.confirmPassword,
            token: code,
        });
        toast(t('auth.pwChangedRelogin'));
        nav('/login', true);
    });
}

export async function recover(root, ctx, path) {
    const code = location.hash.slice(1);
    if (path === '/verify-email') {
        mountVerifyEmail(root, ctx, code);
        return;
    }
    if (path !== '/forgot-password') {
        mountResetPassword(root, ctx, code);
        return;
    }
    root.innerHTML = renderForgotMarkup();
    bindForgotInteractions(root, ctx);
}
