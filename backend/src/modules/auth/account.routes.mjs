import {
    getSettings,
    updateSettings,
    requestVerification,
    verifyEmail,
    requestPasswordReset,
    resetPassword,
    changePassword,
    requestRecoveryEmailOtp,
    verifyRecoveryEmailOtp,
    deleteRecoveryEmail,
    requestRecoveryPasswordOtp,
    verifyRecoveryPasswordOtp,
    resetPasswordByRecoveryOtp,
    listSessions,
    revokeSession,
    exportAccount,
    requestDeletion,
    listDeletionRequests,
    listEmailJobs,
} from './account.controller.mjs';
import { supabaseConfig } from '../../integrations/supabase/client.mjs';

export function registerAccounts(route) {
    route('GET', '/supabase/config', 'public', async () => supabaseConfig());
    route('GET', '/account/settings', 'user', getSettings);
    route('PATCH', '/account/settings', 'user', updateSettings);
    route('POST', '/account/verify/request', 'user', requestVerification);
    route('POST', '/account/verify', 'public', verifyEmail);
    route('POST', '/account/password/request', 'public', requestPasswordReset);
    route('POST', '/account/password/reset', 'public', resetPassword);
    route('POST', '/account/password/change', 'user', changePassword);
    route('POST', '/account/recovery-email/otp', 'user', requestRecoveryEmailOtp);
    route('POST', '/account/recovery-email/verify', 'user', verifyRecoveryEmailOtp);
    route('DELETE', '/account/recovery-emails/:rid', 'user', deleteRecoveryEmail);
    route('POST', '/account/password/recovery-otp', 'public', requestRecoveryPasswordOtp);
    route('POST', '/account/password/recovery-otp/verify', 'public', verifyRecoveryPasswordOtp);
    route('POST', '/account/password/recovery-reset', 'public', resetPasswordByRecoveryOtp);
    route('GET', '/account/sessions', 'user', listSessions);
    route('DELETE', '/account/sessions/:sid', 'user', revokeSession);
    route('GET', '/account/export', 'user', exportAccount);
    route('POST', '/account/delete-request', 'user', requestDeletion);
    route('GET', '/admin/deletion-requests', 'admin', listDeletionRequests);
    route('GET', '/admin/email-jobs', 'admin', listEmailJobs);
}
