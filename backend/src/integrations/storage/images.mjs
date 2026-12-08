import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { local, id } from '../../database/connection.mjs';
import { fail } from '../../middlewares/security.mjs';
const dir = resolve(local, 'images');

const driver = process.env.STORAGE_DRIVER || 'local';
const supabaseUrl = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const supabaseKey = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const supabaseBucket = process.env.SUPABASE_STORAGE_BUCKET || 'findback-images';

let s3, commands, sharp;
try {
    sharp = (await import('sharp')).default;
} catch {}

if (driver === 'r2') {
    commands = await import('@aws-sdk/client-s3');
    s3 = new commands.S3Client({
        region: 'auto',
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
        endpoint: process.env.R2_ENDPOINT,
        credentials: {
            accessKeyId: process.env.R2_ACCESS_KEY_ID,
            secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
        },
    });
} else if (driver === 'supabase') {
    if (!supabaseUrl || !supabaseKey) {
        throw Error(
            'STORAGE_DRIVER=supabase requires SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY)'
        );
    }
} else if (driver !== 'local') {
    throw Error(`Unsupported STORAGE_DRIVER: ${driver}`);
} else if (process.env.NODE_ENV === 'production') {
    throw Error('Production requires STORAGE_DRIVER=r2 or STORAGE_DRIVER=supabase');
}

function supabaseHeaders(extra = {}) {
    return {
        Authorization: `Bearer ${supabaseKey}`,
        apikey: supabaseKey,
        ...extra,
    };
}

export function storageInfo() {
    return {
        driver,
        bucket:
            driver === 'supabase'
                ? supabaseBucket
                : driver === 'r2'
                  ? process.env.R2_BUCKET || null
                  : dir,
    };
}

export async function checkStorage() {
    if (driver === 'local') {
        await mkdir(dir, { recursive: true });
        return { ok: true, driver: 'local', location: dir };
    }
    if (driver === 'supabase') {
        const res = await fetch(
            `${supabaseUrl}/storage/v1/bucket/${encodeURIComponent(supabaseBucket)}`,
            {
                headers: supabaseHeaders(),
                signal: AbortSignal.timeout(10000),
            }
        );
        if (!res.ok) {
            const detail = await res.text().catch(() => '');
            throw Error(
                `Supabase Storage bucket "${supabaseBucket}" HTTP ${res.status}: ${detail}`
            );
        }
        const info = await res.json();
        return {
            ok: true,
            driver: 'supabase',
            bucket: info.name || supabaseBucket,
            public: !!info.public,
        };
    }
    return { ok: true, driver: 'r2', bucket: process.env.R2_BUCKET || null };
}

export async function save(bytes) {
    const key = id() + '.jpg';
    if (s3) {
        await s3.send(
            new commands.PutObjectCommand({
                Bucket: process.env.R2_BUCKET,
                Key: key,
                Body: bytes,
                ContentType: 'image/jpeg',
            })
        );
    } else if (driver === 'supabase') {
        const res = await fetch(
            `${supabaseUrl}/storage/v1/object/${encodeURIComponent(supabaseBucket)}/${encodeURIComponent(key)}`,
            {
                method: 'POST',
                headers: supabaseHeaders({ 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }),
                body: bytes,
                signal: AbortSignal.timeout(15000),
            }
        );
        if (!res.ok) {
            const detail = await res.text().catch(() => '');
            throw Error(`Supabase upload failed (${res.status}): ${detail.slice(0, 120)}`);
        }
    } else {
        await mkdir(dir, { recursive: true });
        await writeFile(resolve(dir, key), bytes);
    }
    return key;
}

const IMAGE_CACHE_MAX_BYTES = Number(process.env.IMAGE_CACHE_MAX_MB || 50) * 1024 * 1024;
const imageCache = new Map();
let imageCacheBytes = 0;
const inflightLoads = new Map();

function cacheGet(cacheKey) {
    const buf = imageCache.get(cacheKey);
    if (!buf) return null;
    imageCache.delete(cacheKey);
    imageCache.set(cacheKey, buf);
    return buf;
}

function cacheSet(cacheKey, buf) {
    if (!Buffer.isBuffer(buf) || !buf.length || buf.length > IMAGE_CACHE_MAX_BYTES / 4) return;
    const prev = imageCache.get(cacheKey);
    if (prev) {
        imageCacheBytes -= prev.length;
        imageCache.delete(cacheKey);
    }
    while (imageCacheBytes + buf.length > IMAGE_CACHE_MAX_BYTES && imageCache.size > 0) {
        const oldestKey = imageCache.keys().next().value;
        const oldestBuf = imageCache.get(oldestKey);
        imageCacheBytes -= oldestBuf.length;
        imageCache.delete(oldestKey);
    }
    imageCache.set(cacheKey, buf);
    imageCacheBytes += buf.length;
}

