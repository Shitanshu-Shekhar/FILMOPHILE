import api from './api';
import { cachedRequest } from '../utils/clientCache';

const MIN = 60 * 1000;

export const seriesApi = {
  spotlight: () =>
    cachedRequest('series:spotlight', () => api.get('/series/spotlight').then((r) => r.data.data), 15 * MIN),
  list: (params) =>
    cachedRequest(
      `series:list:${JSON.stringify(params || {})}`,
      () => api.get('/series', { params }).then((r) => r.data.data),
      10 * MIN
    ),
  details: (tvId) =>
    cachedRequest(`series:details:${tvId}`, () => api.get(`/series/${tvId}`).then((r) => r.data.data), 30 * MIN),
  season: (tvId, seasonNumber) =>
    cachedRequest(
      `series:season:${tvId}:${seasonNumber}`,
      () => api.get(`/series/${tvId}/season/${seasonNumber}`).then((r) => r.data.data),
      30 * MIN
    ),
};
