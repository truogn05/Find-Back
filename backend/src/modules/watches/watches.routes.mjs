import { listWatches, createWatch, deleteWatch } from './watches.controller.mjs';

export function registerWatches(route) {
    route('GET', '/watches', 'user', listWatches);
    route('POST', '/watches', 'user', createWatch);
    route('DELETE', '/watches/:wid', 'user', deleteWatch);
}
