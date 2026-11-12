const KEY = 'findback:pending-registration';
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
