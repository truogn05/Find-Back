import { createHandoverCode, redeemHandoverCode } from './handover.controller.mjs';
import { registerAppointments } from '../appointments/appointments.routes.mjs';
import { registerReputation } from '../reputation/reputation.routes.mjs';

export function registerHandover(route) {
    registerAppointments(route);
    route('POST', '/claims/:cid/qr', 'user', createHandoverCode);
    route('POST', '/claims/:cid/qr/redeem', 'user', redeemHandoverCode);
    registerReputation(route);
}
