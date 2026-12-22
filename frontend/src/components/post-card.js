import { esc, date, badge, empty } from './ui.js';
import { icon } from './icons.js';
import { renderCategoryFallback } from './category-fallback.js';
import { api } from '../services/api.js';
import { viewState } from '../stores/view-state.js';
import { formatNumber, t } from '../utils/preferences.js';

export function img(p, i, { thumb = false } = {}) {
    const src = thumb ? i.thumbUrl || i.url : i.url;
    const isPrivate = !['OPEN', 'RESERVED'].includes(p.status);
    const attr = isPrivate ? `data-private="${esc(src)}"` : `src="${esc(src)}"`;
    return `<img ${attr} alt="${esc(p.title)}" loading="lazy">`;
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
                    el.alt = t('explore.imageLoadError');
                }
            }
        }
    };
    await Promise.all(Array.from({ length: Math.min(3, els.length) }, worker));
}

function renderScoreBar(s) {
    if (s == null) return '';
    const pct = 100 * s;
    const label = formatNumber(pct, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
    return `<small>${esc(t('explore.rankScore', { score: label }))}</small><div class="bar"><span style="width:${pct}%"></span></div>`;
}

function card(p, s) {
    const loc = [p.ward, p.areaName].filter(Boolean).join(', ');
    const thumb = p.images.length
        ? img(p, p.images[0], { thumb: true })
        : renderCategoryFallback(p.categoryName, { size: 'card' });
    const reward = p.hasReward
        ? `<span class="listing-reward-tag">${icon('gift', 'ico-2xs')}<span>${esc(t('explore.hasReward'))}</span></span>`
        : '';
    return `<a class="post-card" data-nav href="/posts/${p.id}"><div class="thumb">${thumb}</div><div class="card-body"><div class="row">${badge(p.type)}${badge(p.status)}${reward}</div><h3>${esc(p.title)}</h3><p>${esc(p.description)}</p><div class="info">${esc(loc)} · ${esc(date(p.eventAt))}</div>${renderScoreBar(s)}</div></a>`;
}

export const cards = (rows) =>
    rows.length
        ? `<div class="grid">${rows.map((x) => card(x.post || x, x.score)).join('')}</div>`
        : empty(t('explore.cardEmpty'));
