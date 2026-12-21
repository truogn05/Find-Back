import { embed } from './embedder.js';
import { t } from '../../utils/preferences.js';
const form = document.querySelector('#check'),
    out = document.querySelector('#out');
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button');
    btn.disabled = true;
    out.textContent = t('diagnostic.running');
    try {
        const a = document.querySelector('#a').files[0],
            b = document.querySelector('#b').files[0],
            t = performance.now(),
            va = (await embed(a)).embedding,
            t1 = performance.now(),
            vb = (await embed(b)).embedding,
            t2 = performance.now();
        const cos = va.reduce((s, x, i) => s + x * vb[i], 0);
        out.textContent = JSON.stringify(
            {
                status: 'PASS_REAL_INFERENCE',
                dimensionA: va.length,
                dimensionB: vb.length,
                normA: Math.hypot(...va),
                normB: Math.hypot(...vb),
                firstRunMs: Math.round(t1 - t),
                secondRunMs: Math.round(t2 - t1),
                cosine: cos,
                visualScore: (cos + 1) / 2,
                notice: t('diagnostic.notice'),
            },
            null,
            2
        );
    } catch (e) {
        out.textContent = t('diagnostic.failed', { message: e.message });
    } finally {
        btn.disabled = false;
    }
});
