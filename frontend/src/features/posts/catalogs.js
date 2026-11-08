import { get } from '../../services/api.js';

export const catalogs = () => Promise.all([get('/categories'), get('/areas')]);
