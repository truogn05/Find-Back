import { icon } from './icons.js';
import { t } from '../utils/preferences.js';
import {
    bindGlobalListeners,
    closeActiveSelectMenu,
    getActiveSelectState,
    positionMenu,
    setActiveSelectState,
} from './custom-select/events.js';
import {
    buildMenu,
    nativeIndexDesc,
    nativeValueDesc,
    selectedDisplay,
} from './custom-select/menu.js';

let observerStarted = false;

export { closeActiveSelectMenu };

function resolveWrapClass(parent) {
    if (parent?.classList.contains('home-search-field--location')) {
        return 'fb-select-wrap fb-select-wrap--inline';
    }
    if (parent?.classList.contains('explore-sort')) {
        return 'fb-select-wrap fb-select-wrap--compact';
    }
    if (parent?.classList.contains('auth-input-wrap')) {
        return 'fb-select-wrap fb-select-wrap--auth';
    }
    return 'fb-select-wrap';
}

function patchSelectProperty(select, prop, desc, syncTrigger) {
    if (!desc) return;
    Object.defineProperty(select, prop, {
        configurable: true,
        get() {
            return desc.get.call(this);
        },
        set(val) {
            desc.set.call(this, val);
            syncTrigger();
        },
    });
}

function createTriggerElements() {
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
    return { trigger, valueEl };
}

function bindOpenTrigger(select, trigger, syncTrigger) {
    const openMenu = () => {
        if (select.disabled) return;
        const alreadyOpen = getActiveSelectState()?.select === select;
        closeActiveSelectMenu();
        if (alreadyOpen) return;

        bindGlobalListeners();
        const { menu, searchInput, list } = buildMenu(select, syncTrigger, closeActiveSelectMenu);
        const host = trigger.closest('dialog[open]') || document.body;
        host.appendChild(menu);
        positionMenu(menu, trigger);

        trigger.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        setActiveSelectState({ select, trigger, menu });

        const selectedEl = list.querySelector('.fb-select-option.is-selected');
        if (selectedEl) selectedEl.scrollIntoView({ block: 'nearest' });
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
        if (['ArrowDown', 'ArrowUp', ' ', 'Enter'].includes(ev.key)) {
            ev.preventDefault();
            openMenu();
        }
    });
    select.addEventListener('mousedown', (ev) => {
        ev.preventDefault();
        openMenu();
    });
    select.addEventListener('click', (ev) => {
        ev.preventDefault();
        openMenu();
    });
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
    wrap.className = resolveWrapClass(parent);
    parent?.insertBefore(wrap, select);
    wrap.appendChild(select);
    select.classList.add('fb-native-select');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const { trigger, valueEl } = createTriggerElements();
    wrap.appendChild(trigger);

    const syncTrigger = () => {
        const { text, isPlaceholder } = selectedDisplay(select);
        valueEl.textContent = text || t('select.placeholder');
        valueEl.classList.toggle('is-placeholder', isPlaceholder);
        trigger.disabled = Boolean(select.disabled);
        const ariaLabel = select.getAttribute('aria-label');
        if (ariaLabel) trigger.setAttribute('aria-label', ariaLabel);
    };

    patchSelectProperty(select, 'value', nativeValueDesc, syncTrigger);
    patchSelectProperty(select, 'selectedIndex', nativeIndexDesc, syncTrigger);
    bindOpenTrigger(select, trigger, syncTrigger);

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
        const active = getActiveSelectState();
        if (active && !active.trigger.isConnected) {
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
