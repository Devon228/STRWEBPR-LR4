import { api } from './client.js';

function toQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const query = search.toString();
  return query ? `?${query}` : '';
}

export const authApi = {
  register: (payload) => api('/auth/register', { method: 'POST', body: payload }),
  login: (login, password) => api('/auth/login', { method: 'POST', body: { login, password } }),
  me: () => api('/auth/me'),
  logout: () => api('/auth/logout', { method: 'POST' }),
  providers: () => api('/auth/providers'),
  users: () => api('/auth/users'),
  updateRole: (id, role) => api(`/auth/users/${id}/role`, { method: 'PATCH', body: { role } }),
  deleteUser: (id) => api(`/auth/users/${id}`, { method: 'DELETE' }),
};

export const medicationsApi = {
  list: (params = {}) => api(`/medications${toQuery(params)}`),
  get: (id) => api(`/medications/${id}`),
  create: (payload) => api('/medications', { method: 'POST', body: payload }),
  update: (id, payload) => api(`/medications/${id}`, { method: 'PUT', body: payload }),
  patch: (id, payload) => api(`/medications/${id}`, { method: 'PATCH', body: payload }),
  remove: (id) => api(`/medications/${id}`, { method: 'DELETE' }),
};

export const newsApi = {
  list: (params = {}) => api(`/news${toQuery(params)}`),
  get: (id) => api(`/news/${id}`),
};

export const metaApi = {
  categories: () => api('/meta/categories'),
  suppliers: () => api('/meta/suppliers'),
  company: () => api('/meta/company'),
  aiProviders: () => api('/meta/ai-providers'),
};

export const aiApi = {
  consult: (question) => api('/ai/consult', { method: 'POST', body: { question } }),
  prescription: (prescriptionText) =>
    api('/ai/prescription', { method: 'POST', body: { prescriptionText } }),
  interaction: (drugA, drugB) =>
    api('/ai/interaction', { method: 'POST', body: { drugA, drugB } }),
};

export const ordersApi = {
  checkPrescription: (payload) =>
    api('/orders/check-prescription', { method: 'POST', body: payload }),
  reserve: (payload) => api('/orders/reserve', { method: 'POST', body: payload }),
  notifyDoctor: (orderId) =>
    api(`/orders/${orderId}/notify-doctor`, { method: 'POST', body: {} }),
  list: () => api('/orders'),
  get: (id) => api(`/orders/${id}`),
  tracking: (id) => api(`/orders/${id}/tracking`),
  cancel: (id) => api(`/orders/${id}`, { method: 'DELETE' }),
};
