import api from './api';

export const getDashboardAnalytics = async () => {
  const res = await api.get('/analytics/dashboard');
  return res.data;
};

export const listTicketsRequest = async (params = {}, config = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const res = await api.get('/tickets', { ...config, params: cleanParams });
  return res.data;
};

export const createTicketRequest = async (payload) => {
  const res = await api.post('/tickets', payload);
  return res.data;
};

export const getTicketDetailRequest = async (id) => {
  const res = await api.get(`/tickets/${id}`);
  return res.data;
};

export const updateTicketRequest = async (id, payload) => {
  const res = await api.patch(`/tickets/${id}`, payload);
  return res.data;
};

export const assignTicketRequest = async (id, assignedTo) => {
  const res = await api.patch(`/tickets/${id}/assign`, { assignedTo });
  return res.data;
};

export const updateTicketStatusRequest = async (id, payload) => {
  const res = await api.patch(`/tickets/${id}/status`, payload);
  return res.data;
};

export const addCommentRequest = async (id, message) => {
  const res = await api.post(`/tickets/${id}/comments`, { message });
  return res.data;
};

export const listUsersRequest = async (params = {}) => {
  const res = await api.get('/users', { params });
  return res.data;
};

export const updateUserRequest = async (id, payload) => {
  const res = await api.patch(`/users/${id}`, payload);
  return res.data;
};
