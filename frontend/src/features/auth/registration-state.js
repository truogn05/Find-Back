const KEY = 'findback:pending-registration';
const VERIFIED_KEY = 'fb_reg_pending';
let pending = null;
try {
    pending = JSON.parse(sessionStorage.getItem(KEY) || 'null');
} catch {
    // Registration can still work in this tab when storage is unavailable.
}
export function registration() {
    return pending;
}
export function setRegistration(value) {
    pending = value ? { ...value, resendAt: Date.now() + value.resendAfter * 1000 } : null;
    try {
        if (pending) sessionStorage.setItem(KEY, JSON.stringify(pending));
        else sessionStorage.removeItem(KEY);
    } catch {}
}

let verifiedPending = null;
try {
    verifiedPending = JSON.parse(sessionStorage.getItem(VERIFIED_KEY) || 'null');
} catch {}

export function getPendingRegistration() {
    if (verifiedPending) return verifiedPending;
    try {
        verifiedPending = JSON.parse(sessionStorage.getItem(VERIFIED_KEY) || 'null');
    } catch {}
    return verifiedPending;
}

export function setPendingRegistration(data) {
    verifiedPending = data || null;
    try {
        if (verifiedPending) sessionStorage.setItem(VERIFIED_KEY, JSON.stringify(verifiedPending));
        else sessionStorage.removeItem(VERIFIED_KEY);
    } catch {}
}

export function clearPendingRegistration() {
    verifiedPending = null;
    try {
        sessionStorage.removeItem(VERIFIED_KEY);
    } catch {}
}
