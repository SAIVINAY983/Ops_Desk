import api from './api';

export const registerRequest = async ({ name, email, password }) => {
  const response = await api.post('/auth/register', { name, email, password });
  return response.data;
};

export const loginRequest = async ({ email, password }) => {
  const response = await api.post('/auth/login', { email, password });
  return response.data;
};

export const logoutRequest = async () => {
  const response = await api.post('/auth/logout');
  return response.data;
};

export const getMeRequest = async () => {
  const response = await api.get('/auth/me');
  return response.data;
};

export const getUsersRequest = async () => {
  const response = await api.get('/users');
  return response.data;
};
