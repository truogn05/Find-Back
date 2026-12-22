import { post, api, user as currentUser } from '../../../services/api.js';
import { badge, esc, numberedPager } from '../../../components/ui.js';
import { icon } from '../../../components/icons.js';
import { ask } from '../../../components/dialog.js';
import { header } from '../../../layouts/header.js';
import { formatNumber, t } from '../../../utils/preferences.js';
import { formatDateTime, reportKindLabel } from './shared.js';

function renderReportsShell(defaultKind) {
    const sel = (k) => (defaultKind === k ? ' selected' : '');
    return `<div class="adm-page">
        <div class="adm-head"><div><h1>${esc(t('admin.reportsTitle'))}</h1><p>${esc(t('admin.reportsSub'))}</p></div></div>
        <div class="explore-layout">
            <aside class="explore-sidebar">
                <div class="explore-sidebar-head">
                    <h2 class="explore-sidebar-title">${icon('filter', 'ico-sm')}<span>${esc(t('admin.filterReports'))}</span></h2>
                    <button type="button" class="explore-reset-btn" id="adm-rep-reset">${esc(t('admin.clearFilters'))}</button>
                </div>
                <div class="explore-filter-group explore-filter-group--first">
                    <span class="explore-filter-label">${esc(t('admin.keywordLabel'))}</span>
                    <div class="explore-search-input-wrap">${icon('search', 'ico-sm')}<input id="adm-r-q" type="text" placeholder="${esc(t('admin.searchReportPh'))}"></div>
                </div>
                <div class="explore-filter-group">
                    <span class="explore-filter-label">${esc(t('admin.categoryLabel'))}</span>
                    <select id="adm-r-kind" aria-label="${esc(t('admin.filterKindAria'))}">
                        <option value="">${esc(t('admin.allKinds'))}</option>
                        <option value="USER_REPORT"${sel('USER_REPORT')}>${esc(t('admin.kindUserReport'))}</option>
                        <option value="POST_REPORT"${sel('POST_REPORT')}>${esc(t('admin.kindPostReport'))}</option>
                        <option value="CHAT_REPORT"${sel('CHAT_REPORT')}>${esc(t('admin.kindChatReport'))}</option>
                        <option value="DISPUTE"${sel('DISPUTE')}>${esc(t('admin.kindDispute'))}</option>
                        <option value="ACCOUNT_APPEAL"${sel('ACCOUNT_APPEAL')}>${esc(t('admin.kindAccountAppeal'))}</option>
                    </select>
                </div>
                <div class="explore-filter-group">
                    <span class="explore-filter-label">${esc(t('admin.colStatus'))}</span>
                    <select id="adm-r-status" aria-label="${esc(t('admin.filterReportStatusAria'))}"><option value="">${esc(t('admin.allStatuses'))}</option><option value="OPEN">${esc(t('admin.statusOpenPending'))}</option><option value="CLOSED">${esc(t('admin.statusClosed'))}</option></select>
                </div>
            </aside>
            <section class="adm-content-col">
                <div id="adm-r-summary" class="adm-summary-label">${esc(t('admin.loadingReports'))}</div>
                <div id="adm-r-list" class="adm-case-list"></div>
                <div id="adm-r-pager"></div>
            </section>
        </div>
    </div>`;
}

function buildResolveButtons(r) {
    if (r.status !== 'OPEN') return '';
    const map = {
        USER_REPORT: [
            ['VERIFY', t('admin.actVerify'), 'adm-btn--primary'],
            ['DISMISS', t('admin.actDismiss'), ''],
        ],
        POST_REPORT: [
            ['ACTION', t('admin.actMarkActioned'), 'adm-btn--primary'],
            ['DISMISS', t('admin.actDismiss'), ''],
        ],
        CHAT_REPORT: [
            ['ACTIONED', t('admin.actRecordViolation'), 'adm-btn--primary'],
            ['DISMISSED', t('admin.actReject'), ''],
        ],
        DISPUTE: [
            ['RESUME', t('admin.actResumeHandover'), 'adm-btn--primary'],
            ['CANCEL', t('admin.actCancelDeal'), 'adm-btn--danger'],
        ],
        ACCOUNT_APPEAL: [
            ['APPROVE', t('admin.appealApproveBtn'), 'adm-btn--primary'],
            ['REJECT', t('admin.appealRejectBtn'), 'adm-btn--danger'],
        ],
    };
    const items = map[r.kind] || [];
    return items
        .map(
            ([act, label, cls]) =>
                `<button type="button" class="adm-btn adm-btn--sm ${cls}" data-r-resolve="${esc(r.id)}" data-r-kind="${esc(r.kind)}" data-r-act="${act}">${esc(label)}</button>`
        )
        .join('');
}

