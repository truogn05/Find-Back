import {
    listCenters,
    createCenter,
    addCenterMember,
    listCenterItems,
    receiveCenterItem,
    releaseCenterItem,
} from './centers.controller.mjs';

export function registerCenters(route) {
    route('GET', '/centers', 'public', listCenters);
    route('POST', '/centers', 'admin', createCenter);
    route('POST', '/centers/:cid/members', 'admin', addCenterMember);
    route('GET', '/centers/:cid/items', 'user', listCenterItems);
    route('POST', '/centers/:cid/items', 'user', receiveCenterItem);
    route('POST', '/centers/:cid/items/:iid/release', 'user', releaseCenterItem);
}
