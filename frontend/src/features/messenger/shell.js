import { icon } from '../../components/icons.js';
import { esc } from '../../components/ui.js';
import { t } from '../../utils/preferences.js';

export function renderMessengerShell() {
    return `
    <div class="fb-msg-shell">
        <aside class="fb-msg-inbox">
            <div class="fb-msg-inbox-head">
                <h1>${esc(t('messenger.title'))}</h1>
                <div class="fb-msg-search-wrap">
                    ${icon('search', 'ico-sm', '1.8')}
                    <input id="inbox-search" type="text" placeholder="${esc(t('messenger.searchUserPh'))}" autocomplete="off">
                </div>
                <div class="fb-msg-tabs">
                    <button type="button" class="fb-msg-tab is-active" data-itab="all">${esc(t('messenger.tabAll'))}</button>
                    <button type="button" class="fb-msg-tab" data-itab="pending">${esc(t('messenger.tabPending'))}</button>
                    <button type="button" class="fb-msg-tab" data-itab="archived">${esc(t('messenger.tabArchived'))}</button>
                </div>
            </div>
            <div id="inbox-list" class="fb-msg-list"></div>
        </aside>

        <section class="fb-msg-thread">
            <div id="thread-head" class="fb-msg-thread-head"></div>
            <div id="thread-search-bar" class="fb-thread-search-bar" hidden>
                ${icon('search', 'ico-sm', '1.8')}
                <input id="thread-search-input" type="text" placeholder="${esc(t('messenger.searchThreadPh'))}">
                <button type="button" id="thread-search-close" class="linkbtn fb-msg-search-close">${esc(t('common.close'))}</button>
            </div>
            <div id="pending-banner" class="fb-pending-banner" hidden></div>
            <div id="handover-banner" class="fb-handover-banner" hidden></div>
            <div id="thread-messages" class="fb-msg-messages">
                <div class="fb-msg-empty-center">${esc(t('messenger.emptyCenter'))}</div>
            </div>
            <div id="thread-typing" class="v2-muted fb-msg-typing"></div>
            <div id="thread-quick-chips" class="fb-quick-chips" hidden>
                <button type="button" class="fb-quick-chip" data-quick="${esc(t('messenger.quickInfoText'))}">${esc(t('messenger.quickInfoLabel'))}</button>
                <button type="button" class="fb-quick-chip" data-quick="${esc(t('messenger.quickVerifyText'))}">${esc(t('messenger.quickVerifyLabel'))}</button>
                <button type="button" class="fb-quick-chip is-accent" id="chat-location">${icon('calendar', 'ico-xs', '2')}<span>${esc(t('messenger.quickHandoverLabel'))}</span></button>
            </div>
            <form id="thread-compose" class="fb-msg-compose" hidden>
                <label title="${esc(t('messenger.attachTitle'))}" class="fb-icon-btn fb-msg-attach-btn">
                    ${icon('image', 'ico-sm', '1.8')}
                    <input name="image" type="file" accept="image/jpeg,image/png,image/webp" hidden>
                </label>
                <div class="fb-msg-compose-input-col">
                    <div id="reply-preview" class="fb-reply-preview" hidden></div>
                    <input name="body" id="msg-body-input" type="text" placeholder="${esc(t('messenger.composePh'))}" maxlength="2000" autocomplete="off">
                </div>
                <button type="submit" class="primary fb-msg-send-btn">
                    <span>${esc(t('messenger.send'))}</span>${icon('send', 'ico-xs', '2.2')}
                </button>
            </form>
        </section>

        <aside id="right-context" class="fb-msg-right"></aside>
    </div>

    <dialog id="msg-location-dialog">
        <h3 class="fb-msg-dlg-title">${esc(t('messenger.locationDlgTitle'))}</h3>
        <p class="fb-msg-dlg-lead">${esc(t('messenger.locationDlgLead'))}</p>
        <form id="msg-location-form" class="fb-msg-dlg-form">
            <label>${esc(t('messenger.placeLabel'))}<input name="place" required minlength="3" maxlength="160" placeholder="${esc(t('messenger.placePh'))}"></label>
            <label>${esc(t('messenger.timeLabel'))}<input name="time" required maxlength="80" placeholder="${esc(t('messenger.timePh'))}"></label>
            <div class="actions fb-msg-dlg-actions">
                <button type="button" class="secondary" id="msg-location-cancel">${esc(t('common.cancel'))}</button>
                <button type="submit" class="primary">${esc(t('messenger.insertMsgBtn'))}</button>
            </div>
        </form>
    </dialog>

    <dialog id="msg-report-dialog">
        <h3 class="fb-msg-dlg-title-lg">${esc(t('messenger.reportDlgTitle'))}</h3>
        <form id="msg-report-form" class="fb-msg-dlg-form">
            <label>${esc(t('messenger.reportReasonLabel'))}<textarea name="reason" rows="3" required minlength="10" maxlength="1000" placeholder="${esc(t('messenger.reportReasonPh'))}"></textarea></label>
            <div class="actions fb-msg-dlg-actions">
                <button type="button" class="secondary" id="msg-report-cancel">${esc(t('common.cancel'))}</button>
                <button type="submit" class="danger">${esc(t('messenger.submitReport'))}</button>
            </div>
        </form>
    </dialog>

    <dialog id="msg-lightbox-dialog" class="fb-lightbox-dialog">
        <button type="button" id="msg-lightbox-close" class="fb-lightbox-close" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-md', '2')}</button>
        <img id="msg-lightbox-img" src="" alt="${esc(t('messenger.attachedAlt'))}">
    </dialog>`;
}
