import { home } from '../../pages/home.js';
import { listPosts } from '../../features/posts/list.js';
import { auth, onboarding, registerComplete } from '../../features/auth/login-page.js';
import { getPendingRegistration } from '../../features/auth/registration-state.js';
import { detail } from '../../features/posts/detail.js';
import { publicProfile } from '../../features/users/public-profile.js';
import { postForm } from '../../features/posts/form.js';
import { matches } from '../../features/matching/pages.js';
import { advancedSearchPage } from '../../features/matching/advanced-search.js';
import { claimDetail } from '../../features/claims/pages.js';
import { notifications } from '../../features/notifications/page.js';
import { adminHome, adminList, caseDetail } from '../../features/admin/pages.js';
import { toast } from '../../components/toast.js';
import { t } from '../../utils/preferences.js';

export async function resolveCoreRoute(p, { signal, user, requireUser, nav }) {
    let m;
    if (p === '/') return { html: await home({ signal }) };
    if (p === '/posts') return { html: await listPosts('public', { signal }) };
    if (p === '/posts/search') return { html: await advancedSearchPage({ signal }) };
    if (p === '/login' || p === '/register') return { html: auth(p === '/register') };
    if (p === '/register/complete') {
        const pendingReg = getPendingRegistration();
        if (!pendingReg?.email || !pendingReg?.registrationToken) {
            toast(t('postFormMsg.verifyEmailFirst'));
            nav('/register', true);
            return { handled: true };
        }
        return { html: registerComplete(pendingReg.email) };
    }
    if (p === '/onboarding') return requireUser() ? { html: onboarding(user) } : { handled: true };
    if (p === '/new') return requireUser() ? { html: await postForm() } : { handled: true };
    if ((m = p.match(/^\/posts\/([^/]+)\/edit$/))) {
        return requireUser() ? { html: await postForm(m[1]) } : { handled: true };
    }
    if ((m = p.match(/^\/posts\/([^/]+)$/))) {
        return { html: await detail(m[1], { signal }), detailPid: m[1] };
    }
    if (p === '/profile') {
        return requireUser()
            ? { html: await publicProfile('me', { signal }), profileUid: 'me' }
            : { handled: true };
    }
    if ((m = p.match(/^\/users\/([^/]+)$/))) {
        return { html: await publicProfile(m[1], { signal }), profileUid: m[1] };
    }
    if (p === '/me/posts') {
        return requireUser() ? { html: await listPosts('own', { signal }) } : { handled: true };
    }
    if ((m = p.match(/^\/me\/posts\/([^/]+)\/matches$/))) {
        return requireUser() ? { html: await matches(m[1]) } : { handled: true };
    }
    if ((m = p.match(/^\/claims\/([^/]+)$/))) {
        return requireUser() ? { html: await claimDetail(m[1]) } : { handled: true };
    }
    if (p === '/notifications') {
        return requireUser() ? { html: await notifications() } : { handled: true };
    }
    if (p.startsWith('/admin')) {
        if (!requireUser(true)) return { handled: true };
        if (p === '/admin') return { html: await adminHome() };
        if (p === '/admin/posts') return { html: await listPosts('admin', { signal }) };
        if ((m = p.match(/^\/admin\/(reports|disputes)\/([^/]+)$/))) {
            return { html: await caseDetail(m[1], m[2]) };
        }
        if ((m = p.match(/^\/admin\/(reports|disputes|users|audit)$/))) {
            return { html: await adminList(m[1]) };
        }
    }
    return { html: null };
}
