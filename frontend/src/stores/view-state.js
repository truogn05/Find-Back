// Resources tied to the current page are released before navigating.
export const viewState = {
    epoch: 0,
    urls: [],
    timer: undefined,
    cleanup: null,
    controller: null,
    beforeLeave: null,
};
