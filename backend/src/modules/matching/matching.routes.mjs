import { updateEmbedding, getMatches, searchImage } from './matching.controller.mjs';

export function registerMatching(route) {
    route('PUT', '/posts/:pid/images/:iid/embedding', 'user', updateEmbedding);
    route('GET', '/posts/:pid/matches', 'user', getMatches);
    route('POST', '/search/image', 'user', searchImage);
}
