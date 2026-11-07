import { subscribePush, unsubscribePush } from './push.controller.mjs';

export function registerPush(route) {
    route('POST', '/push/subscribe', 'user', subscribePush);
    route('POST', '/push/unsubscribe', 'user', unsubscribePush);
}
