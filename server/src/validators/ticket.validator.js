import mongoose from 'mongoose';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../models/Ticket.js';
import { USER_ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

export const validateObjectId = (id, label = 'ID') => {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return id;
};

export const validateCreateTicketInput = (body = {}) => {
  const errors = [];
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const priority =
    body.priority !== undefined ? String(body.priority).trim() : 'Medium';

  if (!title || title.length < 3 || title.length > 150) {
    errors.push('Title must be between 3 and 150 characters.');
  }

  if (!description || description.length < 10 || description.length > 3000) {
    errors.push('Description must be between 10 and 3000 characters.');
  }

  if (!TICKET_CATEGORIES.includes(category)) {
    errors.push(`Category must be one of: ${TICKET_CATEGORIES.join(', ')}.`);
  }

  if (!TICKET_PRIORITIES.includes(priority)) {
    errors.push(`Priority must be one of: ${TICKET_PRIORITIES.join(', ')}.`);
  }

  if (errors.length > 0) {
    throw new AppError(errors[0], 400, errors);
  }

  let relatedAsset = null;
  if (body.relatedAsset !== undefined && body.relatedAsset !== null && body.relatedAsset !== '') {
    relatedAsset = validateObjectId(body.relatedAsset, 'relatedAsset');
  }

  return { title, description, category, priority, ...(relatedAsset && { relatedAsset }) };
};

export const validateUpdateTicketInput = (body = {}, userRole) => {
  const allowedByRole =
    userRole === USER_ROLES.ADMIN
      ? ['title', 'description', 'category', 'priority', 'resolutionNotes']
      : ['title', 'description', 'category'];

  const providedKeys = Object.keys(body);
  if (providedKeys.length === 0) {
    throw new AppError('No update fields provided.', 400);
  }

  const forbiddenKeys = providedKeys.filter((k) => !allowedByRole.includes(k));
  if (forbiddenKeys.length > 0) {
    throw new AppError(
      `You are not permitted to update field(s): ${forbiddenKeys.join(', ')}.`,
      403
    );
  }

  const updates = {};

  if (body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (title.length < 3 || title.length > 150) {
      throw new AppError('Title must be between 3 and 150 characters.', 400);
    }
    updates.title = title;
  }

  if (body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length < 10 || description.length > 3000) {
      throw new AppError('Description must be between 10 and 3000 characters.', 400);
    }
    updates.description = description;
  }

  if (body.category !== undefined) {
    const category = typeof body.category === 'string' ? body.category.trim() : '';
    if (!TICKET_CATEGORIES.includes(category)) {
      throw new AppError(`Category must be one of: ${TICKET_CATEGORIES.join(', ')}.`, 400);
    }
    updates.category = category;
  }

  if (body.priority !== undefined) {
    const priority = typeof body.priority === 'string' ? body.priority.trim() : '';
    if (!TICKET_PRIORITIES.includes(priority)) {
      throw new AppError(`Priority must be one of: ${TICKET_PRIORITIES.join(', ')}.`, 400);
    }
    updates.priority = priority;
  }

  if (body.resolutionNotes !== undefined) {
    const resolutionNotes =
      typeof body.resolutionNotes === 'string' ? body.resolutionNotes.trim() : '';
    if (resolutionNotes.length > 2000) {
      throw new AppError('Resolution notes cannot exceed 2000 characters.', 400);
    }
    updates.resolutionNotes = resolutionNotes;
  }

  return updates;
};

export const validateAssignTicketInput = (body = {}) => {
  const assignedTo = validateObjectId(body.assignedTo, 'engineer ID');
  return { assignedTo };
};

export const validateStatusUpdateInput = (body = {}) => {
  const status = typeof body.status === 'string' ? body.status.trim() : '';
  if (!TICKET_STATUSES.includes(status)) {
    throw new AppError(`Status must be one of: ${TICKET_STATUSES.join(', ')}.`, 400);
  }

  const result = { status };

  if (body.resolutionNotes !== undefined) {
    const notes = typeof body.resolutionNotes === 'string' ? body.resolutionNotes.trim() : '';
    if (notes.length > 2000) {
      throw new AppError('Resolution notes cannot exceed 2000 characters.', 400);
    }
    result.resolutionNotes = notes;
  }

  return result;
};

export const validateCommentInput = (body = {}) => {
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message || message.length > 2000) {
    throw new AppError('Comment message must be between 1 and 2000 characters.', 400);
  }
  return { message };
};

export const validateTicketListQuery = (query = {}) => {
  const filters = {};

  if (query.status) {
    const status = String(query.status).trim();
    if (!TICKET_STATUSES.includes(status)) {
      throw new AppError(`Invalid status filter: ${status}`, 400);
    }
    filters.status = status;
  }

  if (query.priority) {
    const priority = String(query.priority).trim();
    if (!TICKET_PRIORITIES.includes(priority)) {
      throw new AppError(`Invalid priority filter: ${priority}`, 400);
    }
    filters.priority = priority;
  }

  if (query.category) {
    const category = String(query.category).trim();
    if (!TICKET_CATEGORIES.includes(category)) {
      throw new AppError(`Invalid category filter: ${category}`, 400);
    }
    filters.category = category;
  }

  if (query.assignedTo) {
    filters.assignedTo = validateObjectId(String(query.assignedTo).trim(), 'assignedTo');
  }

  if (query.sla) {
    const sla = String(query.sla).trim().toLowerCase();
    if (!['overdue', 'approaching'].includes(sla)) {
      throw new AppError('Invalid SLA filter. Expected "overdue" or "approaching".', 400);
    }
    filters.sla = sla;
  }

  if (query.search) {
    filters.search = String(query.search).trim();
  }

  const page = query.page !== undefined ? Number(query.page) : 1;
  const limit = query.limit !== undefined ? Number(query.limit) : 10;

  if (!Number.isInteger(page) || page < 1) {
    throw new AppError('Page must be a positive integer.', 400);
  }

  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError('Limit must be an integer between 1 and 100.', 400);
  }

  const sortParam = String(query.sort || 'newest').trim().toLowerCase();
  const sortMap = {
    newest: { createdAt: -1 },
    '-createdat': { createdAt: -1 },
    oldest: { createdAt: 1 },
    createdat: { createdAt: 1 },
    updated: { updatedAt: -1 },
    sla: { slaDeadline: 1 },
    sladeadline: { slaDeadline: 1 },
    '-sla': { slaDeadline: -1 },
    '-sladeadline': { slaDeadline: -1 },
  };
  const sort = sortMap[sortParam] || { createdAt: -1 };

  return { filters, page, limit, sort };
};
