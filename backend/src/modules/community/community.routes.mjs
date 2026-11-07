import { registerWatches } from '../watches/watches.routes.mjs';
import { registerPush } from '../notifications/push.routes.mjs';
import { registerCenters } from '../centers/centers.routes.mjs';
import { registerInsights } from '../admin/insights.routes.mjs';

export function registerCommunity(route) {
    registerWatches(route);
    registerPush(route);
    registerCenters(route);
    registerInsights(route);
}
