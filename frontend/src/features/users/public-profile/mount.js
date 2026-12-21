import { api, get, post, setUser } from '../../../services/api.js';
import { esc } from '../../../components/ui.js';
import { toast } from '../../../components/toast.js';
import { header } from '../../../layouts/header.js';
import { nav, render } from '../../../app/router.js';
import { openHandoverReviewModal } from '../../../components/review-modal.js';
import { t, writeSettingsCache } from '../../../utils/preferences.js';
import { renderPostsTab } from './tabs-view.js';
import { createPublicAvatarPicker } from './avatar-picker.js';

let activeProfilePosts = [];
let activeProfilePostsPage = 1;

export function setProfilePostsState(posts) {
    activeProfilePosts = Array.isArray(posts) ? posts : [];
    activeProfilePostsPage = 1;
}

async function loadWardsSelect(wardSelect, areaId, initialWard = '') {
    if (!wardSelect) return;
    const blank = `<option value="">${esc(t('profile.selectWardPh'))}</option>`;
    if (!areaId) {
        wardSelect.innerHTML = blank;
        return;
    }
    try {
        const wards = await get(`/areas/${areaId}/wards`);
        wardSelect.innerHTML =
            blank +
            (wards || [])
                .map(
                    (w) =>
                        `<option value="${esc(w.name)}"${w.name === initialWard ? ' selected' : ''}>${esc(w.name)}</option>`
                )
                .join('');
    } catch {
        wardSelect.innerHTML = blank;
    }
}

async function hydrateEditDialog(dlg) {
    const provSelect = dlg.querySelector('#edit-province-select');
    const wardSelect = dlg.querySelector('#edit-ward-select');
    if (!provSelect || provSelect.dataset.loaded) return;
    provSelect.dataset.loaded = '1';
    const initialProv = provSelect.dataset.initial || '';
    const initialWard = wardSelect?.dataset.initial || '';
    try {
        const areas = await get('/areas');
        provSelect.innerHTML =
            `<option value="">${esc(t('profile.selectProvincePh'))}</option>` +
            (areas || [])
                .map(
                    (a) =>
                        `<option value="${esc(a.id)}"${a.id === initialProv ? ' selected' : ''}>${esc(a.name)}</option>`
                )
                .join('');
        if (initialProv) await loadWardsSelect(wardSelect, initialProv, initialWard);
    } catch {}
    provSelect.addEventListener('change', () => loadWardsSelect(wardSelect, provSelect.value, ''));
}

