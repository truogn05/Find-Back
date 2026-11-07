import { MODEL_PATH, PUBLIC_DIR, FRONTEND_SOURCE_DIR } from '../shared/paths.mjs';
import { cp, mkdir, rm, access, writeFile, stat, readdir } from 'node:fs/promises';
const file = MODEL_PATH;
try {
    await access(file);
} catch {
    if (process.env.FETCH_MODEL === '1') {
        const r = await fetch(
            'https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite'
        );
        if (!r.ok) throw Error('Model download failed: ' + r.status);
        const b = Buffer.from(await r.arrayBuffer());
        if (b.length > 30000000 || b.toString('ascii', 4, 8) !== 'TFL3')
            throw Error('Invalid TFLite');
        await writeFile(file, b);
    } else console.log('Model not present: AI will be unavailable.');
}
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp(PUBLIC_DIR, 'dist', { recursive: true });
await cp(FRONTEND_SOURCE_DIR, 'dist/src', { recursive: true });
try {
    await access('node_modules/@mediapipe/tasks-vision/vision_bundle.mjs');
    const wasm = 'node_modules/@mediapipe/tasks-vision/wasm';
    const names = await readdir(wasm);
    for (const n of names)
        if ((await stat(wasm + '/' + n)).size > 25 * 1024 * 1024)
            throw Error('WASM exceeds Cloudflare file limit');
    await cp(wasm, 'dist/wasm', { recursive: true });
    await cp('node_modules/@mediapipe/tasks-vision/vision_bundle.mjs', 'dist/vision_bundle.mjs');
} catch (e) {
    console.log('Runtime uses pinned CDN fallback: ' + e.message);
}
try {
    await access('node_modules/leaflet/dist/leaflet.js');
    await mkdir('dist/vendor/leaflet', { recursive: true });
    await cp('node_modules/leaflet/dist/leaflet.js', 'dist/vendor/leaflet/leaflet.js');
    await cp('node_modules/leaflet/dist/leaflet.css', 'dist/vendor/leaflet/leaflet.css');
    await cp('node_modules/leaflet/dist/images', 'dist/vendor/leaflet/images', {
        recursive: true,
    });
} catch (e) {
    if (e.code === 'ENOENT') console.log('Leaflet local fallback unavailable: ' + e.message);
    else throw e;
}
console.log('dist ready');
