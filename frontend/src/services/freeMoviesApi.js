import api from './api';
import { cachedRequest } from '../utils/clientCache';

export const freeMoviesApi = {
  categories: () =>
    cachedRequest('free-movies:categories', () => api.get('/free-movies/categories').then((r) => r.data.data), 5 * 60 * 1000),
  list: (params) => api.get('/free-movies', { params }).then((r) => r.data.data),
  youtubeSearch: (params) => api.get('/free-movies/youtube-search', { params }).then((r) => r.data.data),
  suggestions: (q) => api.get('/free-movies/suggestions', { params: { q } }).then((r) => r.data.data),
  byId: (id) => api.get(`/free-movies/${id}`).then((r) => r.data.data),
  verifyAvailability: (id) => api.post(`/free-movies/${id}/verify-availability`).then((r) => r.data),

  // Admin endpoints
  adminChannels: () => api.get('/admin/channels').then((r) => r.data),
  adminAddChannel: (payload) => api.post('/admin/channels', payload).then((r) => r.data.data),
  adminToggleChannel: (id) => api.patch(`/admin/channels/${id}/toggle`).then((r) => r.data.data),
  adminDeleteChannel: (id) => api.delete(`/admin/channels/${id}`).then((r) => r.data),

  adminListMovies: (status) => api.get('/admin/free-movies', { params: status ? { status } : {} }).then((r) => r.data),
  adminInspectUrl: (youtubeUrl) => api.post('/admin/free-movies/inspect', { youtubeUrl }).then((r) => r.data.data),
  adminDiscoverChannel: (payload) => api.post('/admin/free-movies/discover', payload).then((r) => r.data.data),
  adminSaveMovie: (payload) => api.post('/admin/free-movies', payload).then((r) => r.data.data),
  adminUpdateMovie: (id, payload) => api.patch(`/admin/free-movies/${id}`, payload).then((r) => r.data.data),
  adminRecheckMovie: (id) => api.post(`/admin/free-movies/${id}/recheck`).then((r) => r.data),
  adminDeleteMovie: (id) => api.delete(`/admin/free-movies/${id}`).then((r) => r.data),
};
