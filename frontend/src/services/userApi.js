import api from './api';

export const userApi = {
  dashboard: () => api.get('/user/dashboard').then((r) => r.data.data),
  movieDna: () => api.get('/user/movie-dna').then((r) => r.data.data),
  updateProfile: (payload) => api.put('/user/profile', payload).then((r) => r.data),
  feedback: (payload) => api.post('/user/feedback', payload).then((r) => r.data.data),
  watchlist: () => api.get('/watchlist').then((r) => r.data.data),
  watchlistIds: () => api.get('/watchlist/ids').then((r) => r.data.data),
  addWatchlist: (payload) => api.post('/watchlist', payload).then((r) => r.data.data),
  removeWatchlist: (tmdbId) => api.delete(`/watchlist/${tmdbId}`).then((r) => r.data),
};

export const adminApi = {
  overview: () => api.get('/admin/overview').then((r) => r.data.data),
};
