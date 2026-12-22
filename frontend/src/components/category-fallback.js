import { icon, categoryIconName } from './icons.js';

export function categoryVariant(name = '') {
    const raw = String(name || '');
    if (raw.includes('Ví')) return 'wallets';
    if (raw.includes('Điện thoại')) return 'electronics';
    if (raw.includes('Thú cưng')) return 'pets';
    if (raw.includes('Chìa khóa')) return 'keys';
    if (raw.includes('Balo')) return 'bags';
    if (raw.includes('Trang sức')) return 'jewelry';
    return 'other';
}

export function renderCategoryFallback(categoryName = '', { size = 'card', extraClass = '' } = {}) {
    const variant = categoryVariant(categoryName);
    const iconName = categoryIconName(categoryName);
    const extra = extraClass ? ` ${extraClass}` : '';
    return `<div class="cat-fallback cat-fallback--${variant} cat-fallback--${size}${extra}" aria-hidden="true">${icon(iconName, 'cat-fallback-ico', '1.75')}</div>`;
}
