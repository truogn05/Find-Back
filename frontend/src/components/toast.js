import { $ } from '../utils/dom.js';

let toastTimer;
export function toast(t) {
    const x = $('#toast');
    x.textContent = t;
    x.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => x.classList.remove('show'), 4500);
}
