import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8080/api',
  headers: { Accept: 'application/json' },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('packrs_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const authApi = {
  login:  (email, password) => api.post('/login', { email, password }).then((r) => r.data),
  logout: () => api.post('/logout').then((r) => r.data).catch(() => null),
  me:     () => api.get('/me').then((r) => r.data),
};

export const ticketsApi = {
  list:     (params = {}) => api.get('/tickets', { params }).then((r) => r.data),
  get:      (id)          => api.get(`/tickets/${id}`).then((r) => r.data),
  create:   (payload)     => api.post('/tickets', payload).then((r) => r.data),
  update:   (id, payload) => api.patch(`/tickets/${id}`, payload).then((r) => r.data),
  assign:   (id, userId)  => api.post(`/tickets/${id}/assign`, { assigned_to: userId }).then((r) => r.data),
  resolve:  (id, payload) => api.post(`/tickets/${id}/resolve`, payload).then((r) => r.data),
  comment:  (id, comment) => api.post(`/tickets/${id}/comments`, { comment }).then((r) => r.data),
};

export const usersApi = {
  list:   (params = {}) => api.get('/users', { params }).then((r) => r.data),
  create: (payload)     => api.post('/users', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/users/${id}`, payload).then((r) => r.data),
};

export const vendorsApi = {
  list:       (params = {}) => api.get('/vendors', { params }).then((r) => r.data),
  create:     (payload)     => api.post('/vendors', payload).then((r) => r.data),
  update:     (id, payload) => api.patch(`/vendors/${id}`, payload).then((r) => r.data),
  remove:     (id)          => api.delete(`/vendors/${id}`).then((r) => r.data),
  bulkImport: (file, type = 'vendor') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('type', type);
    return api.post('/vendors/bulk-import', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data);
  },
};

export const analyticsApi = {
  summary: (params = {}) => api.get('/analytics/summary', { params }).then((r) => r.data),
  staff:   (params = {}) => api.get('/analytics/staff', { params }).then((r) => r.data),
  causes:  (params = {}) => api.get('/analytics/root-causes', { params }).then((r) => r.data),
  trend:   (params = {}) => api.get('/analytics/trend', { params }).then((r) => r.data),
};