function bindProfileClicks(pageEl, profileId, picker) {
    pageEl.addEventListener('click', async (ev) => {
        const pageBtn = ev.target.closest('[data-profile-page]');
        if (pageBtn && !pageBtn.disabled) {
            const next = Math.max(1, Math.floor(Number(pageBtn.dataset.profilePage) || 1));
            if (next !== activeProfilePostsPage) {
                activeProfilePostsPage = next;
                const panel = pageEl.querySelector('#profile-tab-posts');
                if (panel) {
                    panel.innerHTML = renderPostsTab(activeProfilePosts, activeProfilePostsPage);
                    panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }
            return;
        }
        const tabBtn = ev.target.closest('[data-ptab]');
        if (tabBtn) {
            const target = tabBtn.dataset.ptab;
            pageEl.querySelectorAll('[data-ptab]').forEach((b) =>
                b.classList.toggle('is-active', b.dataset.ptab === target)
            );
            for (const name of ['posts', 'handovers', 'reports']) {
                const panel = pageEl.querySelector(`#profile-tab-${name}`);
                if (panel) panel.hidden = name !== target;
            }
            return;
        }
        if (ev.target.closest('#profile-share-btn')) {
            try {
                await navigator.clipboard?.writeText(`${location.origin}/users/${profileId}`);
                toast(t('profile.linkCopied'));
            } catch {
                toast(t('profile.copyFailed'));
            }
            return;
        }
        const chatBtn = ev.target.closest('#profile-chat-btn');
        if (chatBtn) {
            chatBtn.disabled = true;
            try {
                const c = await post('/messenger/conversations', { peerUserId: profileId });
                nav('/messenger/' + c.id);
            } catch (err) {
                toast(err.message);
            } finally {
                chatBtn.disabled = false;
            }
            return;
        }
        const revBtn = ev.target.closest('[data-write-review]');
        if (revBtn) {
            return openHandoverReviewModal({
                claimId: revBtn.dataset.writeReview,
                peerName: revBtn.dataset.peerName || t('profile.peerFallback'),
                autoSkipOnDismiss: false,
                onDone: () => render(),
            });
        }
        if (ev.target.closest('#profile-edit-btn')) {
            const dlg = pageEl.querySelector('#profile-edit-dialog');
            if (!dlg) return;
            dlg.showModal();
            return hydrateEditDialog(dlg);
        }
        if (ev.target.closest('#edit-profile-close') || ev.target.closest('#edit-profile-cancel')) {
            return pageEl.querySelector('#profile-edit-dialog')?.close();
        }
        if (ev.target.closest('#edit-avatar-open') || ev.target.closest('#edit-avatar-preview')) {
            return picker.open();
        }
        if (ev.target.closest('#pap-close') || ev.target.closest('#pap-cancel')) return picker.close();
        const tile = ev.target.closest('.avatar-picker-tile');
        if (tile) return picker.selectTile(tile);
        if (ev.target.closest('#pap-apply')) picker.apply();
    });
}

function bindProfileForms(pageEl, profileId, getDraftAvatar) {
    pageEl.querySelector('#profile-edit-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const submitBtn = form.querySelector('button[type=submit]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            const fd = new FormData(form);
            const draftAvatar = getDraftAvatar();
            const res = await api('/me', 'PATCH', {
                displayName: String(fd.get('displayName') || '').trim(),
                bio: String(fd.get('bio') || '').trim(),
                provinceId: String(fd.get('provinceId') || ''),
                ward: String(fd.get('ward') || ''),
                addressDetail: String(fd.get('addressDetail') || '').trim(),
                ...(draftAvatar !== null ? { avatarDataUrl: draftAvatar } : {}),
            });
            setUser(res.data);
            writeSettingsCache(res.data?.id, { me: res.data });
            header();
            pageEl.querySelector('#profile-edit-dialog')?.close();
            toast(t('profile.profileUpdated'));
            render();
        } catch (err) {
            toast(err.message);
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    pageEl.querySelector('#user-report-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;
        const submitBtn = form.querySelector('button[type=submit]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            const fd = new FormData(form);
            await post(`/users/${profileId}/reports`, {
                category: String(fd.get('category') || '').trim(),
                reason: String(fd.get('reason') || '').trim(),
            });
            form.reset();
            toast(t('profile.reportSentToast'));
            render();
        } catch (err) {
            toast(err.message);
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });
}

export function mountPublicProfile(root, uid) {
    const pageEl = root.querySelector('.fb-profile-page');
    if (!pageEl) return () => {};

    const profileId = pageEl.dataset.profileId || uid;
    const savedAvatar = pageEl.dataset.currentAvatar || '';
    const userInitials = pageEl.dataset.initials || 'FB';
    let draftAvatar = null;

    const picker = createPublicAvatarPicker(pageEl, {
        savedAvatar,
        userInitials,
        onApply: (nextAvatar) => {
            draftAvatar = nextAvatar;
            const prev = pageEl.querySelector('#edit-avatar-preview');
            if (prev) {
                prev.innerHTML = nextAvatar
                    ? `<img src="${esc(nextAvatar)}" alt="Avatar">`
                    : `<span>${esc(userInitials)}</span>`;
            }
        },
    });
    bindProfileClicks(pageEl, profileId, picker);
    bindProfileForms(pageEl, profileId, () => draftAvatar);
    return () => {};
}
