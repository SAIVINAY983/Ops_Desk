import api from './api';

export const submitFeedbackRequest = async ({ ticketId, rating, comment }) => {
  const res = await api.post('/feedback', { ticketId, rating, comment });
  return res.data;
};

export const getMyFeedbackRequest = async (params = {}) => {
  const res = await api.get('/feedback/my', { params });
  return res.data;
};

export const getFeedbackByTicketRequest = async (ticketId) => {
  const res = await api.get(`/feedback/ticket/${ticketId}`);
  return res.data;
};

export const listFeedbackRequest = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)
  );
  const res = await api.get('/feedback', { params: cleanParams });
  return res.data;
};

export const getFeedbackAnalyticsRequest = async () => {
  const res = await api.get('/feedback/analytics');
  return res.data;
};
