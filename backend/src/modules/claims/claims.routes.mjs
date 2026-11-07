import {
    createClaim,
    listClaims,
    getClaimDetail,
    changeClaimState,
    listClaimMessages,
    sendClaimMessage,
} from './claims.controller.mjs';

export function register(route) {
    route('POST', '/claims', 'user', createClaim);
    route('GET', '/me/claims', 'user', listClaims);
    route('GET', '/claims/:cid', 'user', getClaimDetail);
    for (const action of ['accept', 'reject', 'withdraw', 'cancel-intent', 'confirm', 'dispute'])
        route('POST', '/claims/:cid/' + action, 'user', (ctx) => changeClaimState(ctx, action));
    route('GET', '/claims/:cid/messages', 'user', listClaimMessages);
    route('POST', '/claims/:cid/messages', 'user', sendClaimMessage);
}
