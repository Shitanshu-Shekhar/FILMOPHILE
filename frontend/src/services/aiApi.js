import api from './api';

export const aiApi = {
  moodFinder: (payload) => api.post('/ai/mood-finder', payload).then((r) => r.data),
  ask: (payload) => api.post('/ai/ask', payload).then((r) => r.data),
  match: (payload) => api.post('/ai/match', payload).then((r) => r.data),
  chatHistory: () => api.get('/ai/chat-history').then((r) => r.data.data),
  deleteConversation: (id) => api.delete(`/ai/chat-history/${id}`).then((r) => r.data),
  recommendationHistory: () => api.get('/ai/recommendations/history').then((r) => r.data.data),
};
