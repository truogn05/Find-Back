import { $, app } from '../utils/dom.js';
import { fm } from '../components/ui.js';
import { icon } from '../components/icons.js';
import { api, post, setUser } from '../services/api.js';
import { toast } from '../components/toast.js';
import { nav, render } from './router.js';
import { viewState } from '../stores/view-state.js';
import { t } from '../utils/preferences.js';
import { chat } from '../features/claims/pages.js';
import {
    handleRegisterSubmit,
    handleRegisterCompleteSubmit,
    handleLoginSubmit,
    handleOnboardingSubmit,
} from './handlers/auth-forms.js';
import { handlePostOrImageSearch } from './handlers/post-forms.js';
import { dispatchDataAction } from './handlers/claim-actions.js';

app.addEventListener('click', (event) => {
    const sidebarBtn = event.target.closest('[data-toggle-sidebar]');
    if (sidebarBtn) {
        const target = app.querySelector(sidebarBtn.dataset.toggleSidebar);
        if (!target) return;
        const isOpen = target.classList.toggle('is-mobile-open');
        sidebarBtn.setAttribute('aria-expanded', String(isOpen));
        return;
    }
    const navItem = event.target.closest('#account-sidebar .account-nav-item');
    if (navItem) {
        const sidebar = app.querySelector('#account-sidebar');
        if (sidebar?.classList.contains('is-mobile-open')) {
            sidebar.classList.remove('is-mobile-open');
            const btn = app.querySelector('[data-toggle-sidebar="#account-sidebar"]');
            btn?.setAttribute('aria-expanded', 'false');
        }
        if (navItem.hasAttribute('data-settings-tab')) {
            const labelEl = app.querySelector('.account-sidebar-toggle-text small');
            const text = navItem.querySelector('span')?.textContent?.trim();
            if (labelEl && text) labelEl.textContent = text;
        }
    }
    const toggle = event.target.closest('[data-toggle-pw]');
    if (toggle) {
        const input = document.getElementById(toggle.dataset.togglePw);
        if (!input) return;
        const visible = input.type === 'password';
        input.type = visible ? 'text' : 'password';
        toggle.setAttribute('aria-pressed', String(visible));
        toggle.setAttribute('aria-label', visible ? t('common.hidePassword') : t('common.showPassword'));
        toggle.innerHTML = icon(visible ? 'eye' : 'eyeOff', 'ico-sm', '1.9');
        return;
    }
    const button = event.target.closest('[data-password-toggle]');
    if (!button) return;
    const input = button.previousElementSibling;
    const visible = input.type === 'password';
    input.type = visible ? 'text' : 'password';
    button.textContent = visible ? t('common.hide') : t('common.show');
    button.setAttribute('aria-pressed', String(visible));
    button.setAttribute('aria-label', visible ? t('common.hidePassword') : t('common.showPassword'));
});

app.addEventListener('change', (e) => {
    if (e.target.name !== 'images' || !$('#previews')) return;
    $('#previews').innerHTML = '';
    for (const f of [...e.target.files].slice(0, 3)) {
        const el = document.createElement('img');
        const u = URL.createObjectURL(f);
        viewState.urls.push(u);
        el.src = u;
        el.alt = f.name;
        $('#previews').append(el);
    }
});

async function dispatchFormSubmit(f, a, b) {
    if (a === 'filter') {
        const qs = new URLSearchParams(Object.entries(b).filter(([, v]) => v));
        return nav(location.pathname + '?' + qs);
    }
    if (a === 'register') return handleRegisterSubmit(f, b);
    if (a === 'register-complete') return handleRegisterCompleteSubmit(f, b);
    if (a === 'login') return handleLoginSubmit(f, b);
    if (a === 'onboarding') return handleOnboardingSubmit(f, b);
    if (a === 'profile') {
        setUser((await api('/me', 'PATCH', b)).data);
        toast(t('common.savedToast'));
        return render();
    }
    if (a === 'post' || a === 'image-search') return handlePostOrImageSearch(f, a, b);
    if (a === 'claim') {
        const r = await post('/claims', { ...b, foundPostId: f.dataset.id });
        toast(t('actions.claimSent'));
        return nav('/claims/' + r.id);
    }
    if (a === 'message') {
        await post('/claims/' + f.dataset.id + '/messages', {
            body: b.body,
            clientMsgId: crypto.randomUUID(),
        });
        f.reset();
        $('#chat').innerHTML = await chat(f.dataset.id);
        $('#chat').scrollTop = $('#chat').scrollHeight;
    }
}

app.addEventListener('submit', async (e) => {
    const f = e.target.closest('[data-form]');
    if (!f) return;
    e.preventDefault();
    const submit = f.querySelector('button:not([type=button])');
    if (submit?.disabled) return;
    if (submit) {
        submit.disabled = true;
        submit.dataset.busy = 'true';
    }
    const error = f.querySelector('.account-error');
    if (error) error.hidden = true;
    try {
        await dispatchFormSubmit(f, f.dataset.form, fm(f));
    } catch (err) {
        if (f.dataset.form === 'login' && err.code === 'MFA_REQUIRED') {
            const box = f.querySelector('#legacy-mfa');
            box.hidden = false;
            f.elements.mfaCode.disabled = false;
            f.elements.mfaCode.focus();
        }
        if (error) {
            error.textContent = err.message;
            error.hidden = false;
        } else toast(err.message);
        if ($('#ai-progress') && f.dataset.form === 'image-search') {
            $('#ai-progress').textContent = err.message;
        }
    } finally {
        if (submit) {
            delete submit.dataset.busy;
            submit.disabled = false;
        }
    }
});

document.addEventListener('click', async (e) => {
    const navPageBtn = e.target.closest('[data-nav-page]');
    if (navPageBtn && !navPageBtn.disabled) {
        const nextPage = Math.max(1, Math.floor(Number(navPageBtn.dataset.navPage) || 1));
        const q = new URLSearchParams(location.search);
        if (nextPage > 1) q.set('page', String(nextPage));
        else q.delete('page');
        q.delete('cursor');
        return nav(location.pathname + (q.toString() ? '?' + q.toString() : ''));
    }
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    el.disabled = true;
    try {
        await dispatchDataAction(el);
    } catch (err) {
        toast(err.message);
    } finally {
        el.disabled = false;
    }
});
