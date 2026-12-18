export function wireDeleteDialog(panelRoot, { signal, timers, trackTimer }) {
    const openDeleteBtn = panelRoot.querySelector('#open-delete-account-btn');
    const deleteDialog = panelRoot.querySelector('#delete-account-dialog');
    const deleteCloseBtn = panelRoot.querySelector('#delete-dialog-close');
    const deleteCancelBtn = panelRoot.querySelector('#delete-dialog-cancel');
    const deleteConfirmBtn = panelRoot.querySelector('#delete-confirm-btn');
    const deleteCountdownNote = panelRoot.querySelector('#delete-countdown-note');
    const deleteForm = panelRoot.querySelector('#delete-account-form');
    let countdownTimer = null;

    const stopCountdown = () => {
        if (!countdownTimer) return;
        clearInterval(countdownTimer);
        timers.delete(countdownTimer);
        countdownTimer = null;
    };
    const closeDeleteDialog = () => {
        stopCountdown();
        deleteForm?.reset();
        if (deleteDialog?.open) deleteDialog.close();
    };
    const updateCountdown = (left) => {
        if (left <= 0) {
            stopCountdown();
            if (deleteConfirmBtn) {
                deleteConfirmBtn.disabled = false;
                deleteConfirmBtn.textContent = 'Xác nhận xóa tài khoản';
            }
            if (deleteCountdownNote) {
                deleteCountdownNote.textContent = 'Bạn đã có thể xác nhận xóa vĩnh viễn tài khoản.';
            }
            return;
        }
        if (deleteConfirmBtn) deleteConfirmBtn.textContent = `Xác nhận xóa (${left}s)`;
        if (deleteCountdownNote) {
            deleteCountdownNote.textContent = `Vui lòng đọc kỹ cảnh báo. Nút xác nhận sẽ mở khóa sau ${left} giây.`;
        }
    };

    openDeleteBtn?.addEventListener('click', () => {
        if (!deleteDialog) return;
        stopCountdown();
        deleteForm?.reset();
        let left = 10;
        if (deleteConfirmBtn) deleteConfirmBtn.disabled = true;
        updateCountdown(left);
        if (deleteDialog.isConnected && !deleteDialog.open) deleteDialog.showModal();
        countdownTimer = trackTimer(setInterval(() => updateCountdown(--left), 1000));
    }, { signal });

    deleteCloseBtn?.addEventListener('click', closeDeleteDialog, { signal });
    deleteCancelBtn?.addEventListener('click', closeDeleteDialog, { signal });
    deleteDialog?.addEventListener('click', (ev) => ev.target === deleteDialog && closeDeleteDialog(), { signal });
    deleteDialog?.addEventListener('cancel', (ev) => {
        ev.preventDefault();
        closeDeleteDialog();
    }, { signal });

    return {
        closeDeleteDialog,
        isConfirmDisabled: () => Boolean(deleteConfirmBtn?.disabled),
    };
}
