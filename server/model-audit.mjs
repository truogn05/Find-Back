import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const p = 'web/models/mobilenet_v3_small.tflite';
const b = await readFile(p);
if (b.toString('ascii', 4, 8) !== 'TFL3' || b.length > 30000000)
    throw Error('Invalid TFLite or too large');
const result = {
    file: p,
    bytes: b.length,
    sha256: createHash('sha256').update(b).digest('hex'),
    modelVersion: 'mobilenet-v3-small-f32-v1',
    runtime: '0.10.21',
    realInference: 'NOT_RUN',
    license: 'Verify upstream before redistribution',
};
await writeFile('docs/model-audit.json', JSON.stringify(result, null, 2));
console.log(result);
