import { renderMessengerShell } from './shell.js';
import { getMergedRows } from './helpers.js';
import { renderInboxItems, renderThreadHeadMarkup, renderRightPanelMarkup, renderBanners, renderBubbleRow, renderEmptyThreadMarkup } from './views.js';
import { bindMessengerForms, startMessengerSync } from './actions.js';
import { bindMessengerClicks } from './click-handler.js';
import { t } from '../../utils/preferences.js';

function createInitialState(cid) {
    return {
        disposed: false,
        active: cid || '',
        inboxTab: 'all',
        inboxLoaded: false,
        showRightContext: true,
        signature: '',
        replyId: null,
        reportTargetMid: null,
        cachedList: [],
        activeConv: null,
        lastRows: [],
        pendingByConv: new Map(),
        blobCache: new Map(),
        running: false,
        pendingReload: false,
    };
}

export async function messenger(root, ctx, cid) {
    const { get, post, api, esc, user, toast } = ctx;
    const state = createInitialState(cid);
    const controller = new AbortController();
    root.innerHTML = renderMessengerShell();
    const $ = (s) => root.querySelector(s);
    $('.fb-msg-shell')?.classList.toggle('has-active-thread', Boolean(state.active));
    const safe = (fn) => async (...a) => {
        try { await fn(...a); } catch (e) { toast(e.message); }
    };

    const fetchAuthImg = async (imgPath) => {
        if (state.blobCache.has(imgPath)) return state.blobCache.get(imgPath);
        const blob = await api(imgPath.slice(7), 'GET', undefined, true);
        if (state.disposed) return '';
        const url = URL.createObjectURL(blob);
        state.blobCache.set(imgPath, url);
        return url;
    };
    const hydrateImgs = async (container, attr) => {
        for (const imgEl of container.querySelectorAll(`[${attr}]`)) {
            try {
                const url = await fetchAuthImg(imgEl.getAttribute(attr));
                if (!state.disposed && imgEl.isConnected && url) imgEl.src = url;
            } catch {}
        }
    };
    const applySearch = () => {
        const q = ($('#thread-search-input')?.value || '').trim().toLowerCase();
        for (const el of $('#thread-messages').children) {
            if (el.classList.contains('fb-bubble-row')) el.hidden = q ? !el.textContent.toLowerCase().includes(q) : false;
        }
    };
    const closeMoreMenus = () => {
        root.querySelectorAll('.fb-msg-more-wrap.is-open').forEach((wrap) => {
            wrap.classList.remove('is-open');
            const m = wrap.querySelector('.fb-msg-more-menu');
            if (m) m.hidden = true;
            wrap.querySelector('[data-msg-more]')?.setAttribute('aria-expanded', 'false');
        });
    };
    const renderInbox = () => {
        const el = $('#inbox-list');
        if (!el) return;
        const term = ($('#inbox-search')?.value || '').trim().toLowerCase();
        const filtered = state.cachedList.filter((i) =>
            (i.peer?.display_name || '').toLowerCase().includes(term)
        );
        const html = renderInboxItems(filtered, state.active, esc);
        if (el.dataset.sig !== html) {
            el.innerHTML = html;
            el.dataset.sig = html;
        }
    };
    const refreshInbox = async () => {
        const reqTab = state.inboxTab;
        const list = await get('/messenger/conversations?tab=' + encodeURIComponent(reqTab));
        if (state.disposed || reqTab !== state.inboxTab) return;
        state.inboxLoaded = true;
        state.cachedList = Array.isArray(list) ? list : [];
        renderInbox();
    };
    const renderHead = (c) => {
        const html = renderThreadHeadMarkup(c, state.showRightContext, esc);
        const el = $('#thread-head');
        if (el.dataset.sig !== html) { el.innerHTML = html; el.dataset.sig = html; }
    };
    const renderRight = async (c, rows) => {
        const el = $('#right-context');
        if (!el) return;
        el.hidden = !state.showRightContext || !c;
        if (!c) return (el.innerHTML = '');
        el.innerHTML = renderRightPanelMarkup(c, esc);
        const grid = $('#right-media-grid');
        if (!grid) return;
        const imgs = rows.filter((m) => m.image && !m.removed_at);
        if (!imgs.length) return (grid.innerHTML = `<p class="fb-msg-media-empty">${esc(t('messenger.noMedia'))}</p>`);
        grid.innerHTML = imgs.slice().reverse().map((m) =>
            `<button type="button" class="fb-media-thumb" data-media-open="${esc(m.image)}" title="${esc(t('messenger.viewPhotoTitle'))}"><img data-auth-img="${esc(m.image)}" alt="${esc(t('messenger.sentPhotoAlt'))}"></button>`
        ).join('');
        await hydrateImgs(grid, 'data-auth-img');
    };
    const renderMessages = async (c, serverRows, { force = false, updateRight = true } = {}) => {
        const targetCid = c?.id || state.active;
        if (!targetCid) return;
        const merged = getMergedRows(state.pendingByConv, targetCid, serverRows);
        const pendingSig = (state.pendingByConv.get(targetCid) || []).map((p) => `${p.client_id}:${p._optimistic}`);
        const sig = JSON.stringify([targetCid, merged, pendingSig, c?.remote?.read_at, c?.remote?.delivered_at, c?.own, c?.blocked, c?.handover]);
        if (!force && sig === state.signature) return;
        state.signature = sig;
        const box = $('#thread-messages');
        if (!box) return;
        box.innerHTML = merged.length
            ? merged.map((m, i) => renderBubbleRow(m, i, merged, c, user.id, esc)).join('')
            : renderEmptyThreadMarkup(c, esc);
        await hydrateImgs(box, 'data-chat-image');
        applySearch();
        box.scrollTop = box.scrollHeight;
        if (updateRight && c) renderRight(c, serverRows);
    };
    const sendOptimistic = async ({ bodyText, file = null, replyToId = null }) => {
        const targetCid = state.active;
        if (!targetCid) return;
        const clientId = crypto.randomUUID();
        const localImgUrl = file ? URL.createObjectURL(file) : null;
        if (localImgUrl) state.blobCache.set('opt:' + clientId, localImgUrl);
        const optMsg = { id: 'opt-' + clientId, client_id: clientId, sender_id: user.id, body: bodyText, image: localImgUrl, reply_id: replyToId, created_at: new Date().toISOString(), _optimistic: 'sending' };
        const q = state.pendingByConv.get(targetCid) || [];
        q.push(optMsg);
        state.pendingByConv.set(targetCid, q);
        await renderMessages(state.activeConv || { id: targetCid }, state.lastRows, { force: true, updateRight: false });
        const form = new FormData();
        form.append('payload', JSON.stringify({ body: bodyText, clientId, replyId: replyToId }));
        if (file) form.append('images', file);
        try {
            await api('/messenger/conversations/' + targetCid + '/messages', 'POST', form);
            if (state.disposed) return;
            const nextQ = (state.pendingByConv.get(targetCid) || []).filter((x) => x.client_id !== clientId);
            if (nextQ.length) state.pendingByConv.set(targetCid, nextQ);
            else state.pendingByConv.delete(targetCid);
            if (state.active === targetCid) {
                const updatedConv = await get('/messenger/conversations/' + targetCid).catch(() => null);
                if (updatedConv?.status === 'ACTIVE' && state.inboxTab === 'pending') {
                    state.inboxTab = 'all';
                    root.querySelectorAll('[data-itab]').forEach((b) => b.classList.toggle('is-active', b.dataset.itab === 'all'));
                }
                state.signature = '';
                if (state.running) state.pendingReload = true;
                else await update();
            }
        } catch (err) {
            optMsg._optimistic = 'failed';
            if (!state.disposed && state.active === targetCid) await renderMessages(state.activeConv || { id: targetCid }, state.lastRows, { force: true, updateRight: false });
            toast(err.message);
        }
    };
    async function update() {
        if (state.disposed || state.running) return;
        state.running = true;
        try {
            const targetActive = state.active;
            if (!state.inboxLoaded) {
                const inboxEl = $('#inbox-list');
                if (inboxEl && !inboxEl.dataset.sig) {
                    inboxEl.innerHTML = `<div class="fb-msg-inbox-empty">${esc(t('messenger.loadingInbox'))}</div>`;
                }
            }
            const inboxTask = refreshInbox();
            const threadTask = targetActive
                ? Promise.all([get('/messenger/conversations/' + targetActive), get('/messenger/conversations/' + targetActive + '/messages')])
                : Promise.resolve([null, null]);
            const [, [c, rows]] = await Promise.all([inboxTask, threadTask]);
            if (state.disposed) return;
            if (!state.active) {
                state.activeConv = null;
                $('.fb-msg-shell')?.classList.remove('has-active-thread');
                $('#thread-head').innerHTML = `<div><strong class="fb-msg-empty-title">${esc(t('messenger.emptyHeaderTitle'))}</strong><div class="fb-msg-empty-sub">${esc(t('messenger.emptyHeaderSub'))}</div></div>`;
                $('#thread-head').dataset.sig = '';
                $('#pending-banner').hidden = true;
                $('#handover-banner').hidden = true;
                $('#thread-compose').hidden = true;
                $('#thread-quick-chips').hidden = true;
                return renderRight(null, []);
            }
            if (targetActive !== state.active || !c || !rows) return;
            state.activeConv = c;
            $('.fb-msg-shell')?.classList.add('has-active-thread');
            const prefillKey = 'fb_prefill_chat:' + state.active;
            const prefillVal = sessionStorage.getItem(prefillKey);
            if (prefillVal && $('#msg-body-input')) { $('#msg-body-input').value = prefillVal; sessionStorage.removeItem(prefillKey); }
            renderHead(c);
            renderBanners(c, user.id, $, esc);
            const canChat = ['ACTIVE', 'REQUESTED'].includes(c.status) && !c.blocked;
            $('#thread-compose').hidden = !canChat;
            $('#thread-quick-chips').hidden = !canChat;
            $('#thread-typing').textContent = c.remote?.typing_until && Date.parse(c.remote.typing_until) > Date.now() ? t('messenger.typing', { name: c.peer?.display_name || t('messenger.userFallback') }) : '';
            state.lastRows = Array.isArray(rows) ? rows : [];
            await renderMessages(c, state.lastRows, { updateRight: true });
            if (rows.length && (!c.own.read_at || c.own.read_at < rows.at(-1).created_at) && !document.hidden) {
                await post('/messenger/conversations/' + state.active + '/read', { messageId: rows.at(-1).id });
            }
        } finally {
            state.running = false;
            if (state.pendingReload && !state.disposed) { state.pendingReload = false; update().catch(() => {}); }
        }
    }

    bindMessengerClicks({ root, $, state, ctx, esc, safe, closeMoreMenus, renderHead, applySearch, refreshInbox, sendOptimistic, update });
    bindMessengerForms({ $, state, ctx, safe, applySearch, renderInbox, sendOptimistic });
    const onDocKeydown = (ev) => ev.key === 'Escape' && closeMoreMenus();
    document.addEventListener('keydown', onDocKeydown);

    await update();
    const stopSync = startMessengerSync({ ctx, controller, isDisposed: () => state.disposed, onEvent: () => update().catch(() => {}) });
    return () => {
        state.disposed = true;
        document.removeEventListener('keydown', onDocKeydown);
        controller.abort();
        stopSync();
        for (const url of state.blobCache.values()) URL.revokeObjectURL(url);
        state.blobCache.clear();
    };
}
