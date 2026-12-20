import { icon } from '../icons.js';
import { t } from '../../utils/preferences.js';

export const nativeValueDesc = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    'value'
);
export const nativeIndexDesc = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    'selectedIndex'
);

export function selectedDisplay(select) {
    const opt = select.selectedOptions?.[0] || select.options?.[select.selectedIndex] || null;
    return {
        text: opt ? opt.textContent.trim() : '',
        isPlaceholder: !opt || opt.value === '',
    };
}

function createSearchBar() {
    const searchWrap = document.createElement('div');
    searchWrap.className = 'fb-select-search';
    searchWrap.innerHTML = `${icon('search', 'ico-xs', '2')}`;
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.placeholder = t('select.searchPh');
    searchInput.setAttribute('aria-label', t('select.searchAria'));
    searchWrap.appendChild(searchInput);
    return { searchWrap, searchInput };
}

function createOptionButton(opt, select, onPick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'fb-select-option';
    btn.setAttribute('role', 'option');
    btn.dataset.value = opt.value;
    btn.disabled = Boolean(opt.disabled);
    const isSelected = opt.selected || opt.value === select.value;
    btn.classList.toggle('is-selected', isSelected);
    btn.setAttribute('aria-selected', String(isSelected));

    const labelSpan = document.createElement('span');
    labelSpan.className = 'fb-select-option-label';
    labelSpan.textContent = opt.textContent.trim();
    btn.appendChild(labelSpan);

    if (isSelected) {
        const checkWrap = document.createElement('span');
        checkWrap.className = 'fb-select-check';
        checkWrap.innerHTML = icon('check', 'ico-xs', '2.2');
        btn.appendChild(checkWrap);
    }

    btn.addEventListener('click', () => {
        if (opt.disabled) return;
        onPick(opt.value);
    });
    return btn;
}

function bindMenuSearch(searchInput, optionButtons, groups, emptyEl) {
    if (!searchInput) return;
    searchInput.addEventListener('input', () => {
        const q = searchInput.value.trim().toLocaleLowerCase('vi');
        let anyVisible = false;
        for (const item of optionButtons) {
            const match = !q || item.text.includes(q);
            item.btn.hidden = !match;
            if (match) anyVisible = true;
        }
        for (const g of groups) {
            g.groupWrap.hidden = !g.items.some((x) => !x.btn.hidden);
        }
        emptyEl.hidden = anyVisible;
    });
}

function bindMenuKeyboard(menu, optionButtons) {
    menu.addEventListener('keydown', (ev) => {
        const items = optionButtons
            .filter((x) => !x.btn.hidden && !x.btn.disabled)
            .map((x) => x.btn);
        if (!items.length) return;
        const idx = items.indexOf(document.activeElement);
        if (ev.key === 'ArrowDown') {
            ev.preventDefault();
            items[(idx + 1) % items.length]?.focus();
        } else if (ev.key === 'ArrowUp') {
            ev.preventDefault();
            items[(idx - 1 + items.length) % items.length]?.focus();
        } else if (ev.key === 'Home') {
            ev.preventDefault();
            items[0]?.focus();
        } else if (ev.key === 'End') {
            ev.preventDefault();
            items[items.length - 1]?.focus();
        }
    });
}

function populateOptions(select, list, onPick) {
    const groups = [];
    const optionButtons = [];
    const addOpt = (opt) => {
        const btn = createOptionButton(opt, select, onPick);
        const entry = { btn, text: opt.textContent.trim().toLocaleLowerCase('vi') };
        optionButtons.push(entry);
        return entry;
    };

    for (const child of select.children) {
        if (child.tagName === 'OPTGROUP') {
            const groupWrap = document.createElement('div');
            groupWrap.className = 'fb-select-group';
            const label = document.createElement('div');
            label.className = 'fb-select-group-label';
            label.textContent = child.label || '';
            groupWrap.appendChild(label);

            const items = [];
            for (const opt of child.children) {
                if (opt.tagName !== 'OPTION') continue;
                const entry = addOpt(opt);
                groupWrap.appendChild(entry.btn);
                items.push(entry);
            }
            if (items.length) {
                groups.push({ groupWrap, items });
                list.appendChild(groupWrap);
            }
        } else if (child.tagName === 'OPTION') {
            list.appendChild(addOpt(child).btn);
        }
    }
    return { groups, optionButtons };
}

export function buildMenu(select, syncTrigger, closeMenu) {
    const menu = document.createElement('div');
    menu.className = 'fb-select-menu';
    menu.setAttribute('role', 'listbox');

    let searchInput = null;
    if (select.options.length > 10) {
        const search = createSearchBar();
        searchInput = search.searchInput;
        menu.appendChild(search.searchWrap);
    }

    const list = document.createElement('div');
    list.className = 'fb-select-list';
    const emptyEl = document.createElement('div');
    emptyEl.className = 'fb-select-empty';
    emptyEl.textContent = t('select.empty');
    emptyEl.hidden = true;

    const onPick = (value) => {
        const changed = select.value !== value;
        nativeValueDesc.set.call(select, value);
        syncTrigger();
        closeMenu({ focusTrigger: true });
        if (changed) {
            select.dispatchEvent(new Event('input', { bubbles: true }));
            select.dispatchEvent(new Event('change', { bubbles: true }));
        }
    };

    const { groups, optionButtons } = populateOptions(select, list, onPick);
    list.appendChild(emptyEl);
    menu.appendChild(list);

    bindMenuSearch(searchInput, optionButtons, groups, emptyEl);
    bindMenuKeyboard(menu, optionButtons);
    return { menu, searchInput, list };
}
