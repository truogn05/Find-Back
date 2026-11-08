export const MODEL = 'mobilenet-v3-small-f32-v1';
const version = '0.10.21',
    cdn = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${version}`;
let instance,
    starting,
    chain = Promise.resolve();
async function runtime() {
    if (instance) return instance;
    if (!starting)
        starting = (async () => {
            const model = await fetch('/models/mobilenet_v3_small.tflite', { method: 'HEAD' });
            if (!model.ok || model.headers.get('content-type')?.includes('text/html'))
                throw Error(
                    'Chưa có mô hình. Đặt tệp mobilenet_v3_small.tflite vào frontend/public/models.'
                );
            let lib, wasm;
            try {
                lib = await import('/vision_bundle.mjs');
                wasm = '/wasm';
            } catch {
                lib = await import(`${cdn}/vision_bundle.mjs`);
                wasm = `${cdn}/wasm`;
            }
            const files = await lib.FilesetResolver.forVisionTasks(wasm);
            instance = await lib.ImageEmbedder.createFromOptions(files, {
                baseOptions: {
                    modelAssetPath: '/models/mobilenet_v3_small.tflite',
                    delegate: 'CPU',
                },
                runningMode: 'IMAGE',
                l2Normalize: true,
                quantize: false,
            });
            return instance;
        })().catch((e) => {
            starting = null;
            throw e;
        });
    return starting;
}
export function embed(file) {
    const job = chain.then(async () => {
        const model = await runtime(),
            url = URL.createObjectURL(file);
        try {
            const img = new Image();
            img.src = url;
            await img.decode();
            const out = Array.from(model.embed(img).embeddings[0]?.floatEmbedding || []);
            const norm = Math.hypot(...out);
            if (
                out.length !== 1024 ||
                out.some((x) => !Number.isFinite(x)) ||
                norm < 0.99 ||
                norm > 1.01
            )
                throw Error('Mô hình không trả vector 1024 chiều đã chuẩn hóa.');
            return { modelVersion: MODEL, embedding: out.map((x) => x / norm) };
        } finally {
            URL.revokeObjectURL(url);
        }
    });
    chain = job.catch(() => {});
    return job;
}
