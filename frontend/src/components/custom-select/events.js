let activeState = null;
let globalBound = false;

export function getActiveSelectState() {
    return activeState;
}

export function setActiveSelectState(state) {
    activeState = state;
}

export function positionMenu(menu, trigger) {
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

export function bindGlobalListeners() {
    if (globalBound) return;
    globalBound = true;

    document.addEventListener(
        'mousedown',
        (ev) => {
            if (!activeState) return;
            if (activeState.menu.contains(ev.target) || activeState.trigger.contains(ev.target)) {
                return;
            }
            closeActiveSelectMenu();
        },
        true
    );

    document.addEventListener(
        'keydown',
        (ev) => {
            if (!activeState) return;
            if (ev.key === 'Escape') {
                ev.preventDefault();
                ev.stopPropagation();
                closeActiveSelectMenu({ focusTrigger: true });
            }
        },
        true
    );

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
