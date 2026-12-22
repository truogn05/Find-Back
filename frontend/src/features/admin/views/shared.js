import { icon } from '../../../components/icons.js';
import { esc } from '../../../components/ui.js';
import { formatDate, formatDateTime as formatIntlDateTime, t } from '../../../utils/preferences.js';

export function formatShortDate(iso) {
    if (!iso) return '—';
    return formatDate(iso) || '—';
}

export function formatDateTime(iso) {
    if (!iso) return '—';
    return formatIntlDateTime(iso, {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
}

export function auditTagLabel(targetType, action) {
    if (action === 'CREATE_USER' || action === 'DELETE_USER' || targetType === 'USER') {
        return action === 'UPDATE_USER' ? t('admin.tagRole') : t('admin.tagAccount');
    }
    if (targetType === 'DISPUTE' || targetType === 'disputes') return t('admin.tagDispute');
    if (targetType === 'USER_REPORT' || targetType === 'reports') return t('admin.tagReport');
    if (targetType === 'POST') return t('admin.tagPost');
    return targetType || t('admin.tagSystem');
}

export function reportKindLabel(kind) {
    return (
        {
            USER_REPORT: t('admin.kindUserReport'),
            POST_REPORT: t('admin.kindPostReport'),
            CHAT_REPORT: t('admin.kindChatReport'),
            DISPUTE: t('admin.kindDispute'),
            ACCOUNT_APPEAL: t('admin.kindAccountAppeal'),
        }[kind] || kind
    );
}

export function userModalMarkup() {
    return `<dialog id="adm-user-dialog" class="adm-dialog">
        <div class="adm-dialog-head">
            <div>
                <h3 id="adm-ufm-title">${esc(t('admin.addUserTitle'))}</h3>
                <p>${esc(t('admin.userModalSub'))}</p>
            </div>
            <button type="button" id="adm-ufm-close" class="fb-icon-btn" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm')}</button>
        </div>
        <form id="adm-user-form" class="adm-dialog-form">
            <input type="hidden" id="adm-ufm-id" name="id">
            <label>${esc(t('admin.fullNameLabel'))}
                <input id="adm-ufm-name" name="displayName" type="text" required minlength="2" maxlength="80" placeholder="${esc(t('admin.fullNamePh'))}">
            </label>
            <div class="adm-dialog-grid-2">
                <label>${esc(t('admin.usernameLabel'))}
                    <input id="adm-ufm-handle" name="username" type="text" required minlength="3" maxlength="30" pattern="[a-zA-Z0-9._-]{3,30}" placeholder="minhquan">
                </label>
                <label>${esc(t('admin.roleLabel'))}
                    <select id="adm-ufm-role" name="role">
                        <option value="USER">${esc(t('admin.roleUser'))}</option>
                        <option value="ADMIN">${esc(t('admin.roleAdmin'))}</option>
                    </select>
                </label>
            </div>
            <label>${esc(t('admin.emailLabel'))}
                <input id="adm-ufm-email" name="email" type="email" required maxlength="254" placeholder="quan@findback.demo">
            </label>
            <label id="adm-ufm-pw-wrap">${esc(t('admin.initialPwLabel'))}
                <input id="adm-ufm-pw" name="password" type="password" minlength="8" maxlength="128" placeholder="${esc(t('admin.initialPwPh'))}">
            </label>
            <div class="actions adm-dialog-actions">
                <button type="button" id="adm-ufm-cancel" class="adm-btn">${esc(t('common.cancel'))}</button>
                <button type="submit" class="adm-btn adm-btn--primary">${esc(t('admin.saveUserBtn'))}</button>
            </div>
        </form>
    </dialog>`;
}

export function deleteModalMarkup() {
    return `<dialog id="adm-delete-dialog" class="adm-dialog">
        <div class="adm-dialog-head">
            <div>
                <h3>${esc(t('admin.deleteUserTitle'))}</h3>
                <p id="adm-del-desc">${esc(t('admin.deleteUserDefaultDesc'))}</p>
            </div>
            <button type="button" id="adm-del-close" class="fb-icon-btn" aria-label="${esc(t('common.close'))}">${icon('x', 'ico-sm')}</button>
        </div>
        <div class="actions adm-dialog-actions adm-dialog-actions--lg">
            <button type="button" id="adm-del-cancel" class="adm-btn">${esc(t('common.cancel'))}</button>
            <button type="button" id="adm-del-confirm" class="adm-btn adm-btn--danger">${esc(t('admin.confirmDeleteBtn'))}</button>
        </div>
    </dialog>`;
}