function renderReportCard(r) {
    const isLocked = r.targetUserStatus === 'LOCKED';
    const canLockUser = r.targetUserId && r.targetUserRole !== 'ADMIN' && r.targetUserId !== currentUser?.id;
    const lockedChip = isLocked ? `<span class="adm-status-chip is-locked">${esc(t('admin.accountLockedChip'))}</span>` : '';
    const msgBox = r.messageBody
        ? `<div class="adm-case-msg-box"><strong>${esc(t('admin.msgBodyLabel'))}</strong> ${esc(r.messageBody)}</div>`
        : '';
    const resLine = r.resolution ? `<p class="adm-case-resolution">${esc(t('admin.conclusionLabel', { text: r.resolution }))}</p>` : '';
    const userLink = r.targetUserId
        ? `<a href="/users/${esc(r.targetUserId)}" data-nav class="adm-btn adm-btn--sm">${icon('user', 'ico-xs', '1.8')}<span>${esc(t('admin.viewProfileBtn'))}</span></a>`
        : '';
    const postLink = r.postId
        ? `<a href="/posts/${esc(r.postId)}" data-nav class="adm-btn adm-btn--sm">${icon('externalLink', 'ico-xs', '1.8')}<span>${esc(t('admin.viewPostBtn'))}</span></a>`
        : '';
    const lockBtn = canLockUser
        ? `<button type="button" class="adm-btn adm-btn--sm ${isLocked ? 'adm-btn--ok' : 'adm-btn--warn'}" data-r-lock="${esc(r.targetUserId)}" data-r-next="${isLocked ? 'ACTIVE' : 'LOCKED'}" data-r-name="${esc(r.targetUserName || t('admin.userFallback'))}">${esc(isLocked ? t('admin.unlockAccountBtn') : t('admin.lockAccountBtn'))}</button>`
        : '';

    return `<article class="adm-case-card">
        <div class="adm-case-top">
            <div class="adm-case-body">
                <div class="adm-case-badges">${badge(r.status)}<span class="adm-kind-pill">${esc(r.category || reportKindLabel(r.kind))}</span>${lockedChip}</div>
                <strong class="adm-case-title">${esc(r.title)}</strong>
                <p class="adm-case-reason">${esc(r.reason)}</p>
                ${msgBox}
                ${resLine}
                <small class="adm-case-meta">${esc(t('admin.reporterLabel', { name: r.reporterName || '—', time: formatDateTime(r.createdAt) }))}</small>
            </div>
        </div>
        <div class="adm-case-actions">${userLink}${postLink}${lockBtn}${buildResolveButtons(r)}</div>
    </article>`;
}

async function resolveReportCase(resBtn, toast, refresh) {
    const rid = resBtn.dataset.rResolve;
    const kind = resBtn.dataset.rKind;
    const action = resBtn.dataset.rAct;
    const r = await ask(t('admin.resolveTitle'), t('admin.resolvePrompt'));
    if (!r) return;
    try {
        if (kind === 'USER_REPORT') await post(`/admin/user-reports/${rid}/resolve`, { ...r, action });
        else if (kind === 'POST_REPORT') await post(`/admin/reports/${rid}/resolve`, { ...r, action });
        else if (kind === 'CHAT_REPORT') await post(`/admin/chat-reports/${rid}/resolve`, { status: action, reason: r.reason });
        else if (kind === 'DISPUTE') await post(`/admin/disputes/${rid}/resolve`, { ...r, action });
        else if (kind === 'ACCOUNT_APPEAL') await post(`/admin/appeals/${rid}/resolve`, { ...r, action });
        toast(t('admin.resolvedToast'));
        header(null, { forceBell: true });
        await refresh();
    } catch (err) { toast(err.message); }
}

