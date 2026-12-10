import { icon } from './icons.js';

const nativeValueDesc = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
const nativeIndexDesc = Object.getOwnPropertyDescriptor(
    HTMLSelectElement.prototype,
    'selectedIndex'
);

let activeState = null;
let globalBound = false;
let observerStarted = false;

function positionMenu(menu, trigger) {
    const rect = trigger.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 196), vw - 16);
    const left = Math.min(Math.max(8, rect.left), vw - width - 8);
    const spaceBelow = vh - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUp = spaceBelow < 220 && spaceAbove > spaceBelow;

    menu.style.width = `${width}px`;
    menu.style.left = `${left}px`;
    menu.classList.toggle('is-up', openUp);

    if (openUp) {
        menu.style.top = 'auto';
        menu.style.bottom = `${vh - rect.top + 6}px`;
        menu.style.maxHeight = `${Math.max(160, Math.min(320, spaceAbove))}px`;
    } else {
        menu.style.bottom = 'auto';
        menu.style.top = `${rect.bottom + 6}px`;
        menu.style.maxHeight = `${Math.max(160, Math.min(320, spaceBelow))}px`;
    }
}

export function closeActiveSelectMenu({ focusTrigger = false } = {}) {
    if (!activeState) return;
    const { menu, trigger } = activeState;
    activeState = null;
    trigger.classList.remove('is-open');
    trigger.setAttribute('aria-expanded', 'false');
    menu.remove();
    if (focusTrigger && trigger.isConnected && !trigger.disabled) {
        trigger.focus();
    }
}

function bindGlobalListeners() {
    if (globalBound) return;
    globalBound = true;

    document.addEventListener(
        'mousedown',
        (ev) => {
            if (!activeState) return;
            if (
                activeState.menu.contains(ev.target) ||
                activeState.trigger.contains(ev.target)
            ) {
                return;
            }
            closeActiveSelectMenu();
        },
        true
    );

    document.addEventListener('keydown', (ev) => {
        if (!activeState) return;
        if (ev.key === 'Escape') {
            ev.preventDefault();
            closeActiveSelectMenu({ focusTrigger: true });
        }
    });

    window.addEventListener(
        'resize',
        () => {
            if (!activeState) return;
            if (!activeState.trigger.isConnected) {
                closeActiveSelectMenu();
                return;
            }
            positionMenu(activeState.menu, activeState.trigger);
        },
        { passive: true }
    );

    window.addEventListener(
        'scroll',
        (ev) => {
            if (!activeState) return;
            if (activeState.menu.contains(ev.target)) return;
            if (!activeState.trigger.isConnected) {
                closeActiveSelectMenu();
                return;
            }
            positionMenu(activeState.menu, activeState.trigger);
        },
        true
    );
}

function selectedDisplay(select) {
    const opt = select.selectedOptions?.[0] || select.options?.[select.selectedIndex] || null;
    return {
        text: opt ? opt.textContent.trim() : '',
        isPlaceholder: !opt || opt.value === '',
    };
}

function buildMenu(select, trigger, syncTrigger) {
    const menu = document.createElement('div');
    menu.className = 'fb-select-menu';
    menu.setAttribute('role', 'listbox');

    const totalOptions = select.options.length;
    let searchInput = null;
    if (totalOptions > 10) {
        const searchWrap = document.createElement('div');
        searchWrap.className = 'fb-select-search';
        searchWrap.innerHTML = `${icon('search', 'ico-xs', '2')}`;
        searchInput = document.createElement('input');
        searchInput.type = 'text';
        searchInput.placeholder = 'Tìm nhanh…';
        searchInput.setAttribute('aria-label', 'Tìm tùy chọn');
        searchWrap.appendChild(searchInput);
        menu.appendChild(searchWrap);
    }

    const list = document.createElement('div');
    list.className = 'fb-select-list';

    const emptyEl = document.createElement('div');
    emptyEl.className = 'fb-select-empty';
    emptyEl.textContent = 'Không tìm thấy lựa chọn phù hợp.';
    emptyEl.hidden = true;

    const groups = [];
    const optionButtons = [];

    const createOptionBtn = (opt) => {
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
            const changed = select.value !== opt.value;
            nativeValueDesc.set.call(select, opt.value);
            syncTrigger();
            closeActiveSelectMenu({ focusTrigger: true });
            if (changed) {
                select.dispatchEvent(new Event('input', { bubbles: true }));
                select.dispatchEvent(new Event('change', { bubbles: true }));
            }
        });

        optionButtons.push({ btn, text: opt.textContent.trim().toLocaleLowerCase('vi') });
        return btn;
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
                const btn = createOptionBtn(opt);
                groupWrap.appendChild(btn);
                items.push({ btn, text: opt.textContent.trim().toLocaleLowerCase('vi') });
            }
            if (items.length) {
                groups.push({ groupWrap, items });
                list.appendChild(groupWrap);
            }
        } else if (child.tagName === 'OPTION') {
            list.appendChild(createOptionBtn(child));
        }
    }

    list.appendChild(emptyEl);
    menu.appendChild(list);

    const visibleButtons = () =>
        optionButtons.filter((x) => !x.btn.hidden && !x.btn.disabled).map((x) => x.btn);

    if (searchInput) {
        searchInput.addEventListener('input', () => {
            const q = searchInput.value.trim().toLocaleLowerCase('vi');
            let anyVisible = false;
            for (const item of optionButtons) {
                const match = !q || item.text.includes(q);
                item.btn.hidden = !match;
                if (match) anyVisible = true;
            }
            for (const g of groups) {
                const hasMatch = g.items.some((x) => !x.btn.hidden);
                g.groupWrap.hidden = !hasMatch;
            }
            emptyEl.hidden = anyVisible;
        });
    }

    menu.addEventListener('keydown', (ev) => {
        const items = visibleButtons();
        if (!items.length) return;
        const idx = items.indexOf(document.activeElement);
        if (ev.key === 'ArrowDown') {
            ev.preventDefault();
            const next = items[(idx + 1) % items.length];
            next?.focus();
        } else if (ev.key === 'ArrowUp') {
            ev.preventDefault();
            const prev = items[(idx - 1 + items.length) % items.length];
            prev?.focus();
        } else if (ev.key === 'Home') {
            ev.preventDefault();
            items[0]?.focus();
        } else if (ev.key === 'End') {
            ev.preventDefault();
            items[items.length - 1]?.focus();
        }
    });

    return { menu, searchInput, list };
}

