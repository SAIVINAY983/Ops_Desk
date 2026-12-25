import mongoose from 'mongoose';
import { IMPACT_LEVELS, URGENCY_LEVELS } from '../config/incidentMatrix.js';
import {
  INCIDENT_CLASSIFICATIONS,
  INCIDENT_PRIORITIES,
  INCIDENT_STATUSES,
} from '../models/Incident.js';
import { AppError } from '../utils/AppError.js';

export const validateObjectId = (id, label = 'ID') => {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return id;
};

export const validateCreateIncidentInput = (body = {}) => {
  if (body.priority !== undefined) {
    throw new AppError('Priority cannot be set manually; it is calculated from impact and urgency.', 400);
  }

  const errors = [];
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const classification =
    body.classification !== undefined ? String(body.classification).trim() : 'Incident';
  const impact = typeof body.impact === 'string' ? body.impact.trim() : '';
  const urgency = typeof body.urgency === 'string' ? body.urgency.trim() : '';

  if (!title || title.length < 3 || title.length > 150) {
    errors.push('Title must be between 3 and 150 characters.');
  }
  if (!description || description.length < 10 || description.length > 4000) {
    errors.push('Description must be between 10 and 4000 characters.');
  }
  if (!INCIDENT_CLASSIFICATIONS.includes(classification)) {
    errors.push(`Classification must be one of: ${INCIDENT_CLASSIFICATIONS.join(', ')}.`);
  }
  if (!IMPACT_LEVELS.includes(impact)) {
    errors.push(`Impact must be one of: ${IMPACT_LEVELS.join(', ')}.`);
  }
  if (!URGENCY_LEVELS.includes(urgency)) {
    errors.push(`Urgency must be one of: ${URGENCY_LEVELS.join(', ')}.`);
  }

  let linkedTickets = [];
  if (body.linkedTickets !== undefined) {
    if (!Array.isArray(body.linkedTickets)) {
      errors.push('linkedTickets must be an array of ticket IDs.');
    } else {
      linkedTickets = body.linkedTickets.map((id) => validateObjectId(id, 'ticket ID'));
      if (new Set(linkedTickets.map(String)).size !== linkedTickets.length) {
        errors.push('Duplicate ticket IDs in linkedTickets are not allowed.');
      }
    }
  }

  if (errors.length > 0) {
    throw new AppError(errors[0], 400, errors);
  }

  let relatedAsset = null;
  if (body.relatedAsset !== undefined && body.relatedAsset !== null && body.relatedAsset !== '') {
    relatedAsset = validateObjectId(body.relatedAsset, 'relatedAsset');
  }

  return {
    title,
    description,
    classification,
    impact,
    urgency,
    linkedTickets,
    ...(relatedAsset && { relatedAsset }),
  };
};

export const validateUpdateIncidentInput = (body = {}) => {
  if (body.priority !== undefined) {
    throw new AppError('Priority cannot be set manually; update impact or urgency instead.', 400);
  }

  const allowed = ['title', 'description', 'classification', 'impact', 'urgency'];
  const keys = Object.keys(body);
  if (keys.length === 0) {
    throw new AppError('No update fields provided.', 400);
  }

  const forbidden = keys.filter((k) => !allowed.includes(k));
  if (forbidden.length > 0) {
    throw new AppError(`Cannot update field(s) here: ${forbidden.join(', ')}.`, 400);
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
    if (description.length < 10 || description.length > 4000) {
      throw new AppError('Description must be between 10 and 4000 characters.', 400);
    }
    updates.description = description;
  }

  if (body.classification !== undefined) {
    const classification = String(body.classification).trim();
    if (!INCIDENT_CLASSIFICATIONS.includes(classification)) {
      throw new AppError(`Classification must be one of: ${INCIDENT_CLASSIFICATIONS.join(', ')}.`, 400);
    }
    updates.classification = classification;
  }

  if (body.impact !== undefined) {
    const impact = String(body.impact).trim();
    if (!IMPACT_LEVELS.includes(impact)) {
      throw new AppError(`Impact must be one of: ${IMPACT_LEVELS.join(', ')}.`, 400);
    }
    updates.impact = impact;
  }

  if (body.urgency !== undefined) {
    const urgency = String(body.urgency).trim();
    if (!URGENCY_LEVELS.includes(urgency)) {
      throw new AppError(`Urgency must be one of: ${URGENCY_LEVELS.join(', ')}.`, 400);
    }
    updates.urgency = urgency;
  }

  return updates;
};

