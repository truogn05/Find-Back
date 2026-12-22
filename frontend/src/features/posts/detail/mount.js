import { api, get, post, user } from '../../../services/api.js';
import { toast } from '../../../components/toast.js';
import { choose } from '../../../components/dialog.js';
import { nav } from '../../../app/router.js';
import { t } from '../../../utils/preferences.js';
import {
    hydrateMiniMap,
    hydrateRelated,
    copyPhoneNumber,
    togglePostSave,
} from './hydrate.js';

function createGalleryController(pageEl) {
    const isPrivate = pageEl.dataset.postPrivate === '1';
    const thumbImgs = [...pageEl.querySelectorAll('#detail-photo-thumbs img')];
    const mainPhoto = pageEl.querySelector('#detail-main-photo');
    const counterEl = pageEl.querySelector('#detail-photo-counter');
    const thumbBtns = [...pageEl.querySelectorAll('[data-photo-idx]')];
    let currentIdx = 0;

    function setPhoto(idx) {
        if (!thumbBtns.length || !mainPhoto) return;
        currentIdx = (idx + thumbBtns.length) % thumbBtns.length;
        const activeImg = thumbImgs[currentIdx];
        if (activeImg?.src) mainPhoto.src = activeImg.src;
        else if (activeImg?.dataset?.private && isPrivate) {
            mainPhoto.dataset.private = activeImg.dataset.private;
        }
        if (counterEl) counterEl.textContent = `${currentIdx + 1} / ${thumbBtns.length}`;
        thumbBtns.forEach((b, i) => b.classList.toggle('is-active', i === currentIdx));
    }

    return {
        setPhoto,
        step: (delta) => setPhoto(currentIdx + delta),
        openZoom: () => {
            if (!mainPhoto?.src) return;
            const dlg = pageEl.querySelector('#detail-lightbox-dialog');
            const lbImg = pageEl.querySelector('#detail-lightbox-img');
            if (dlg && lbImg) {
                lbImg.src = mainPhoto.src;
                dlg.showModal();
            }
        },
    };
}

async function startFoundChat(btnEl, pid, postTitle) {
    btnEl.disabled = true;
    try {
        const c = await post('/messenger/conversations', { postId: pid });
        sessionStorage.setItem(
            'fb_prefill_chat:' + c.id,
            t('post.foundPrefill', { title: postTitle })
        );
        nav('/messenger/' + c.id);
    } catch (err) {
        toast(err.message);
    } finally {
        btnEl.disabled = false;
    }
}

function closeOwnerMenu(pageEl) {
    const menu = pageEl.querySelector('#detail-owner-menu');
    const menuBtn = pageEl.querySelector('#detail-owner-menu-btn');
    if (menu) menu.hidden = true;
    if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
}

async function confirmAndDeletePost(pid) {
    const picked = await choose(t('post.deleteConfirmTitle'), t('post.deleteConfirmNote'), [
        { value: 'cancel', label: t('common.cancel'), cls: 'secondary' },
        { value: 'delete', label: t('post.deleteConfirmBtn'), cls: 'danger' },
    ]);
    if (picked !== 'delete') return;
    try {
        await api('/posts/' + pid, 'DELETE');
        toast(t('post.deletedToast'));
        nav('/me/posts', true);
    } catch (err) {
        toast(err.message);
    }
}