export function enhanceSelect(select) {
    if (
        !(select instanceof HTMLSelectElement) ||
        select.dataset.fbEnhanced === '1' ||
        select.multiple ||
        select.hasAttribute('data-native-select')
    ) {
        return;
    }
    select.dataset.fbEnhanced = '1';

    const parent = select.parentElement;
    const wrap = document.createElement('div');
    wrap.className = 'fb-select-wrap';
    if (parent?.classList.contains('home-search-field--location')) {
        wrap.classList.add('fb-select-wrap--inline');
    } else if (parent?.classList.contains('explore-sort')) {
        wrap.classList.add('fb-select-wrap--compact');
    } else if (parent?.classList.contains('auth-input-wrap')) {
        wrap.classList.add('fb-select-wrap--auth');
    }

    parent?.insertBefore(wrap, select);
    wrap.appendChild(select);
    select.classList.add('fb-native-select');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'fb-select-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');

    const valueEl = document.createElement('span');
    valueEl.className = 'fb-select-value';

    const chevronEl = document.createElement('span');
    chevronEl.className = 'fb-select-chevron';
    chevronEl.setAttribute('aria-hidden', 'true');
    chevronEl.innerHTML = icon('chevronDown', 'ico-xs', '2');

    trigger.append(valueEl, chevronEl);
    wrap.appendChild(trigger);

    const syncTrigger = () => {
        const { text, isPlaceholder } = selectedDisplay(select);
        valueEl.textContent = text || 'Chọn…';
        valueEl.classList.toggle('is-placeholder', isPlaceholder);
        trigger.disabled = Boolean(select.disabled);
        const ariaLabel = select.getAttribute('aria-label');
        if (ariaLabel) trigger.setAttribute('aria-label', ariaLabel);
    };

    if (nativeValueDesc) {
        Object.defineProperty(select, 'value', {
            configurable: true,
            get() {
                return nativeValueDesc.get.call(this);
            },
            set(val) {
                nativeValueDesc.set.call(this, val);
                syncTrigger();
            },
        });
    }
    if (nativeIndexDesc) {
        Object.defineProperty(select, 'selectedIndex', {
            configurable: true,
            get() {
                return nativeIndexDesc.get.call(this);
            },
            set(val) {
                nativeIndexDesc.set.call(this, val);
                syncTrigger();
            },
        });
    }

    const openMenu = () => {
        if (select.disabled) return;
        const alreadyOpen = activeState?.select === select;
        closeActiveSelectMenu();
        if (alreadyOpen) return;

        bindGlobalListeners();
        const { menu, searchInput, list } = buildMenu(select, trigger, syncTrigger);
        document.body.appendChild(menu);
        positionMenu(menu, trigger);

        trigger.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        activeState = { select, trigger, menu };

        const selectedEl = list.querySelector('.fb-select-option.is-selected');
        if (selectedEl) {
            selectedEl.scrollIntoView({ block: 'nearest' });
        }
        if (searchInput) {
            searchInput.focus();
        } else {
            (selectedEl || list.querySelector('.fb-select-option:not(:disabled)'))?.focus();
        }
    };

    trigger.addEventListener('click', (ev) => {
        ev.preventDefault();
        openMenu();
    });

    trigger.addEventListener('keydown', (ev) => {
        if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp' || ev.key === ' ' || ev.key === 'Enter') {
            ev.preventDefault();
            openMenu();
        }
    });

    select.addEventListener('change', syncTrigger);
    const selectObserver = new MutationObserver(syncTrigger);
    selectObserver.observe(select, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['disabled', 'selected'],
    });

    syncTrigger();
}

export function initCustomSelects(root = document.body) {
    if (!root) return;
    root.querySelectorAll('select').forEach(enhanceSelect);
    if (observerStarted) return;
    observerStarted = true;

    const mo = new MutationObserver((mutations) => {
        if (activeState && !activeState.trigger.isConnected) {
            closeActiveSelectMenu();
        }
        for (const m of mutations) {
            for (const node of m.addedNodes) {
                if (!(node instanceof Element)) continue;
                if (node.tagName === 'SELECT') {
                    enhanceSelect(node);
                } else if (node.querySelector) {
                    node.querySelectorAll('select').forEach(enhanceSelect);
                }
            }
        }
    });
    mo.observe(document.body, { childList: true, subtree: true });
}
