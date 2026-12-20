const TIME_ZONE = 'Asia/Ho_Chi_Minh';

export function intlLocale(loc = 'vi') {
    return loc === 'en' ? 'en-US' : 'vi-VN';
}

function resolveLoc(loc) {
    if (loc === 'en' || loc === 'vi') return loc;
    try {
        const stored = localStorage.getItem('fb_locale');
        if (stored === 'en' || stored === 'vi') return stored;
    } catch {}
    return typeof document !== 'undefined' && document.documentElement.lang === 'en' ? 'en' : 'vi';
}

export function formatNumber(value, options = {}, loc) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '0';
    return new Intl.NumberFormat(intlLocale(resolveLoc(loc)), options).format(n);
}

export function formatDateTime(iso, options = {}, loc) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return new Intl.DateTimeFormat(intlLocale(resolveLoc(loc)), {
        timeZone: TIME_ZONE,
        dateStyle: 'short',
        timeStyle: 'short',
        ...options,
    }).format(d);
}

export function formatDate(iso, options = {}, loc) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(intlLocale(resolveLoc(loc)), {
        timeZone: TIME_ZONE,
        dateStyle: 'short',
        ...options,
    }).format(d);
}

export function formatTime(iso, options = {}, loc) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(intlLocale(resolveLoc(loc)), {
        timeZone: TIME_ZONE,
        hour: '2-digit',
        minute: '2-digit',
        ...options,
    }).format(d);
}

export function formatRelativeTime(iso, loc) {
    const resolved = resolveLoc(loc);
    const rtf = new Intl.RelativeTimeFormat(intlLocale(resolved), { numeric: 'auto' });
    if (!iso) return rtf.format(0, 'minute');
    const diffMs = Date.now() - Date.parse(iso);
    if (!Number.isFinite(diffMs)) return '';
    if (diffMs < 60000) return rtf.format(0, 'second');
    const mins = Math.floor(diffMs / 60000);
    if (mins < 60) return rtf.format(-mins, 'minute');
    const hours = Math.floor(mins / 60);
    if (hours < 24) return rtf.format(-hours, 'hour');
    const days = Math.floor(hours / 24);
    if (days < 30) return rtf.format(-days, 'day');
    return formatDate(iso, {}, resolved);
}
