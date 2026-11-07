import {
    listAppointments,
    createAppointment,
    decideAppointment,
} from './appointments.controller.mjs';

export function registerAppointments(route) {
    route('GET', '/claims/:cid/appointments', 'user', listAppointments);
    route('POST', '/claims/:cid/appointments', 'user', createAppointment);
    route('POST', '/claims/:cid/appointments/:aid/decision', 'user', decideAppointment);
}