export async function mountReports(root, ctx, defaultKind = '') {
    const { toast } = ctx;
    let disposed = false;
    let currentPage = 1;
    let searchTimer = null;

    root.innerHTML = renderReportsShell(defaultKind);
    const qInput = root.querySelector('#adm-r-q');
    const kindSelect = root.querySelector('#adm-r-kind');
    const statusSelect = root.querySelector('#adm-r-status');
    const summaryEl = root.querySelector('#adm-r-summary');
    const listEl = root.querySelector('#adm-r-list');
    const pagerEl = root.querySelector('#adm-r-pager');

    async function fetchReports(page = 1) {
        currentPage = page;
        const p = new URLSearchParams({ limit: '20', page: String(page) });
        if (qInput?.value.trim()) p.set('q', qInput.value.trim());
        if (kindSelect?.value) p.set('kind', kindSelect.value);
        if (statusSelect?.value) p.set('status', statusSelect.value);
        const res = await api('/admin/all-reports?' + p.toString());
        if (disposed) return;
        const rows = res.data || [];
        const meta = res.meta || { page: 1, totalPages: 1, total: rows.length, openCount: 0 };
        if (summaryEl) {
            summaryEl.textContent = t('admin.reportsCount', {
                shown: formatNumber(rows.length),
                total: formatNumber(meta.total),
                open: formatNumber(meta.openCount || 0),
            });
        }
        if (listEl) {
            listEl.innerHTML = rows.length
                ? rows.map(renderReportCard).join('')
                : `<div class="adm-empty">${esc(t('admin.emptyReportsFiltered'))}</div>`;
        }
        if (pagerEl) {
            pagerEl.innerHTML = numberedPager({
                page: meta.page || 1,
                totalPages: meta.totalPages || 1,
                total: Number(meta.total || 0),
                pageSize: Number(meta.limit || 20),
                attr: 'data-r-page',
            });
        }
    }

    root.addEventListener('input', (ev) => {
        if (ev.target !== qInput) return;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => fetchReports(1).catch((e) => toast(e.message)), 240);
    });
    root.addEventListener('change', (ev) => {
        if (ev.target === kindSelect || ev.target === statusSelect) fetchReports(1).catch((e) => toast(e.message));
    });
    root.addEventListener('click', async (ev) => {
        if (ev.target.closest('#adm-rep-reset')) {
            if (qInput) qInput.value = '';
            if (kindSelect) kindSelect.value = '';
            if (statusSelect) statusSelect.value = '';
            return fetchReports(1).catch((e) => toast(e.message));
        }
        const lockBtn = ev.target.closest('[data-r-lock]');
        if (lockBtn) {
            const nextStatus = lockBtn.dataset.rNext;
            const userName = lockBtn.dataset.rName || t('admin.userFallback');
            const r = await ask(
                t(nextStatus === 'LOCKED' ? 'admin.lockViolatorTitle' : 'admin.unlockTitle'),
                t(nextStatus === 'LOCKED' ? 'admin.lockReasonPrompt' : 'admin.unlockReasonPrompt', { name: userName })
            );
            if (!r) return;
            try {
                await api(`/admin/users/${lockBtn.dataset.rLock}/status`, 'PATCH', { ...r, status: nextStatus });
                toast(t(nextStatus === 'LOCKED' ? 'admin.userLocked' : 'admin.userUnlocked'));
                await fetchReports(currentPage);
            } catch (err) { toast(err.message); }
            return;
        }
        const resBtn = ev.target.closest('[data-r-resolve]');
        if (resBtn) return resolveReportCase(resBtn, toast, () => fetchReports(currentPage));
        const pageBtn = ev.target.closest('[data-r-page]');
        if (pageBtn && !pageBtn.disabled) {
            const next = Number(pageBtn.dataset.rPage);
            if (next && next !== currentPage) fetchReports(next).catch((e) => toast(e.message));
        }
    });

    try { await fetchReports(1); } catch (err) { if (!disposed) toast(err.message); }
    return () => { disposed = true; clearTimeout(searchTimer); };
}