function bindClickActions(pageEl, pid, postTitle, gallery) {
    pageEl.addEventListener('click', async (ev) => {
        const menuBtn = ev.target.closest('#detail-owner-menu-btn');
        if (menuBtn) {
            ev.stopPropagation();
            const menu = pageEl.querySelector('#detail-owner-menu');
            if (!menu) return;
            const nextHidden = !menu.hidden;
            menu.hidden = nextHidden;
            menuBtn.setAttribute('aria-expanded', String(!nextHidden));
            return;
        }
        if (ev.target.closest('#detail-delete-post-btn')) {
            closeOwnerMenu(pageEl);
            return confirmAndDeletePost(pid);
        }
        if (ev.target.closest('#detail-owner-menu a')) closeOwnerMenu(pageEl);
        const thumbBtn = ev.target.closest('[data-photo-idx]');
        if (thumbBtn) return gallery.setPhoto(Number(thumbBtn.dataset.photoIdx));
        if (ev.target.closest('#detail-prev-photo')) return gallery.step(-1);
        if (ev.target.closest('#detail-next-photo')) return gallery.step(1);
        if (ev.target.closest('#detail-zoom-btn')) return gallery.openZoom();
        if (ev.target.closest('#detail-lightbox-close')) return pageEl.querySelector('#detail-lightbox-dialog')?.close();
        const phoneBtn = ev.target.closest('#detail-phone-btn');
        if (phoneBtn) return copyPhoneNumber(phoneBtn);
        if (ev.target.closest('#detail-share-btn')) {
            try {
                await navigator.clipboard?.writeText(window.location.href);
                toast(t('post.linkCopied'));
            } catch {
                toast(t('post.copyFallback'));
            }
            return;
        }
        const saveBtn = ev.target.closest('#detail-save-btn');
        if (saveBtn) return togglePostSave(saveBtn, pageEl, pid, user, nav);
        if (ev.target.closest('#detail-open-claim-btn')) return pageEl.querySelector('#detail-claim-dialog')?.showModal();
        if (ev.target.closest('#detail-claim-cancel')) return pageEl.querySelector('#detail-claim-dialog')?.close();
        if (ev.target.closest('#detail-report-btn')) {
            if (!user) return nav('/login?next=' + encodeURIComponent(location.pathname));
            return pageEl.querySelector('#detail-report-dialog')?.showModal();
        }
        if (ev.target.closest('#detail-report-cancel')) return pageEl.querySelector('#detail-report-dialog')?.close();
        const foundChatBtn = ev.target.closest('#detail-found-chat-btn');
        if (foundChatBtn) return startFoundChat(foundChatBtn, pid, postTitle);
    });
}

function bindDetailForms(pageEl, pid) {
    const lightboxDlg = pageEl.querySelector('#detail-lightbox-dialog');
    lightboxDlg?.addEventListener('click', (e) => e.target === lightboxDlg && lightboxDlg.close());
    pageEl.querySelector('#detail-claim-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        const btnSubmit = form.querySelector('button[type=submit]');
        if (btnSubmit) btnSubmit.disabled = true;
        try {
            const payload = {
                foundPostId: pid,
                evidence: String(fd.get('evidence') || ''),
                ...(fd.get('lostPostId') ? { lostPostId: String(fd.get('lostPostId')) } : {}),
            };
            const r = await post('/claims', payload);
            pageEl.querySelector('#detail-claim-dialog')?.close();
            toast(t('post.claimSentToast'));
            nav('/claims/' + r.id);
        } catch (err) {
            toast(err.message);
        } finally {
            if (btnSubmit) btnSubmit.disabled = false;
        }
    });
    pageEl.querySelector('#detail-report-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form);
        const btnSubmit = form.querySelector('button[type=submit]');
        if (btnSubmit) btnSubmit.disabled = true;
        try {
            const cat = String(fd.get('category') || '').trim();
            const reasonText = String(fd.get('reason') || '').trim();
            await post('/reports', { postId: pid, reason: cat ? `[${cat}] ${reasonText}` : reasonText });
            pageEl.querySelector('#detail-report-dialog')?.close();
            form.reset();
            toast(t('post.reportSentToast'));
        } catch (err) {
            toast(err.message);
        } finally {
            if (btnSubmit) btnSubmit.disabled = false;
        }
    });
}

export function mountDetail(root, pid) {
    const pageEl = root.querySelector('.fb-detail-page');
    if (!pageEl) return () => {};
    let disposed = false;
    let mapInstance = null;
    const isDisposed = () => disposed;

    const ac = new AbortController();
    document.addEventListener(
        'click',
        (ev) => {
            if (!ev.target.closest('#detail-owner-menu-wrap')) closeOwnerMenu(pageEl);
        },
        { signal: ac.signal }
    );
    bindClickActions(pageEl, pid, pageEl.dataset.postTitle || '', createGalleryController(pageEl));
    bindDetailForms(pageEl, pid);
    post(`/posts/${pid}/view`, {}).catch(() => {});

    const mapBox = pageEl.querySelector('#post-mini-map');
    if (mapBox) hydrateMiniMap(mapBox, isDisposed, (m) => (mapInstance = m));
    const relGrid = pageEl.querySelector('#detail-related-grid');
    if (relGrid) hydrateRelated(relGrid, pid, isDisposed, get);

    return () => {
        disposed = true;
        ac.abort();
        try { mapInstance?.remove(); } catch {}
        mapInstance = null;
    };
}
