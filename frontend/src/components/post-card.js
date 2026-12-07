import { esc, date, badge, empty } from './ui.js';
import { icon } from './icons.js';
import { api } from '../services/api.js';
import { viewState } from '../stores/view-state.js';

export function img(p, i, { thumb = false } = {}) {
    const src = thumb ? i.thumbUrl || i.url : i.url;
    return `<img ${!['OPEN', 'RESERVED'].includes(p.status) ? `data-private="${esc(src)}"` : `src="${esc(src)}"`} alt="${esc(p.title)}" loading="lazy">`;
}
export async function hydrate({ signal } = {}) {
    const e = viewState.epoch;
    const els = [...document.querySelectorAll('[data-private]')];
    if (!els.length) return;
    let idx = 0;
    const worker = async () => {
        while (idx < els.length) {
            if (e !== viewState.epoch || signal?.aborted) return;
            const el = els[idx++];
            try {
                const b = await api(
                    el.dataset.private.slice(7),
                    'GET',
                    undefined,
                    true,
                    true,
                    undefined,
                    signal
                );
                if (e === viewState.epoch && !signal?.aborted) {
                    const u = URL.createObjectURL(b);
                    viewState.urls.push(u);
                    el.src = u;
                }
            } catch (err) {
                if (err?.name !== 'AbortError' && e === viewState.epoch) {
                    el.alt = 'Không tải được ảnh';
                }
            }
        }
    };
    await Promise.all(Array.from({ length: Math.min(3, els.length) }, worker));
}
function card(p, s) {
    const loc = [p.ward, p.areaName].filter(Boolean).join(', ');
    return `<a class="post-card" data-nav href="/posts/${p.id}"><div class="thumb">${p.images.length ? img(p, p.images[0], { thumb: true }) : 'Không có ảnh'}</div><div class="card-body"><div class="row">${badge(p.type)}${badge(p.status)}${p.hasReward ? `<span class="listing-reward-tag">${icon('gift', 'ico-2xs')}<span>Có hậu tạ</span></span>` : ''}</div><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><div class="info">${esc(loc)} · ${date(p.eventAt)}</div>${s != null ? `<small>Điểm xếp hạng: ${(100 * s).toFixed(1)}/100</small><div class="bar"><span style="width:${100 * s}%"></span></div>` : ''}</div></a>`;
}
export const cards = (rows) =>
    rows.length
        ? `<div class="grid">${rows.map((x) => card(x.post || x, x.score)).join('')}</div>`
        : empty('Chưa có tin phù hợp.');