function cacheDelete(key) {
    for (const prefix of ['full:', 'thumb:']) {
        const k = prefix + key;
        const buf = imageCache.get(k);
        if (buf) {
            imageCacheBytes -= buf.length;
            imageCache.delete(k);
        }
    }
}

async function fetchStorageBytes(key) {
    if (s3) {
        return Buffer.from(
            await (
                await s3.send(
                    new commands.GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key })
                )
            ).Body.transformToByteArray()
        );
    }
    if (driver === 'supabase') {
        const res = await fetch(
            `${supabaseUrl}/storage/v1/object/${encodeURIComponent(supabaseBucket)}/${encodeURIComponent(key)}`,
            {
                headers: supabaseHeaders(),
                signal: AbortSignal.timeout(15000),
            }
        );
        if (!res.ok) throw Error(`Supabase load failed (${res.status})`);
        return Buffer.from(await res.arrayBuffer());
    }
    return readFile(resolve(dir, key));
}

export async function load(key) {
    if (!/^[\w-]+\.jpg$/.test(key)) throw Error('bad key');
    const cacheKey = 'full:' + key;
    const cached = cacheGet(cacheKey);
    if (cached) return cached;
    let pending = inflightLoads.get(cacheKey);
    if (!pending) {
        pending = fetchStorageBytes(key)
            .then((buf) => {
                cacheSet(cacheKey, buf);
                return buf;
            })
            .finally(() => inflightLoads.delete(cacheKey));
        inflightLoads.set(cacheKey, pending);
    }
    return pending;
}

export async function loadThumb(key, width = 480) {
    if (!/^[\w-]+\.jpg$/.test(key)) throw Error('bad key');
    const cacheKey = 'thumb:' + key;
    const cached = cacheGet(cacheKey);
    if (cached) return cached;
    let pending = inflightLoads.get(cacheKey);
    if (!pending) {
        pending = (async () => {
            const full = await load(key);
            const out = sharp
                ? await sharp(full)
                      .resize(width, width, { fit: 'inside', withoutEnlargement: true })
                      .jpeg({ quality: 78, progressive: true })
                      .toBuffer()
                : full;
            cacheSet(cacheKey, out);
            return out;
        })().finally(() => inflightLoads.delete(cacheKey));
        inflightLoads.set(cacheKey, pending);
    }
    return pending;
}

export async function remove(key) {
    if (!/^[\w-]+\.jpg$/.test(key)) throw Error('bad key');
    cacheDelete(key);
    if (s3) {
        await s3.send(
            new commands.DeleteObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key })
        );
    } else if (driver === 'supabase') {
        const res = await fetch(
            `${supabaseUrl}/storage/v1/object/${encodeURIComponent(supabaseBucket)}/${encodeURIComponent(key)}`,
            {
                method: 'DELETE',
                headers: supabaseHeaders(),
                signal: AbortSignal.timeout(15000),
            }
        );
        if (!res.ok && res.status !== 404) {
            throw Error(`Supabase delete failed (${res.status})`);
        }
    } else {
        await unlink(resolve(dir, key)).catch((e) => {
            if (e.code !== 'ENOENT') throw e;
        });
    }
}

export async function sanitize(b) {
    if (b.length > 5 * 1024 * 1024) fail(413, 'IMAGE_TOO_LARGE', 'Mỗi ảnh tối đa 5 MB.');
    const jpg = b[0] === 255 && b[1] === 216 && b[2] === 255,
        png = b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
        webp = b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP';
    if (!jpg && !png && !webp) fail(415, 'INVALID_IMAGE', 'Chỉ nhận JPEG, PNG hoặc WebP.');
    if (!sharp && process.env.IMAGE_MAGICK !== '1')
        fail(503, 'IMAGE_ENGINE', 'Thiếu bộ xử lý ảnh sharp. Chạy npm install.');
    try {
        if (sharp)
            return await sharp(b, { limitInputPixels: 20000000 })
                .rotate()
                .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
                .jpeg({ quality: 85 })
                .toBuffer();
        if (process.env.NODE_ENV === 'production') throw Error('sharp required');
        const tmp = resolve(local, id());
        await writeFile(tmp, b);
        try {
            const out = tmp + '.jpg';
            await promisify(execFile)(
                'convert',
                [
                    '-limit',
                    'memory',
                    '128MiB',
                    '-limit',
                    'map',
                    '128MiB',
                    '-limit',
                    'disk',
                    '128MiB',
                    tmp + '[0]',
                    '-auto-orient',
                    '-strip',
                    '-resize',
                    '1280x1280>',
                    '-quality',
                    '85',
                    out,
                ],
                { timeout: 10000 }
            );
            return await readFile(out);
        } finally {
            await unlink(tmp).catch(() => {});
            await unlink(tmp + '.jpg').catch(() => {});
        }
    } catch {
        fail(415, 'INVALID_IMAGE', 'Không thể giải mã ảnh.');
    }
}
