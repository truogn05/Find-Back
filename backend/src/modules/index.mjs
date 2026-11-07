import { registerMfa } from './auth/mfa.routes.mjs';
import { registerGoogle } from './auth/google.routes.mjs';
import { registerGeo } from './geolocation/geolocation.routes.mjs';
import { registerMessenger } from './messenger/messenger.routes.mjs';
import { registerAccounts } from './auth/account.routes.mjs';
import { registerHandover } from './handover/handover.routes.mjs';
import { registerCommunity } from './community/community.routes.mjs';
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
