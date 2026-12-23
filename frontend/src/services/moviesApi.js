import api from './api';

export const moviesApi = {
  health: () => api.get('/health').then((r) => r.data),
  home: () => api.get('/movies/home').then((r) => r.data.data),
  bollywood: () => api.get('/movies/bollywood').then((r) => r.data.data),
  hollywood: () => api.get('/movies/hollywood').then((r) => r.data.data),
  discover: (params) => api.get('/movies/discover', { params }).then((r) => r.data.data),
  trending: (params) => api.get('/movies/trending', { params }).then((r) => r.data.data),
  hiddenGems: (params) => api.get('/movies/hidden-gems', { params }).then((r) => r.data.data),
  developerPicks: () => api.get('/movies/developer-picks').then((r) => r.data.data),
  search: (q, page = 1) => api.get('/movies/search', { params: { q, page } }).then((r) => r.data.data),
  details: (tmdbId) => api.get(`/movies/${tmdbId}`).then((r) => r.data.data),
  whereToWatch: (tmdbId, params) =>
    api.get(`/movies/${tmdbId}/where-to-watch`, { params }).then((r) => r.data.data),
  trailer: (tmdbId, params) =>
    api.get(`/movies/${tmdbId}/trailer`, { params }).then((r) => r.data.data),
  similar: (tmdbId, page = 1) =>
    api.get(`/movies/${tmdbId}/similar`, { params: { page } }).then((r) => r.data.data),
  reviews: (tmdbId) => api.get(`/reviews/${tmdbId}`).then((r) => r.data.data),
  saveReview: (tmdbId, payload) => api.post(`/reviews/${tmdbId}`, payload).then((r) => r.data.data),
  deleteReview: (tmdbId) => api.delete(`/reviews/${tmdbId}`).then((r) => r.data),
};
