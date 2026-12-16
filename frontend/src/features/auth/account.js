import { button, date, handle, click } from '../../components/panel-events.js';
import { icon } from '../../components/icons.js';
import { accountShell } from '../../components/account-shell.js';
import { setSession } from '../../services/api.js';
import { header } from '../../layouts/header.js';
import { clearSettingsCache, t, writeSettingsCache } from '../../utils/preferences.js';

function passwordStrength(val) {
    if (!val) return { cls: '', text: 'Chưa nhập' };
    let score = 0;
    if (val.length >= 8) score++;
    if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score++;
    if (/\d/.test(val) && /[^A-Za-z0-9]/.test(val)) score++;
    return [
        { cls: 'is-weak', text: 'Yếu' },
        { cls: 'is-medium', text: 'Trung bình' },
        { cls: 'is-strong', text: 'Mạnh' },
    ][Math.max(0, score - 1)];
}

function startCooldown(btn, labelPrefix, seconds, onTickRegister) {
    let left = Number(seconds) || 60;
    btn.disabled = true;
    btn.textContent = `${labelPrefix} (${left}s)`;
    const timer = setInterval(() => {
        left -= 1;
        if (left <= 0) {
            clearInterval(timer);
            btn.disabled = false;
            btn.textContent = labelPrefix;
        } else {
            btn.textContent = `${labelPrefix} (${left}s)`;
        }
    }, 1000);
    onTickRegister(timer);
}

