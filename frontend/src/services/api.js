import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || '/api';

export const api = axios.create({
  baseURL: API_BASE,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('filmophile_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      return Promise.reject({ status: 0, code: 'ERR_CANCELED', message: 'Request canceled', details: null });
    }
    const payload = error.response?.data;
    const normalized = {
      status: error.response?.status || 0,
      code: payload?.code || 'NETWORK_ERROR',
      message:
        payload?.message ||
        (error.code === 'ECONNABORTED'
          ? 'The request timed out. Please try again.'
          : 'Unable to reach the FILMOPHILE server. Please ensure the backend is running.'),
      details: payload?.details || null,
    };
    return Promise.reject(normalized);
  }
);

export default api;
