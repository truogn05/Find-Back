import { registerMfa } from './accounts/mfa.mjs';
import { registerGoogle } from './accounts/google.mjs';
import { registerGeo } from './geo/routes.mjs';
import { registerMessenger } from './messenger/routes.mjs';
import { registerAccounts } from './accounts/routes.mjs';
import { registerHandover } from './handover/routes.mjs';
import { registerCommunity } from './community/routes.mjs';
export function registerV2(route) {
    for (const register of [
        registerGeo,
        registerMessenger,
        registerAccounts,
        registerMfa,
        registerGoogle,
        registerHandover,
        registerCommunity,
    ])
        register(route);
}
