import api from './api';

export const seriesApi = {
  spotlight: () => api.get('/series/spotlight').then((r) => r.data.data),
  featured: () => api.get('/series/featured').then((r) => r.data.data),
  search: (q, page = 1) => api.get('/series/search', { params: { q, page } }).then((r) => r.data.data),
  details: (tvId) => api.get(`/series/${tvId}`).then((r) => r.data.data),
  season: (tvId, seasonNumber) => api.get(`/series/${tvId}/season/${seasonNumber}`).then((r) => r.data.data),
};
