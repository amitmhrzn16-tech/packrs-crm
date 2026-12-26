import axios from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? '/api',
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
  reopen:   (id, payload) => api.post(`/tickets/${id}/reopen`, payload).then((r) => r.data),
  comment:  (id, comment) => api.post(`/tickets/${id}/comments`, { comment }).then((r) => r.data),
  remove:   (id)          => api.delete(`/tickets/${id}`).then((r) => r.data),
  bulkDelete: (ids)       => api.post('/tickets/bulk-delete', { ids }).then((r) => r.data),
};

export const usersApi = {
  list:   (params = {}) => api.get('/users', { params }).then((r) => r.data),
  create: (payload)     => api.post('/users', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/users/${id}`, payload).then((r) => r.data),
  remove: (id)          => api.delete(`/users/${id}`).then((r) => r.data),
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

export const todosApi = {
  my:     ()              => api.get('/todos/my').then((r) => r.data),
  list:   (params = {})   => api.get('/todos', { params }).then((r) => r.data),
  create: (payload)       => api.post('/todos', payload).then((r) => r.data),
  update: (id, payload)   => api.patch(`/todos/${id}`, payload).then((r) => r.data),
  remove: (id)            => api.delete(`/todos/${id}`).then((r) => r.data),
  report: ()              => api.get('/todos/report').then((r) => r.data),
};

export const settingsApi = {
  get:   ()        => api.get('/settings').then((r) => r.data),
  save:  (payload) => api.patch('/settings', payload).then((r) => r.data),
  testSlack: (webhookUrl) => api.post('/settings/slack/test', webhookUrl ? { webhook_url: webhookUrl } : {}).then((r) => r.data),
};

export const ratesApi = {
  list:      (params = {}) => api.get('/delivery-rates', { params }).then((r) => r.data),
  locations: ()            => api.get('/delivery-rates/locations').then((r) => r.data),
  calculate: (payload)     => api.post('/delivery-rates/calculate', payload).then((r) => r.data),
  create:    (payload)     => api.post('/delivery-rates', payload).then((r) => r.data),
  update:    (id, payload) => api.patch(`/delivery-rates/${id}`, payload).then((r) => r.data),
  remove:    (id)          => api.delete(`/delivery-rates/${id}`).then((r) => r.data),
  downloadTemplate: async () => {
    const r = await api.get('/delivery-rates/template', { responseType: 'blob' });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'delivery-rates-template.xlsx';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
  bulkUpload: (file, mode = 'upsert') => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('mode', mode);
    return api.post('/delivery-rates/bulk-upload', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }).then((r) => r.data);
  },
};

export const statusesApi = {
  list:    ()              => api.get('/ticket-statuses').then((r) => r.data),
  create:  (payload)       => api.post('/ticket-statuses', payload).then((r) => r.data),
  update:  (id, payload)   => api.patch(`/ticket-statuses/${id}`, payload).then((r) => r.data),
  remove:  (id)            => api.delete(`/ticket-statuses/${id}`).then((r) => r.data),
  reorder: (orderedIds)    => api.post('/ticket-statuses/reorder', { order: orderedIds }).then((r) => r.data),
};

export const rolesApi = {
  list:   ()              => api.get('/roles').then((r) => r.data),
  create: (payload)       => api.post('/roles', payload).then((r) => r.data),
  update: (id, payload)   => api.patch(`/roles/${id}`, payload).then((r) => r.data),
  remove: (id)            => api.delete(`/roles/${id}`).then((r) => r.data),
};

export const notificationsApi = {
  list:     (params = {}) => api.get('/notifications', { params }).then((r) => r.data),
  read:     (id)          => api.post(`/notifications/${id}/read`).then((r) => r.data),
  readAll:  ()            => api.post('/notifications/read-all').then((r) => r.data),
};

export const chatApi = {
  channels:  ()                       => api.get('/chat/channels').then((r) => r.data),
  messages:  (channelId)              => api.get(`/chat/channels/${channelId}/messages`).then((r) => r.data),
  send:      (channelId, body, ticketId = null) =>
    api.post(`/chat/channels/${channelId}/messages`, { body, ticket_id: ticketId }).then((r) => r.data),
  shareTicket: (ticketId, channelId = null, message = '') =>
    api.post('/chat/share-ticket', { ticket_id: ticketId, channel_id: channelId, message }).then((r) => r.data),
};

export const PRINT_URL = (ticketId) => {
  const base = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8080/api').replace(/\/api\/?$/, '');
  const token = localStorage.getItem('packrs_token') ?? '';
  return `${base}/tickets/${ticketId}/print?token=${encodeURIComponent(token)}`;
};

/** What runs by itself: the link to accounting, the vendors' problems, and which one becomes whose ticket. */
export const automationApi = {
  get:     ()              => api.get('/automation').then((r) => r.data),
  update:  (payload)       => api.patch('/automation', payload).then((r) => r.data),
  link:    (payload)       => api.post('/automation/link', payload).then((r) => r.data),
  readNow: ()              => api.post('/automation/read-now').then((r) => r.data),
  marketingKey: ()         => api.post('/automation/marketing-key').then((r) => r.data),
  rule:    (kind, payload) => api.patch(`/automation/rules/${kind}`, payload).then((r) => r.data),
};

export const careApi = {
  news:          ()        => api.get('/marketing-notices').then((r) => r.data),
  problems:      ()        => api.get('/problems').then((r) => r.data),
  makeTicket:    (id)      => api.post(`/problems/${id}/ticket`).then((r) => r.data),
  settle:        (id)      => api.post(`/problems/${id}/settle`).then((r) => r.data),
  vendor:        (id)      => api.get(`/vendors/${id}/care`).then((r) => r.data),
  ticketParcels: (id)      => api.get(`/tickets/${id}/parcels`).then((r) => r.data),
  findParcels:   (numbers) => api.get('/parcels', { params: { numbers } }).then((r) => r.data),
};
