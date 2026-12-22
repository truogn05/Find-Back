import { resendRegistration, verifyRegistration } from './registration.service.mjs';
import {
    health,
    sendRegisterOtp,
    verifyRegisterOtp,
    registerUser,
    login,
    refreshSession,
    logout,
    submitAppeal,
    checkAuthStatus,
} from './auth.controller.mjs';
import { registerUsers } from '../users/users.routes.mjs';

export function register(route) {
    route('GET', '/health', 'public', health);
    route('POST', '/auth/register-otp', 'public', sendRegisterOtp);
    route('POST', '/auth/register-otp/verify', 'public', verifyRegisterOtp);
    route('POST', '/auth/register', 'public', registerUser);
    route('POST', '/auth/register/resend', 'public', resendRegistration);
    route('POST', '/auth/register/verify', 'public', verifyRegistration);
    route('POST', '/auth/login', 'public', login);
    route('POST', '/auth/refresh', 'public', refreshSession);
    route('POST', '/auth/logout', 'public', logout);
    route('POST', '/auth/appeal', 'public', submitAppeal);
    route('GET', '/auth/status', 'public', checkAuthStatus);
    registerUsers(route);
}
