import api from './api';

export const listWorkflowsRequest = async () => {
  const res = await api.get('/workflows');
  return res.data;
};

export const createWorkflowRequest = async (payload) => {
  const res = await api.post('/workflows', payload);
  return res.data;
};

export const getWorkflowDetailRequest = async (id) => {
  const res = await api.get(`/workflows/${id}`);
  return res.data;
};

export const toggleWorkflowRequest = async (id) => {
  const res = await api.patch(`/workflows/${id}/toggle`);
  return res.data;
};

export const dryRunWorkflowRequest = async (id, payload) => {
  const res = await api.post(`/workflows/${id}/test`, payload);
  return res.data;
};

export const runSlaSweepRequest = async () => {
  const res = await api.post('/workflows/sla-sweep');
  return res.data;
};

export const listMyNotificationsRequest = async () => {
  const res = await api.get('/notifications');
  return res.data;
};

export const markNotificationReadRequest = async (id) => {
  const res = await api.patch(`/notifications/${id}/read`);
  return res.data;
};
