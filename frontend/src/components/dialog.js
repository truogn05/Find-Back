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

export function choose(title, note = '', buttons = []) {
    return new Promise((resolve) => {
        let dlg = document.getElementById('choice-dialog');
        if (!dlg) {
            dlg = document.createElement('dialog');
            dlg.id = 'choice-dialog';
            dlg.className = 'fb-choice-dialog';
            document.body.appendChild(dlg);
        }
        dlg.replaceChildren();

        const box = document.createElement('div');
        box.className = 'fb-choice-box';

        const h2 = document.createElement('h2');
        h2.textContent = title;
        box.appendChild(h2);

        if (note) {
            const p = document.createElement('p');
            p.textContent = note;
            box.appendChild(p);
        }

        const actions = document.createElement('div');
        actions.className = 'fb-choice-actions';

        let settled = false;
        const finish = (val) => {
            if (settled) return;
            settled = true;
            if (dlg.open) dlg.close();
            resolve(val);
        };

        for (const item of buttons) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = item.cls || 'secondary';
            b.textContent = item.label;
            b.onclick = () => finish(item.value);
            actions.appendChild(b);
        }
        box.appendChild(actions);
        dlg.appendChild(box);

        dlg.oncancel = (ev) => {
            ev.preventDefault();
            finish(null);
        };
        dlg.onclose = () => finish(null);
        dlg.showModal();
    });
}
