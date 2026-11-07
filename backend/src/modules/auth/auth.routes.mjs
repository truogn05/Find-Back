import { health, registerUser, login, refreshSession, logout } from './auth.controller.mjs';
import { registerUsers } from '../users/users.routes.mjs';

export function register(route) {
    route('GET', '/health', 'public', health);
    route('POST', '/auth/register', 'public', registerUser);
    route('POST', '/auth/login', 'public', login);
    route('POST', '/auth/refresh', 'public', refreshSession);
    route('POST', '/auth/logout', 'public', logout);
    registerUsers(route);
}
