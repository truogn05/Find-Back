import {
    getProfile,
    updateProfile,
    listPresetAvatars,
    getUserAvatar,
    getPublicProfile,
    reportUser,
} from './users.controller.mjs';

export function registerUsers(route) {
    route('GET', '/avatars', 'public', listPresetAvatars);
    route('GET', '/avatars/u/:key', 'public', getUserAvatar);
    route('GET', '/me', 'user', getProfile);
    route('PATCH', '/me', 'user', updateProfile);
    route('GET', '/users/:uid/profile', 'public', getPublicProfile);
    route('POST', '/users/:uid/reports', 'user', reportUser);
}
