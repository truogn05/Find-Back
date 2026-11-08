import { $ } from '../utils/dom.js';
import { fm } from './ui.js';

let dialogResolve;
export function ask(title, note = '', need = true) {
    return new Promise((resolve) => {
        dialogResolve = resolve;
        $('#dialog-title').textContent = title;
        $('#dialog-note').textContent = note;
        const f = $('#dialog-field');
        f.style.display = need ? 'flex' : 'none';
        f.querySelector('textarea').required = need;
        f.querySelector('textarea').value = '';
        $('#dialog').showModal();
    });
}
$('#dialog-cancel').onclick = () => $('#dialog').close();
$('#dialog').addEventListener('close', () => {
    dialogResolve?.(null);
    dialogResolve = null;
});
$('#dialog-form').onsubmit = (e) => {
    e.preventDefault();
    const resolve = dialogResolve;
    dialogResolve = null;
    $('#dialog').close();
    resolve?.(fm(e.target));
};