export const validateMajorIncidentInput = (body = {}) => {
  if (typeof body.isMajorIncident !== 'boolean') {
    throw new AppError('isMajorIncident must be a boolean.', 400);
  }
  const result = { isMajorIncident: body.isMajorIncident };
  if (body.commander !== undefined && body.commander !== null && body.commander !== '') {
    result.commander = validateObjectId(body.commander, 'commander ID');
  }
  return result;
};

export const validateAssignIncidentInput = (body = {}) => {
  const result = {};
  if (body.owner !== undefined && body.owner !== null && body.owner !== '') {
    result.owner = validateObjectId(body.owner, 'owner ID');
  }
  if (body.commander !== undefined && body.commander !== null && body.commander !== '') {
    result.commander = validateObjectId(body.commander, 'commander ID');
  }
  if (!result.owner && !result.commander) {
    throw new AppError('Provide owner and/or commander to assign.', 400);
  }
  return result;
};

export const validateIncidentStatusInput = (body = {}) => {
  const status = typeof body.status === 'string' ? body.status.trim() : '';
  if (!INCIDENT_STATUSES.includes(status)) {
    throw new AppError(`Status must be one of: ${INCIDENT_STATUSES.join(', ')}.`, 400);
  }
  return { status };
};

export const validateLinkTicketsInput = (body = {}) => {
  const raw = Array.isArray(body.ticketIds)
    ? body.ticketIds
    : body.ticketId
    ? [body.ticketId]
    : [];

  if (raw.length === 0) {
    throw new AppError('Provide ticketId or ticketIds array.', 400);
  }

  const ticketIds = raw.map((id) => validateObjectId(id, 'ticket ID'));
  if (new Set(ticketIds.map(String)).size !== ticketIds.length) {
    throw new AppError('Duplicate ticket IDs in request are not allowed.', 400);
  }

  return { ticketIds };
};

export const validateRcaInput = (body = {}) => {
  const rca = {};
  for (const field of ['rootCause', 'correctiveActions', 'preventiveActions']) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== 'string') {
        throw new AppError(`${field} must be a string.`, 400);
      }
      const trimmed = body[field].trim();
      if (trimmed.length > 4000) {
        throw new AppError(`${field} cannot exceed 4000 characters.`, 400);
      }
      rca[field] = trimmed;
    }
  }

  if (Object.keys(rca).length === 0) {
    throw new AppError('Provide at least one RCA field to update.', 400);
  }

  return rca;
};

export const validateIncidentListQuery = (query = {}) => {
  const filters = {};

  if (query.classification) {
    const c = String(query.classification).trim();
    if (!INCIDENT_CLASSIFICATIONS.includes(c)) {
      throw new AppError(`Invalid classification filter: ${c}`, 400);
    }
    filters.classification = c;
  }

  if (query.status) {
    const s = String(query.status).trim();
    if (!INCIDENT_STATUSES.includes(s)) {
      throw new AppError(`Invalid status filter: ${s}`, 400);
    }
    filters.status = s;
  }

  if (query.priority) {
    const p = String(query.priority).trim();
    if (!INCIDENT_PRIORITIES.includes(p)) {
      throw new AppError(`Invalid priority filter: ${p}`, 400);
    }
    filters.priority = p;
  }

  if (query.isMajorIncident === 'true') filters.isMajorIncident = true;
  if (query.isMajorIncident === 'false') filters.isMajorIncident = false;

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
    oldest: { createdAt: 1 },
    sla: { slaDeadline: 1 },
    '-sla': { slaDeadline: -1 },
  };
  const sort = sortMap[sortParam] || { createdAt: -1 };

  return { filters, page, limit, sort };
};
