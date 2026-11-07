import { reviewHandover, getReputation } from './reputation.controller.mjs';

export function registerReputation(route) {
    route('POST', '/claims/:cid/review', 'user', reviewHandover);
    route('GET', '/reputation/:uid', 'public', getReputation);
}