export async function mountSecurityPanel(panelRoot, ctx, initialData = null) {
    const { get, post, api, esc, toast, nav } = ctx;
    const ac = new AbortController();
    const { signal } = ac;
    const timers = new Set();
    const trackTimer = (id) => {
        timers.add(id);
        return id;
    };

    const [s, sessions, mfa] = initialData?.settings
        ? [
              initialData.settings,
              initialData.sessions || [],
              initialData.mfa || { enabled: false },
          ]
        : await Promise.all([
              get('/account/settings'),
              get('/account/sessions'),
              get('/account/mfa'),
          ]);

    let recoveryEmails = Array.isArray(s.recoveryEmails) ? [...s.recoveryEmails] : [];
    const hasPassword = s.hasPassword !== false;
    const pwActionLabel = hasPassword ? t('sec_change_pw_btn') : 'Thiết lập mật khẩu';

    function recoveryListHtml() {
        if (!recoveryEmails.length) {
            return `<p class="recovery-empty-note">${esc(t('sec_recovery_empty'))}</p>`;
        }
        return `<div class="recovery-email-list">${recoveryEmails
            .map(
                (r) => `<div class="recovery-email-item">
                    <div class="recovery-email-meta">
                        <strong>${esc(r.email)}</strong>
                        <span class="recovery-badge is-verified">${esc(t('sec_recovery_verified'))}</span>
                    </div>
                    <button type="button" class="secondary recovery-remove-btn" data-remove-recovery="${esc(r.id)}">Xóa</button>
                </div>`
            )
            .join('')}</div>`;
    }

    function forgotEmailOptionsHtml() {
        const list = [];
        if (ctx.user?.email) {
            list.push(ctx.user.email);
        }
        for (const r of recoveryEmails) {
            if (r?.email && r.email !== ctx.user?.email) {
                list.push(r.email);
            }
        }
        return list
            .map((email) => `<option value="${esc(email)}">${esc(email)}</option>`)
            .join('');
    }

    panelRoot.innerHTML = `
        <div class="account-panel">
            <div class="security-row" style="align-items:center">
                <div>
                    <h1 style="margin:0 0 4px">${esc(t('sec_title'))}</h1>
                    <p class="account-panel-lead" style="margin:0">${esc(t('sec_lead'))}</p>
                </div>
                <div class="security-pw-actions">
                    <button type="button" class="primary" id="open-pw-change-modal">${esc(t('sec_change_pw_btn'))}</button>
                    <button type="button" class="secondary" id="open-pw-forgot-modal">${esc(t('sec_forgot_pw_btn'))}</button>
                </div>
            </div>
        </div>

        <div class="account-panel" id="recovery-email-section">
            <div class="recovery-head">
                <div>
                    <h2>${esc(t('sec_recovery_title'))}</h2>
                    <p class="account-panel-lead" style="margin-bottom:0">${esc(t('sec_recovery_lead'))}</p>
                </div>
            </div>

            <div class="recovery-stack">
                <div id="recovery-list-box">${recoveryListHtml()}</div>
                <div class="recovery-inline-row" id="rec-add-row" ${recoveryEmails.length >= 3 ? 'hidden' : ''}>
                    <label class="recovery-email-field">
                        <span>${esc(t('sec_recovery_label'))}</span>
                        <input id="rec-email-input" type="email" maxlength="254" placeholder="${esc(t('sec_recovery_ph'))}">
                    </label>
                    <button type="button" class="primary" id="rec-add-btn">${esc(t('sec_recovery_add_btn'))}</button>
                </div>
                <p class="auth-hint" id="rec-limit-note" ${recoveryEmails.length >= 3 ? '' : 'hidden'}>Đã đạt giới hạn tối đa 3 tài khoản khôi phục.</p>
            </div>
        </div>

        <div class="account-panel">
            <div class="security-list">
                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box">${icon('shieldCheck', 'ico-md')}</div>
                        <div>
                            <h3>${esc(t('sec_2fa_title'))}</h3>
                            <p>${esc(t('sec_2fa_desc'))}</p>
                        </div>
                    </div>
                    <label class="toggle-switch" aria-label="Bật tắt xác thực hai lớp">
                        <input type="checkbox" id="sec-2fa-toggle" ${s.twoFactorEmail !== false ? 'checked' : ''}>
                        <span class="toggle-switch-track"></span>
                    </label>
                </div>

                <div class="security-row">
                    <div class="security-row-left">
                        <div class="security-icon-box is-neutral">${icon('monitor', 'ico-md')}</div>
                        <div>
                            <h3>${esc(t('sec_sessions_title'))} (${sessions.length})</h3>
                            <p>${esc(t('sec_sessions_desc'))} · ${date(sessions[0]?.expires_at || new Date())}</p>
                        </div>
                    </div>
                    ${button(t('sec_revoke_others'), 'revoke-others', 'secondary')}
                </div>
            </div>
            ${mfa.enabled ? `<div style="margin-top:14px">${button('Tắt xác thực hai bước', 'mfa-disable', 'secondary')}</div>` : ''}
        </div>

        <div class="account-panel account-danger-panel">
            <div class="security-row">
                <div class="security-row-left">
                    <div class="security-icon-box is-danger">${icon('trash', 'ico-md')}</div>
                    <div>
                        <h3>${esc(t('sec_danger_title'))}</h3>
                        <p>${esc(t('sec_danger_lead'))}</p>
                    </div>
                </div>
                <button type="button" class="danger" id="open-delete-account-btn">${esc(t('sec_delete_btn'))}</button>
            </div>
        </div>

        <!-- Popup Đổi mật khẩu / Quên mật khẩu (2 tab con) -->
        <dialog id="password-modal" class="password-modal">
            <div class="avatar-picker-head">
                <h2>Mật khẩu tài khoản</h2>
                <button type="button" id="pw-modal-close" class="avatar-picker-close" aria-label="Đóng">
                    ${icon('x', 'ico-sm')}
                </button>
            </div>
            <div class="modal-tabs" role="tablist">
                <button type="button" class="modal-tab-btn is-active" data-pw-tab="change">${esc(pwActionLabel)}</button>
                <button type="button" class="modal-tab-btn" data-pw-tab="forgot">${esc(t('sec_forgot_pw_btn'))}</button>
            </div>

            <form id="password" class="pw-modal-body is-tab pw-form-stack">
                ${
                    hasPassword
                        ? `<label>${esc(t('sec_old_pw'))}<input name="oldPassword" type="password" placeholder="••••••••" required></label>`
                        : `<div class="pw-setup-notice"><strong>Tài khoản của bạn chưa thiết lập mật khẩu.</strong><p>Bạn có thể tạo mật khẩu để đăng nhập FindBack bằng email hoặc tên đăng nhập song song với Google.</p></div>`
                }
                <div>
                    <label>${esc(t('sec_new_pw'))}
                        <div class="pw-field-wrap">
                            <input id="sec-new-pw" name="password" type="password" minlength="8" required placeholder="${esc(t('sec_new_pw_ph'))}">
                            <button type="button" class="pw-toggle-btn" id="sec-toggle-pw" aria-label="Hiện hoặc ẩn mật khẩu">${icon('eye', 'ico-sm')}</button>
                        </div>
                    </label>
                    <div class="pw-strength">
                        <div class="pw-strength-track"><div class="pw-strength-bar" id="pw-strength-bar"></div></div>
                        <span class="pw-strength-label" id="pw-strength-label">Chưa nhập</span>
                    </div>
                </div>
                <label>${esc(t('sec_confirm_pw'))}<input name="confirmPassword" type="password" minlength="8" placeholder="${esc(t('sec_confirm_pw_ph'))}" required></label>
                <div class="avatar-picker-footer" style="margin:auto -20px -20px;border-radius:0">
                    <button type="button" class="secondary pw-modal-cancel">Hủy</button>
                    <button type="submit" class="primary">${esc(pwActionLabel)}</button>
                </div>
            </form>

            <form id="pw-forgot-otp-form" class="pw-modal-body is-tab pw-form-stack" hidden>
                <div class="pw-setup-notice">
                    <strong>Khôi phục mật khẩu qua mã xác thực OTP.</strong>
                    <p>Chọn email chính hoặc email khôi phục đã xác minh để nhận mã OTP 6 chữ số, sau đó đặt mật khẩu mới.</p>
                </div>
                <label>Chọn email nhận mã xác thực
                    <select id="pw-forgot-email" name="recoveryEmail" required>${forgotEmailOptionsHtml()}</select>
                </label>
                <div class="recovery-inline-row">
                    <label class="recovery-otp-field">
                        <span>Mã xác thực OTP</span>
                        <input id="pw-forgot-otp" name="otp" inputmode="numeric" pattern="\\d{6}" maxlength="6" required placeholder="${esc(t('sec_otp_ph'))}">
                    </label>
                    <button type="button" class="secondary" id="pw-forgot-send-otp">${esc(t('sec_send_otp'))}</button>
                </div>
                <p class="auth-hint" id="pw-forgot-hint" hidden></p>
                <div class="avatar-picker-footer" style="margin:auto -20px -20px;border-radius:0">
                    <button type="button" class="secondary pw-modal-cancel">Hủy</button>
                    <button type="submit" class="primary">Xác nhận mã</button>
                </div>
            </form>
        </dialog>

        <!-- Popup đặt mật khẩu mới riêng sau khi xác nhận OTP -->
        <dialog id="new-password-modal" class="password-modal">
            <div class="avatar-picker-head">
                <h2>Đặt mật khẩu mới</h2>
                <button type="button" id="new-pw-close" class="avatar-picker-close" aria-label="Đóng">
                    ${icon('x', 'ico-sm')}
                </button>
            </div>
            <form id="new-password-form" class="pw-modal-body pw-form-stack">
                <label>${esc(t('sec_new_pw'))}<input name="password" type="password" minlength="8" required placeholder="${esc(t('sec_new_pw_ph'))}"></label>
                <label>${esc(t('sec_confirm_pw'))}<input name="confirmPassword" type="password" minlength="8" required placeholder="${esc(t('sec_confirm_pw_ph'))}"></label>
                <div class="avatar-picker-footer" style="margin:6px -20px -20px;border-radius:0">
                    <button type="button" id="new-pw-cancel" class="secondary">Hủy</button>
                    <button type="submit" class="primary">Lưu mật khẩu mới</button>
                </div>
            </form>
        </dialog>

        <!-- Popup nhập OTP khi thêm tài khoản khôi phục -->
        <dialog id="recovery-otp-modal" class="password-modal">
            <div class="avatar-picker-head">
                <h2>Xác nhận tài khoản khôi phục</h2>
                <button type="button" id="rec-modal-close" class="avatar-picker-close" aria-label="Đóng">
                    ${icon('x', 'ico-sm')}
                </button>
            </div>
            <form id="recovery-otp-modal-form" class="pw-modal-body pw-form-stack">
                <p class="account-panel-lead" style="margin:0">Nhập mã OTP 6 chữ số đã gửi tới <strong id="rec-modal-email"></strong>.</p>
                <p class="auth-hint" id="rec-modal-hint" hidden></p>
                <div class="recovery-inline-row">
                    <label class="recovery-otp-field">
                        <span>Mã OTP</span>
                        <input id="rec-modal-otp" name="otp" inputmode="numeric" pattern="\\d{6}" maxlength="6" required placeholder="${esc(t('sec_otp_ph'))}">
                    </label>
                    <button type="button" class="secondary" id="rec-modal-resend">Gửi lại</button>
                </div>
                <div class="avatar-picker-footer" style="margin:6px -20px -20px;border-radius:0">
                    <button type="button" id="rec-modal-cancel" class="secondary">Hủy</button>
                    <button type="submit" class="primary">Xác nhận thêm</button>
                </div>
            </form>
        </dialog>

        <!-- Popup cảnh báo xóa tài khoản đếm ngược 10 giây -->
        <dialog id="delete-account-dialog" class="delete-warning-dialog">
            <div class="avatar-picker-head">
                <h2>Cảnh báo xóa tài khoản</h2>
                <button type="button" id="delete-dialog-close" class="avatar-picker-close" aria-label="Đóng">
                    ${icon('x', 'ico-sm')}
                </button>
            </div>
            <form id="delete-account-form" class="delete-dialog-body">
                <div class="delete-warning-banner">
                    ${icon('alertTriangle', 'ico-md')}
                    <div>
                        <strong>Hành động này không thể hoàn tác!</strong>
                        <p>Toàn bộ thông tin định danh (email, tên đăng nhập, số điện thoại, địa chỉ, ảnh đại diện) sẽ bị xóa và tài khoản sẽ bị vô hiệu hóa vĩnh viễn ngay lập tức.</p>
                    </div>
                </div>
                ${
                    s.hasPassword !== false
                        ? '<label>Mật khẩu hiện tại để xác nhận<input name="password" type="password" required placeholder="Nhập mật khẩu của bạn"></label>'
                        : ''
                }
                <label>Lý do rời FindBack (tùy chọn)<input name="reason" maxlength="500" placeholder="Ví dụ: Không còn nhu cầu sử dụng"></label>
                <p class="delete-countdown-note" id="delete-countdown-note">Vui lòng đọc kỹ cảnh báo. Nút xác nhận sẽ mở khóa sau 10 giây.</p>
                <div class="avatar-picker-footer" style="margin:0 -20px -20px;border-radius:0">
                    <button type="button" id="delete-dialog-cancel" class="secondary">Hủy</button>
                    <button type="submit" id="delete-confirm-btn" class="danger" disabled>Xác nhận xóa (10s)</button>
                </div>
            </form>
        </dialog>
    `;

    // Password modal wiring
    const pwModal = panelRoot.querySelector('#password-modal');
    const pwChangeForm = panelRoot.querySelector('#password');
    const pwForgotForm = panelRoot.querySelector('#pw-forgot-otp-form');
    const pwForgotSelect = panelRoot.querySelector('#pw-forgot-email');
    const pwForgotSendBtn = panelRoot.querySelector('#pw-forgot-send-otp');
    const pwForgotHint = panelRoot.querySelector('#pw-forgot-hint');
    const newPwModal = panelRoot.querySelector('#new-password-modal');
    const newPwForm = panelRoot.querySelector('#new-password-form');
    let activeResetToken = '';

    function switchPwTab(tab) {
        const isForgot = tab === 'forgot';
        for (const b of pwModal?.querySelectorAll('[data-pw-tab]') || []) {
            b.classList.toggle('is-active', b.dataset.pwTab === tab);
        }
        if (pwChangeForm) pwChangeForm.hidden = isForgot;
        if (pwForgotForm) pwForgotForm.hidden = !isForgot;
    }

    function openPwModal(tab) {
        switchPwTab(tab);
        if (pwForgotSelect) pwForgotSelect.innerHTML = forgotEmailOptionsHtml();
        if (pwModal?.isConnected && !pwModal.open) pwModal.showModal();
    }

    function closePwModal() {
        pwChangeForm?.reset();
        pwForgotForm?.reset();
        if (pwForgotHint) pwForgotHint.hidden = true;
        if (pwModal?.open) pwModal.close();
    }

    panelRoot
        .querySelector('#open-pw-change-modal')
        ?.addEventListener('click', () => openPwModal('change'), { signal });
    panelRoot
        .querySelector('#open-pw-forgot-modal')
        ?.addEventListener('click', () => openPwModal('forgot'), { signal });
    panelRoot.querySelector('#pw-modal-close')?.addEventListener('click', closePwModal, { signal });
    for (const c of panelRoot.querySelectorAll('.pw-modal-cancel')) {
        c.addEventListener('click', closePwModal, { signal });
    }
    pwModal?.addEventListener('click', (e) => { if (e.target === pwModal) closePwModal(); }, { signal });
    pwModal?.addEventListener(
        'click',
        (e) => {
            const tabBtn = e.target.closest('[data-pw-tab]');
            if (tabBtn) switchPwTab(tabBtn.dataset.pwTab);
        },
        { signal }
    );

    const newPw = panelRoot.querySelector('#sec-new-pw');
    const togglePw = panelRoot.querySelector('#sec-toggle-pw');
    const bar = panelRoot.querySelector('#pw-strength-bar');
    const lbl = panelRoot.querySelector('#pw-strength-label');

    if (togglePw && newPw) {
        togglePw.addEventListener(
            'click',
            () => {
                const show = newPw.type === 'password';
                newPw.type = show ? 'text' : 'password';
                togglePw.innerHTML = icon(show ? 'eyeOff' : 'eye', 'ico-sm');
            },
            { signal }
        );
    }

    if (newPw && bar && lbl) {
        newPw.addEventListener(
            'input',
            () => {
                const st = passwordStrength(newPw.value);
                bar.className = 'pw-strength-bar ' + st.cls;
                lbl.textContent = st.text;
            },
            { signal }
        );
    }

    pwForgotSendBtn?.addEventListener(
        'click',
        async () => {
            const email = (pwForgotSelect?.value || '').trim().toLowerCase();
            if (!email) {
                toast('Không có email khả dụng.');
                return;
            }
            pwForgotSendBtn.disabled = true;
            try {
                const res = await post('/account/password/recovery-otp', { recoveryEmail: email });
                if (pwForgotHint) {
                    pwForgotHint.hidden = false;
                    pwForgotHint.className = 'auth-hint is-success';
                    pwForgotHint.textContent = res.devCode
                        ? `Mã OTP thử nghiệm (dev): ${res.devCode}`
                        : `Đã gửi mã OTP 6 chữ số tới ${email}.`;
                }
                toast('Đã gửi mã OTP.');
                startCooldown(pwForgotSendBtn, t('sec_send_otp'), res.cooldownSeconds || 60, trackTimer);
            } catch (err) {
                pwForgotSendBtn.disabled = false;
                toast(err.message);
            }
        },
        { signal }
    );

    function closeNewPwModal() {
        activeResetToken = '';
        newPwForm?.reset();
        if (newPwModal?.open) newPwModal.close();
    }
    panelRoot.querySelector('#new-pw-close')?.addEventListener('click', closeNewPwModal, { signal });
    panelRoot.querySelector('#new-pw-cancel')?.addEventListener('click', closeNewPwModal, { signal });
    newPwModal?.addEventListener('click', (e) => { if (e.target === newPwModal) closeNewPwModal(); }, { signal });

    // Recovery emails + OTP modal
    const recListBox = panelRoot.querySelector('#recovery-list-box');
    const recAddRow = panelRoot.querySelector('#rec-add-row');
    const recLimitNote = panelRoot.querySelector('#rec-limit-note');
    const recEmailInput = panelRoot.querySelector('#rec-email-input');
    const recAddBtn = panelRoot.querySelector('#rec-add-btn');
    const recOtpModal = panelRoot.querySelector('#recovery-otp-modal');
    const recModalEmailEl = panelRoot.querySelector('#rec-modal-email');
    const recModalHint = panelRoot.querySelector('#rec-modal-hint');
    const recModalForm = panelRoot.querySelector('#recovery-otp-modal-form');
    const recModalResend = panelRoot.querySelector('#rec-modal-resend');
    let pendingRecoveryEmail = '';

    function refreshRecoveryListUI() {
        if (recListBox) recListBox.innerHTML = recoveryListHtml();
        const atLimit = recoveryEmails.length >= 3;
        if (recAddRow) recAddRow.hidden = atLimit;
        if (recLimitNote) recLimitNote.hidden = !atLimit;
        if (pwForgotSelect) pwForgotSelect.innerHTML = forgotEmailOptionsHtml();
        writeSettingsCache(ctx.user?.id, {
            settings: { ...s, recoveryEmails },
        });
    }

    function closeRecModal() {
        recModalForm?.reset();
        if (recModalHint) recModalHint.hidden = true;
        if (recOtpModal?.open) recOtpModal.close();
    }

    async function sendAddRecoveryOtp(email) {
        const res = await post('/account/recovery-email/otp', { recoveryEmail: email });
        pendingRecoveryEmail = email;
        if (recModalEmailEl) recModalEmailEl.textContent = email;
        if (recModalHint) {
            recModalHint.hidden = false;
            recModalHint.className = 'auth-hint is-success';
            recModalHint.textContent = res.devCode
                ? `Mã OTP thử nghiệm (dev): ${res.devCode}`
                : `Đã gửi mã OTP tới ${email}.`;
        }
        return res;
    }

    recAddBtn?.addEventListener(
        'click',
        async () => {
            const email = (recEmailInput?.value || '').trim().toLowerCase();
            if (!email || !/^\S+@[^\s@]+\.[^\s@]+$/.test(email)) {
                toast('Vui lòng nhập email khôi phục hợp lệ.');
                recEmailInput?.focus();
                return;
            }
            recAddBtn.disabled = true;
            try {
                const res = await sendAddRecoveryOtp(email);
                recModalForm?.reset();
                if (recOtpModal?.isConnected && !recOtpModal.open) recOtpModal.showModal();
                startCooldown(recModalResend, 'Gửi lại', res.cooldownSeconds || 60, trackTimer);
                toast('Đã gửi mã OTP xác nhận.');
            } catch (err) {
                toast(err.message);
            } finally {
                recAddBtn.disabled = false;
            }
        },
        { signal }
    );

    recModalResend?.addEventListener(
        'click',
        async () => {
            if (!pendingRecoveryEmail) return;
            recModalResend.disabled = true;
            try {
                const res = await sendAddRecoveryOtp(pendingRecoveryEmail);
                startCooldown(recModalResend, 'Gửi lại', res.cooldownSeconds || 60, trackTimer);
                toast('Đã gửi lại mã OTP.');
            } catch (err) {
                recModalResend.disabled = false;
                toast(err.message);
            }
        },
        { signal }
    );

    panelRoot.querySelector('#rec-modal-close')?.addEventListener('click', closeRecModal, { signal });
    panelRoot.querySelector('#rec-modal-cancel')?.addEventListener('click', closeRecModal, { signal });
    recOtpModal?.addEventListener('click', (e) => { if (e.target === recOtpModal) closeRecModal(); }, { signal });

    recListBox?.addEventListener(
        'click',
        async (ev) => {
            const rmBtn = ev.target.closest('[data-remove-recovery]');
            if (!rmBtn || rmBtn.disabled) return;
            rmBtn.disabled = true;
            try {
                const res = await api('/account/recovery-emails/' + rmBtn.dataset.removeRecovery, 'DELETE');
                recoveryEmails = Array.isArray(res.data?.recoveryEmails) ? res.data.recoveryEmails : [];
                refreshRecoveryListUI();
                toast('Đã xóa tài khoản khôi phục.');
            } catch (err) {
                toast(err.message);
                rmBtn.disabled = false;
            }
        },
        { signal }
    );

    // 2FA toggle
    const twoFa = panelRoot.querySelector('#sec-2fa-toggle');
    twoFa?.addEventListener(
        'change',
        async () => {
            try {
                const updated = await api('/account/settings', 'PATCH', {
                    twoFactorEmail: twoFa.checked,
                });
                writeSettingsCache(ctx.user?.id, { settings: updated.data });
                toast('Đã cập nhật trạng thái xác thực hai lớp.');
            } catch (err) {
                twoFa.checked = !twoFa.checked;
                toast(err.message);
            }
        },
        { signal }
    );

    // Account deletion 10s countdown dialog
    const openDeleteBtn = panelRoot.querySelector('#open-delete-account-btn');
    const deleteDialog = panelRoot.querySelector('#delete-account-dialog');
    const deleteCloseBtn = panelRoot.querySelector('#delete-dialog-close');
    const deleteCancelBtn = panelRoot.querySelector('#delete-dialog-cancel');
    const deleteConfirmBtn = panelRoot.querySelector('#delete-confirm-btn');
    const deleteCountdownNote = panelRoot.querySelector('#delete-countdown-note');
    const deleteForm = panelRoot.querySelector('#delete-account-form');
    let countdownTimer = null;

    function stopDeleteCountdown() {
        if (countdownTimer) {
            clearInterval(countdownTimer);
            timers.delete(countdownTimer);
            countdownTimer = null;
        }
    }

    function closeDeleteDialog() {
        stopDeleteCountdown();
        deleteForm?.reset();
        if (deleteDialog?.open) deleteDialog.close();
    }

    openDeleteBtn?.addEventListener(
        'click',
        () => {
            if (!deleteDialog) return;
            stopDeleteCountdown();
            deleteForm?.reset();
            let left = 10;
            if (deleteConfirmBtn) {
                deleteConfirmBtn.disabled = true;
                deleteConfirmBtn.textContent = `Xác nhận xóa (${left}s)`;
            }
            if (deleteCountdownNote) {
                deleteCountdownNote.textContent = `Vui lòng đọc kỹ cảnh báo. Nút xác nhận sẽ mở khóa sau ${left} giây.`;
            }
            if (deleteDialog?.isConnected && !deleteDialog.open) deleteDialog.showModal();
            countdownTimer = trackTimer(
                setInterval(() => {
                    left -= 1;
                    if (left <= 0) {
                        stopDeleteCountdown();
                        if (deleteConfirmBtn) {
                            deleteConfirmBtn.disabled = false;
                            deleteConfirmBtn.textContent = 'Xác nhận xóa tài khoản';
                        }
                        if (deleteCountdownNote) {
                            deleteCountdownNote.textContent =
                                'Bạn đã có thể xác nhận xóa vĩnh viễn tài khoản.';
                        }
                    } else {
                        if (deleteConfirmBtn) deleteConfirmBtn.textContent = `Xác nhận xóa (${left}s)`;
                        if (deleteCountdownNote) {
                            deleteCountdownNote.textContent = `Vui lòng đọc kỹ cảnh báo. Nút xác nhận sẽ mở khóa sau ${left} giây.`;
                        }
                    }
                }, 1000)
            );
        },
        { signal }
    );

    deleteCloseBtn?.addEventListener('click', closeDeleteDialog, { signal });
    deleteCancelBtn?.addEventListener('click', closeDeleteDialog, { signal });
    deleteDialog?.addEventListener('click', (ev) => { if (ev.target === deleteDialog) closeDeleteDialog(); }, { signal });
    deleteDialog?.addEventListener('cancel', (ev) => { ev.preventDefault(); closeDeleteDialog(); }, { signal });

    handle(
        panelRoot,
        ctx,
        async (f, b) => {
        if (f.id === 'password') {
            if (b.password !== b.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
            await post('/account/password/change', b);
            if (bar && lbl) {
                bar.className = 'pw-strength-bar';
                lbl.textContent = 'Chưa nhập';
            }
            closePwModal();
            if (!hasPassword) {
                const nextSettings = { ...s, hasPassword: true };
                writeSettingsCache(ctx.user?.id, { settings: nextSettings });
                toast('Đã thiết lập mật khẩu thành công.');
                await mountSecurityPanel(panelRoot, ctx, {
                    settings: nextSettings,
                    sessions,
                    mfa,
                });
            } else {
                toast('Đã cập nhật mật khẩu mới.');
            }
            return;
        }
        if (f.id === 'pw-forgot-otp-form') {
            const res = await post('/account/password/recovery-otp/verify', {
                recoveryEmail: b.recoveryEmail,
                otp: b.otp,
            });
            activeResetToken = res.resetToken;
            closePwModal();
            newPwForm?.reset();
            if (newPwModal?.isConnected && !newPwModal.open) newPwModal.showModal();
            return;
        }
        if (f.id === 'new-password-form') {
            if (b.password !== b.confirmPassword) throw Error('Mật khẩu xác nhận không khớp.');
            await post('/account/password/recovery-reset', {
                resetToken: activeResetToken,
                password: b.password,
                confirmPassword: b.confirmPassword,
            });
            closeNewPwModal();
            toast('Đã đặt lại mật khẩu mới.');
            return;
        }
        if (f.id === 'recovery-otp-modal-form') {
            const res = await post('/account/recovery-email/verify', {
                recoveryEmail: pendingRecoveryEmail,
                otp: b.otp,
            });
            recoveryEmails = Array.isArray(res.recoveryEmails) ? res.recoveryEmails : recoveryEmails;
            if (recEmailInput) recEmailInput.value = '';
            refreshRecoveryListUI();
            closeRecModal();
            toast('Đã thêm tài khoản khôi phục.');
            return;
        }
        if (f.id === 'delete-account-form') {
            if (deleteConfirmBtn?.disabled) return;
            await post('/account/delete-request', {
                password: b.password || '',
                reason: b.reason || 'Người dùng tự xóa tài khoản',
            });
            closeDeleteDialog();
            clearSettingsCache();
            setSession(null, null);
            ctx.user = null;
            header();
            toast('Tài khoản của bạn đã được xóa và đăng xuất.');
            nav('/', true);
        }
    },
    { signal }
    );

    click(
        panelRoot,
        ctx,
        async (b) => {
            const a = b.dataset.v2;
            if (a === 'revoke-others') {
                const others = sessions.filter((x) => !x.current);
                if (!others.length) {
                    toast('Không có phiên đăng nhập nào khác.');
                    return;
                }
                for (const x of others) {
                    await api('/account/sessions/' + x.id, 'DELETE');
                }
                toast('Đã đăng xuất tất cả thiết bị khác.');
                await mountSecurityPanel(panelRoot, ctx);
            } else if (a === 'mfa-disable') {
                toast('Tính năng tắt MFA đang được xử lý tại xác thực hai bước.');
            }
        },
        { signal }
    );

    return () => {
        ac.abort();
        for (const id of timers) clearInterval(id);
        timers.clear();
    };
}

export async function account(root, ctx) {
    root.innerHTML = accountShell('security', ctx.user, '<div class="loading">Đang tải…</div>');
    const main = root.querySelector('.account-workspace-main');
    return mountSecurityPanel(main, ctx);
}
