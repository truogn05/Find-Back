import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { local, id } from '../../database/connection.mjs';
import { fail } from '../../middlewares/security.mjs';
const dir = resolve(local, 'images');
await mkdir(dir, { recursive: true });
let s3, commands, sharp;
try {
    sharp = (await import('sharp')).default;
} catch {}
if (process.env.STORAGE_DRIVER === 'r2') {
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
} else if (process.env.NODE_ENV === 'production')
    throw Error('Production requires STORAGE_DRIVER=r2');
export async function save(bytes) {
    const key = id() + '.jpg';
    if (s3)
        await s3.send(
            new commands.PutObjectCommand({
                Bucket: process.env.R2_BUCKET,
                Key: key,
                Body: bytes,
                ContentType: 'image/jpeg',
            })
        );
    else await writeFile(resolve(dir, key), bytes);
    return key;
}
export async function load(key) {
    if (!/^[\w-]+\.jpg$/.test(key)) throw Error('bad key');
    if (s3)
        return Buffer.from(
            await (
                await s3.send(
                    new commands.GetObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key })
                )
            ).Body.transformToByteArray()
        );
    return readFile(resolve(dir, key));
}
export async function remove(key) {
    if (s3)
        await s3.send(
            new commands.DeleteObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key })
        );
    else
        await unlink(resolve(dir, key)).catch((e) => {
            if (e.code !== 'ENOENT') throw e;
        });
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
