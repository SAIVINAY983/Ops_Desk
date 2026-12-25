import api from './api';

export const listIncidentsRequest = async (params = {}, config = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const res = await api.get('/incidents', { ...config, params: cleanParams });
  return res.data;
};

export const createIncidentRequest = async (payload) => {
  const res = await api.post('/incidents', payload);
  return res.data;
};

export const getIncidentDetailRequest = async (id) => {
  const res = await api.get(`/incidents/${id}`);
  return res.data;
};

export const updateIncidentRequest = async (id, payload) => {
  const res = await api.patch(`/incidents/${id}`, payload);
  return res.data;
};

export const setMajorIncidentRequest = async (id, payload) => {
  const res = await api.patch(`/incidents/${id}/major`, payload);
  return res.data;
};

export const assignIncidentRequest = async (id, payload) => {
  const res = await api.patch(`/incidents/${id}/assign`, payload);
  return res.data;
};

export const updateIncidentStatusRequest = async (id, status) => {
  const res = await api.patch(`/incidents/${id}/status`, { status });
  return res.data;
};

export const linkTicketsRequest = async (id, ticketIds) => {
  const res = await api.post(`/incidents/${id}/tickets`, { ticketIds });
  return res.data;
};

export const unlinkTicketRequest = async (id, ticketId) => {
  const res = await api.delete(`/incidents/${id}/tickets/${ticketId}`);
  return res.data;
};

export const updateIncidentRcaRequest = async (id, payload) => {
  const res = await api.patch(`/incidents/${id}/rca`, payload);
  return res.data;
};
