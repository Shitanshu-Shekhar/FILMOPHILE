import api from './api';
import { cachedRequest } from '../utils/clientCache';

const MIN = 60 * 1000;

export const moviesApi = {
  health: () => api.get('/health').then((r) => r.data),
  home: () => cachedRequest('movies:home', () => api.get('/movies/home').then((r) => r.data.data), 5 * MIN),
  bollywood: () => cachedRequest('movies:bollywood', () => api.get('/movies/bollywood').then((r) => r.data.data), 10 * MIN),
  hollywood: () => cachedRequest('movies:hollywood', () => api.get('/movies/hollywood').then((r) => r.data.data), 10 * MIN),
  discover: (params, config) => api.get('/movies/discover', { ...config, params }).then((r) => r.data.data),
  trending: (params) =>
    cachedRequest(
      `movies:trending:${JSON.stringify(params || {})}`,
      () => api.get('/movies/trending', { params }).then((r) => r.data.data),
      5 * MIN
    ),
  hiddenGems: (params) =>
    cachedRequest(
      `movies:gems:${JSON.stringify(params || {})}`,
      () => api.get('/movies/hidden-gems', { params }).then((r) => r.data.data),
      10 * MIN
    ),
  developerPicks: () =>
    cachedRequest('movies:dev-picks', () => api.get('/movies/developer-picks').then((r) => r.data.data), 30 * MIN),
  search: (q, page = 1, config) =>
    api.get('/movies/search', { ...config, params: { q, page } }).then((r) => r.data.data),
  details: (tmdbId) =>
    cachedRequest(`movies:details:${tmdbId}`, () => api.get(`/movies/${tmdbId}`).then((r) => r.data.data), 15 * MIN),
  whereToWatch: (tmdbId, params) =>
    cachedRequest(
      `movies:watch:${tmdbId}:${JSON.stringify(params || {})}`,
      () => api.get(`/movies/${tmdbId}/where-to-watch`, { params }).then((r) => r.data.data),
      15 * MIN
    ),
  trailer: (tmdbId, params) =>
    cachedRequest(
      `movies:trailer:${tmdbId}`,
      () => api.get(`/movies/${tmdbId}/trailer`, { params }).then((r) => r.data.data),
      30 * MIN
    ),
  similar: (tmdbId, page = 1) =>
    api.get(`/movies/${tmdbId}/similar`, { params: { page } }).then((r) => r.data.data),
  reviews: (tmdbId) => api.get(`/reviews/${tmdbId}`).then((r) => r.data.data),
  saveReview: (tmdbId, payload) => api.post(`/reviews/${tmdbId}`, payload).then((r) => r.data.data),
  deleteReview: (tmdbId) => api.delete(`/reviews/${tmdbId}`).then((r) => r.data),
};
