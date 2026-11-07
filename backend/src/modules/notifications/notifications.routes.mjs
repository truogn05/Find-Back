import {
    listNotifications,
    readNotification,
    readAllNotifications,
} from './notifications.controller.mjs';

export function register(route) {
    route('GET', '/notifications', 'user', listNotifications);
    route('PATCH', '/notifications/:nid/read', 'user', readNotification);
    route('POST', '/notifications/read-all', 'user', readAllNotifications);
}
