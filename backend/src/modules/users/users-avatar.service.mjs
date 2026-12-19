import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PUBLIC_DIR } from '../../../../shared/paths.mjs';
import { fail } from '../../middlewares/security.mjs';
import { save, load, sanitize } from '../../integrations/storage/images.mjs';
import { notfound } from '../common/errors.mjs';

const AVATAR_DATA_URL_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const PRESET_AVATARS = JSON.parse(
    readFileSync(resolve(PUBLIC_DIR, 'avatars', 'avatars.json'), 'utf8')
);
const PRESET_AVATAR_URL_RE = /^\/avatars\/avatar-(0[1-9]|[1-3][0-9]|40)\.svg$/;
export const CUSTOM_AVATAR_URL_RE = /^\/api\/v1\/avatars\/u\/([\w-]+\.jpg)$/;

export const listPresetAvatarItems = () => ({ items: PRESET_AVATARS });

export async function loadUserAvatarImage(key) {
    if (!/^[\w-]+\.jpg$/.test(key || '')) notfound();
    try {
        const bytes = await load(key);
        return {
            __image: bytes,
            __contentType: 'image/jpeg',
            __cacheControl: 'public, max-age=86400',
        };
    } catch {
        notfound();
    }
}

export async function resolveAvatarUpdate(u, rawInput, newKeys) {
    const rawAvatar = String(rawInput || '').trim();
    if (!rawAvatar) {
        return { avatarKey: null, avatarChanged: true };
    }
    if (PRESET_AVATAR_URL_RE.test(rawAvatar) || CUSTOM_AVATAR_URL_RE.test(rawAvatar)) {
        return { avatarKey: rawAvatar, avatarChanged: rawAvatar !== (u.avatar_key || '') };
    }
    if (AVATAR_DATA_URL_RE.test(rawAvatar) && rawAvatar.length <= 3_000_000) {
        const rawBuf = Buffer.from(rawAvatar.slice(rawAvatar.indexOf(',') + 1), 'base64');
        const clean = await sanitize(rawBuf);
        const key = await save(clean);
        if (Array.isArray(newKeys)) newKeys.push(key);
        return { avatarKey: `/api/v1/avatars/u/${key}`, avatarChanged: true };
    }
    fail(
        422,
        'INVALID_FIELD',
        'Ảnh đại diện phải là ảnh mẫu hợp lệ hoặc JPEG/PNG/WebP tối đa 2MB.'
    );
}
