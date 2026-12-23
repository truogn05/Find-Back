import { runChatAction } from './actions.js';
import { t } from '../../utils/preferences.js';

export function bindMessengerClicks({ root, $, state, ctx, esc, safe, closeMoreMenus, renderHead, applySearch, refreshInbox, sendOptimistic, update }) {
    root.addEventListener('click', safe(async (e) => {
        const convLink = e.target.closest('[data-open-conv]');
        if (convLink && !e.ctrlKey && !e.metaKey && e.button === 0) {
            e.preventDefault();
            closeMoreMenus();
            const nextCid = convLink.dataset.openConv;
            if (!nextCid || nextCid === state.active) return;
            state.active = nextCid;
            root.querySelector('.fb-msg-shell')?.classList.add('has-active-thread');
            history.pushState({}, '', '/messenger/' + nextCid);
            root.querySelectorAll('.fb-msg-item').forEach((item) => item.classList.toggle('is-active', item.dataset.openConv === nextCid));
            state.replyId = null;
            state.lastRows = [];
            const preview = $('#reply-preview');
            if (preview) { preview.hidden = true; preview.innerHTML = ''; }
            state.signature = '';
            const quickConv = state.cachedList.find((x) => x.id === nextCid);
            if (quickConv) renderHead(quickConv);
            const msgBox = $('#thread-messages');
            if (msgBox) msgBox.innerHTML = `<div class="fb-msg-empty-center">${t('messenger.loadingMessages')}</div>`;
            state.running = false;
            return update();
        }
        const moreBtn = e.target.closest('[data-msg-more]');
        if (moreBtn) {
            e.stopPropagation();
            const wrap = moreBtn.closest('.fb-msg-more-wrap');
            const menu = wrap?.querySelector('.fb-msg-more-menu');
            const willOpen = !wrap?.classList.contains('is-open');
            closeMoreMenus();
            if (wrap && menu && willOpen) { wrap.classList.add('is-open'); menu.hidden = false; moreBtn.setAttribute('aria-expanded', 'true'); }
            return;
        }
        if (e.target.closest('#cancel-reply-btn')) {
            state.replyId = null;
            const preview = $('#reply-preview');
            if (preview) { preview.hidden = true; preview.innerHTML = ''; }
            return;
        }
        if (!e.target.closest('.fb-msg-more-wrap')) closeMoreMenus();
        const tabBtn = e.target.closest('[data-itab]');
        if (tabBtn) {
            state.inboxTab = tabBtn.dataset.itab;
            root.querySelectorAll('[data-itab]').forEach((b) => b.classList.toggle('is-active', b.dataset.itab === state.inboxTab));
            return refreshInbox();
        }
        if (e.target.closest('#toggle-thread-search')) {
            const bar = $('#thread-search-bar');
            bar.hidden = !bar.hidden;
            if (!bar.hidden) $('#thread-search-input')?.focus();
            return;
        }
        if (e.target.closest('#thread-search-close')) {
            $('#thread-search-input').value = '';
            $('#thread-search-bar').hidden = true;
            return applySearch();
        }
        if (e.target.closest('#msg-mobile-back')) {
            state.active = '';
            state.activeConv = null;
            root.querySelector('.fb-msg-shell')?.classList.remove('has-active-thread');
            const rc = $('#right-context');
            if (rc) { rc.hidden = true; rc.classList.remove('is-open-mobile'); }
            history.pushState({}, '', '/messenger');
            root.querySelectorAll('.fb-msg-item').forEach((item) => item.classList.remove('is-active'));
            return;
        }
        if (e.target.closest('#toggle-right-panel')) {
            state.showRightContext = !state.showRightContext;
            $('#toggle-right-panel')?.classList.toggle('is-active', state.showRightContext);
            const rc = $('#right-context');
            if (rc) { rc.hidden = !state.showRightContext; rc.classList.toggle('is-open-mobile', state.showRightContext); }
            return;
        }
        const quickBtn = e.target.closest('[data-quick]');
        if (quickBtn && state.active) return sendOptimistic({ bodyText: quickBtn.dataset.quick });
        if (e.target.closest('#chat-location')) return $('#msg-location-dialog')?.showModal();
        if (e.target.closest('#msg-location-cancel')) return $('#msg-location-dialog')?.close();
        if (e.target.closest('#msg-report-cancel')) return $('#msg-report-dialog')?.close();
        if (e.target.closest('#msg-lightbox-close')) return $('#msg-lightbox-dialog')?.close();
        const openImg = e.target.closest('.fb-bubble-img') || e.target.closest('[data-media-open]');
        if (openImg) {
            const src = openImg.tagName === 'IMG' ? openImg.src : openImg.querySelector('img')?.src || '';
            if (src) { $('#msg-lightbox-img').src = src; $('#msg-lightbox-dialog')?.showModal(); }
            return;
        }
        const el = e.target.closest('[data-chat-action]');
        if (el && state.active) return runChatAction(el, state, { ctx, root, $, esc, closeMoreMenus, update });
    }));
}
