import api from './api';

export const listAssetsRequest = async (params = {}, config = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const res = await api.get('/assets', { ...config, params: cleanParams });
  return res.data;
};

export const getAssetAnalyticsRequest = async () => {
  const res = await api.get('/assets/analytics');
  return res.data;
};

export const createAssetRequest = async (payload) => {
  const res = await api.post('/assets', payload);
  return res.data;
};

export const getAssetByIdRequest = async (id) => {
  const res = await api.get(`/assets/${id}`);
  return res.data;
};

export const assignAssetRequest = async (id, payload) => {
  const res = await api.patch(`/assets/${id}/assign`, payload);
  return res.data;
};

export const updateAssetStatusRequest = async (id, payload) => {
  const res = await api.patch(`/assets/${id}/status`, payload);
  return res.data;
};

export const logAssetMaintenanceRequest = async (id, payload) => {
  const res = await api.post(`/assets/${id}/maintenance`, payload);
  return res.data;
};

export const addAssetDependencyRequest = async (id, dependencyId) => {
  const res = await api.post(`/assets/${id}/dependencies`, { dependencyId });
  return res.data;
};

export const removeAssetDependencyRequest = async (id, depId) => {
  const res = await api.delete(`/assets/${id}/dependencies/${depId}`);
  return res.data;
};

export const getAssetHistoryRequest = async (id, params = {}) => {
  const res = await api.get(`/assets/${id}/history`, { params });
  return res.data;
};

export const getAssetMaintenanceRequest = async (id, params = {}) => {
  const res = await api.get(`/assets/${id}/maintenance`, { params });
  return res.data;
};

export const getAssetTicketsRequest = async (id, params = {}) => {
  const res = await api.get(`/assets/${id}/tickets`, { params });
  return res.data;
};

export const getAssetIncidentsRequest = async (id, params = {}) => {
  const res = await api.get(`/assets/${id}/incidents`, { params });
  return res.data;
};
