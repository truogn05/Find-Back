import {
    createHmac,
    randomBytes,
    createHash,
    createCipheriv,
    createDecipheriv,
    timingSafeEqual,
} from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { local, now } from '../../db.mjs';
import { fail, hash, passwordOK, text, rate } from '../../security.mjs';
import { requireRow, conflict } from '../common/helpers.mjs';
const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
function base32(buf) {
    let acc = 0,
        bits = 0,
        out = '';
    for (const b of buf) {
        acc = (acc << 8) | b;
        bits += 8;
        while (bits >= 5) {
            bits -= 5;
            out += alphabet[(acc >>> bits) & 31];
        }
    }
    if (bits) out += alphabet[(acc << (5 - bits)) & 31];
    return out;
}
function key() {
    const s =
        process.env.MFA_ENCRYPTION_KEY ||
        process.env.JWT_SECRET ||
        readFileSync(resolve(local, 'secret'), 'utf8');
    return createHash('sha256')
        .update('findback-mfa:' + s)
        .digest();
}
function encrypt(buf) {
    const iv = randomBytes(12),
        c = createCipheriv('aes-256-gcm', key(), iv);
    return Buffer.concat([iv, c.update(buf), c.final(), c.getAuthTag()]).toString('base64');
}
function decrypt(s) {
    const b = Buffer.from(s, 'base64'),
        c = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    c.setAuthTag(b.subarray(-16));
    return Buffer.concat([c.update(b.subarray(12, -16)), c.final()]);
}
function counterFor(secret, code) {
    if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
    const t = Math.floor(Date.now() / 30000);
    for (const counter of [t - 1, t, t + 1]) {
        const b = Buffer.alloc(8);
        b.writeBigUInt64BE(BigInt(counter));
        const h = createHmac('sha1', secret).update(b).digest(),
            n = (h.readUInt32BE(h.at(-1) & 15) & 0x7fffffff) % 1000000;
        if (timingSafeEqual(Buffer.from(String(n).padStart(6, '0')), Buffer.from(code)))
            return counter;
    }
    return null;
}
export async function requireMfa(d, u, code) {
    const s = await d.get('SELECT * FROM totp_settings WHERE user_id=? AND enabled=1', u.id);
    if (!s) return;
    const counter = counterFor(decrypt(s.secret_cipher), code);
    if (counter !== null && counter > Number(s.last_counter)) {
        await d.run('UPDATE totp_settings SET last_counter=? WHERE user_id=?', counter, u.id);
        return;
    }
    if (typeof code === 'string' && /^[a-f0-9]{20}$/.test(code)) {
        const r = await d.get(
            'SELECT * FROM recovery_codes WHERE user_id=? AND code_hash=? AND used_at IS NULL',
            u.id,
            hash(code)
        );
        if (r) {
            await d.run(
                'UPDATE recovery_codes SET used_at=? WHERE code_hash=?',
                now(),
                r.code_hash
            );
            return;
        }
    }
    fail(401, 'MFA_REQUIRED', 'Cần mã xác thực hai bước hợp lệ hoặc mã khôi phục.');
}
export function registerMfa(route) {
    route('GET', '/account/mfa', 'user', async ({ d, u }) => ({
        enabled: !!(await d.get(
            'SELECT user_id FROM totp_settings WHERE user_id=? AND enabled=1',
            u.id
        )),
    }));
    route('POST', '/account/mfa/setup', 'user', async ({ d, u, b }) => {
        rate('mfa:' + u.id, 10, 60000);
        if (!passwordOK(text(b.password, 1, 128, 'Mật khẩu'), u.password_hash))
            fail(403, 'WRONG_PASSWORD', 'Mật khẩu không đúng.');
        if (await d.get('SELECT user_id FROM totp_settings WHERE user_id=? AND enabled=1', u.id))
            conflict();
        const secret = randomBytes(20);
        await d.run(
            'INSERT INTO totp_settings(user_id,secret_cipher,enabled) VALUES(?,?,0) ON CONFLICT(user_id) DO UPDATE SET secret_cipher=excluded.secret_cipher,last_counter=-1',
            u.id,
            encrypt(secret)
        );
        const value = base32(secret),
            uri = `otpauth://totp/FindBack:${encodeURIComponent(u.email)}?secret=${value}&issuer=FindBack&digits=6&period=30`;
        let image = null;
        try {
            const { default: qr } = await import('qrcode');
            image = await qr.toDataURL(uri, { width: 240 });
        } catch {}
        return { secret: value, image };
    });
    route('POST', '/account/mfa/enable', 'user', async ({ d, u, b }) => {
        rate('mfa:' + u.id, 10, 60000);
        const s = requireRow(
            await d.get('SELECT * FROM totp_settings WHERE user_id=? AND enabled=0', u.id)
        );
        const counter = counterFor(decrypt(s.secret_cipher), b.code);
        if (counter === null) fail(422, 'MFA_INVALID', 'Mã xác thực không hợp lệ.');
        await d.run(
            'UPDATE totp_settings SET enabled=1,last_counter=? WHERE user_id=?',
            counter,
            u.id
        );
        await d.run('DELETE FROM recovery_codes WHERE user_id=?', u.id);
        const codes = [];
        for (let i = 0; i < 8; i++) {
            const c = randomBytes(10).toString('hex');
            codes.push(c);
            await d.run('INSERT INTO recovery_codes(code_hash,user_id) VALUES(?,?)', hash(c), u.id);
        }
        await d.run(
            'UPDATE sessions SET revoked_at=? WHERE user_id=? AND id<>? AND revoked_at IS NULL',
            now(),
            u.id,
            u.sid
        );
        return { codes };
    });
    route('POST', '/account/mfa/disable', 'user', async ({ d, u, b }) => {
        rate('mfa:' + u.id, 10, 60000);
        if (!passwordOK(text(b.password, 1, 128, 'Mật khẩu'), u.password_hash))
            fail(403, 'WRONG_PASSWORD', 'Mật khẩu không đúng.');
        await requireMfa(d, u, b.code);
        await d.run('DELETE FROM recovery_codes WHERE user_id=?', u.id);
        await d.run('DELETE FROM totp_settings WHERE user_id=?', u.id);
        return { ok: true };
    });
}
