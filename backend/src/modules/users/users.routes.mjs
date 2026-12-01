import {
    getProfile,
    updateProfile,
    listPresetAvatars,
    getUserAvatar,
} from './users.controller.mjs';

export function registerUsers(route) {
    route('GET', '/avatars', 'public', listPresetAvatars);
    route('GET', '/avatars/u/:key', 'public', getUserAvatar);
    route('GET', '/me', 'user', getProfile);
    route('PATCH', '/me', 'user', updateProfile);
}
