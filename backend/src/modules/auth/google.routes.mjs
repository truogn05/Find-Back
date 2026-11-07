import { googleConfig, googleLogin, linkGoogle } from './google.controller.mjs';
export { checkTurnstile } from './google.controller.mjs';

export function registerGoogle(route) {
    route('GET', '/account/google/config', 'public', googleConfig);
    route('POST', '/auth/google', 'public', googleLogin);
    route('POST', '/account/google/link', 'user', linkGoogle);
}
