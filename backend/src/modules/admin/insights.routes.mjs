import { getInsights } from './insights.controller.mjs';

export function registerInsights(route) {
    route('GET', '/admin/insights', 'admin', getInsights);
}
