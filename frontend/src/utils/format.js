import { formatDate, formatRelativeTime, formatTime } from '../i18n/intl.js';

export function relativeTime(iso) {
    return formatRelativeTime(iso);
}

export function formatPhoneDisplay(raw) {
    const digits = String(raw || '').trim();
    if (!digits) return '';
    if (/^0\d{9}$/.test(digits)) {
        return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7)}`;
    }
    return digits;
}

export function formatShortTime(iso) {
    return formatTime(iso);
}

export function formatShortDate(iso) {
    return formatDate(iso);
}
