import mongoose from 'mongoose';
import { AppError } from '../utils/AppError.js';

export const validateObjectId = (id, label = 'ID') => {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return id;
};

export const validateCreateFeedbackInput = (body = {}) => {
  const ticketId = validateObjectId(body.ticketId, 'ticketId');

  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new AppError('Rating must be an integer between 1 and 5.', 400);
  }

  let comment = '';
  if (body.comment !== undefined && body.comment !== null) {
    if (typeof body.comment !== 'string') {
      throw new AppError('Comment must be a string.', 400);
    }
    comment = body.comment.trim();
    if (comment.length > 1000) {
      throw new AppError('Comment cannot exceed 1000 characters.', 400);
    }
  }

  return { ticketId, rating, comment };
};

export const validateFeedbackListQuery = (query = {}) => {
  const filters = {};

  if (query.rating !== undefined && query.rating !== '') {
    const rating = Number(query.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new AppError('Rating filter must be an integer between 1 and 5.', 400);
    }
    filters.rating = rating;
  }

  if (query.ticketId) {
    filters.ticketId = validateObjectId(String(query.ticketId).trim(), 'ticketId');
  }

  if (query.startDate) {
    const d = new Date(query.startDate);
    if (Number.isNaN(d.getTime())) throw new AppError('Invalid startDate.', 400);
    filters.startDate = d;
  }

  if (query.endDate) {
    const d = new Date(query.endDate);
    if (Number.isNaN(d.getTime())) throw new AppError('Invalid endDate.', 400);
    filters.endDate = d;
  }

  const page = query.page !== undefined ? Number(query.page) : 1;
  const limit = query.limit !== undefined ? Number(query.limit) : 10;
  if (!Number.isInteger(page) || page < 1) throw new AppError('Page must be a positive integer.', 400);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError('Limit must be between 1 and 100.', 400);
  }

  return { filters, page, limit };
};
