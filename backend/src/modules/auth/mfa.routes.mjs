import { getMfa, setupMfa, enableMfa, disableMfa } from './mfa.controller.mjs';
export { requireMfa } from './mfa.controller.mjs';

export function registerMfa(route) {
    route('GET', '/account/mfa', 'user', getMfa);
    route('POST', '/account/mfa/setup', 'user', setupMfa);
    route('POST', '/account/mfa/enable', 'user', enableMfa);
    route('POST', '/account/mfa/disable', 'user', disableMfa);
}
