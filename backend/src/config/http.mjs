import { resolve } from 'node:path';
import { PUBLIC_DIR, FRONTEND_SOURCE_DIR } from '../../../shared/paths.mjs';

export const PORT = Number(process.env.PORT || 3000),
    prod = process.env.NODE_ENV === 'production',
    origin = process.env.FRONTEND_ORIGIN || `http://localhost:${PORT}`,
    web = resolve(PUBLIC_DIR),
    source = resolve(FRONTEND_SOURCE_DIR);
if (
    prod &&
    (!process.env.DATABASE_URL || !process.env.PROXY_SECRET || !process.env.FRONTEND_ORIGIN)
)
    throw Error('Production requires DATABASE_URL, PROXY_SECRET, FRONTEND_ORIGIN');
