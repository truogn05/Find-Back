import { getProfile, updateProfile } from './users.controller.mjs';

export function registerUsers(route) {
    route('GET', '/me', 'user', getProfile);
    route('PATCH', '/me', 'user', updateProfile);
}
