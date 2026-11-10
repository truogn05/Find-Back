import { createClient } from '@supabase/supabase-js';

const url = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY || '';
const secretKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const jwksUrl =
    process.env.SUPABASE_JWKS_URL || (url ? `${url}/auth/v1/.well-known/jwks.json` : '');

export const supabaseAdmin =
    url && secretKey
        ? createClient(url, secretKey, {
              auth: { autoRefreshToken: false, persistSession: false },
          })
        : null;

export function supabaseConfig() {
    return {
        enabled: !!(url && publishableKey),
        url: url || null,
        publishableKey: publishableKey || null,
        jwksUrl: jwksUrl || null,
    };
}

export async function checkSupabaseApi() {
    if (!supabaseAdmin) return { ok: false, configured: false };
    const { data, error } = await supabaseAdmin.from('categories').select('id,name').limit(3);
    if (error) throw Error('Supabase API check failed: ' + error.message);
    return {
        ok: true,
        configured: true,
        sampleCategories: (data || []).map((c) => c.name),
    };
}
