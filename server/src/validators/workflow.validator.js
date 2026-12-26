import mongoose from 'mongoose';
import { IMPACT_LEVELS, URGENCY_LEVELS } from '../config/incidentMatrix.js';
import {
  INCIDENT_CLASSIFICATIONS,
  INCIDENT_STATUSES,
} from '../models/Incident.js';
import {
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../models/Ticket.js';
import { USER_ROLES } from '../models/User.js';
import {
  WORKFLOW_ACTION_TYPES,
  WORKFLOW_TRIGGERS,
} from '../models/WorkflowRule.js';
import { AppError } from '../utils/AppError.js';

export const validateObjectId = (id, label = 'ID') => {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`Invalid ${label}.`, 400);
  }
  return id;
};

const validateConditions = (conditions = {}) => {
  if (typeof conditions !== 'object' || Array.isArray(conditions)) {
    throw new AppError('Conditions must be an object.', 400);
  }

  const clean = {};
  if (conditions.category) {
    if (!TICKET_CATEGORIES.includes(conditions.category)) {
      throw new AppError(`Invalid condition category: ${conditions.category}`, 400);
    }
    clean.category = conditions.category;
  }
  if (conditions.priority) {
    if (!TICKET_PRIORITIES.includes(conditions.priority)) {
      throw new AppError(`Invalid condition priority: ${conditions.priority}`, 400);
    }
    clean.priority = conditions.priority;
  }
  if (conditions.status) {
    const validStatuses = new Set([...TICKET_STATUSES, ...INCIDENT_STATUSES]);
    if (!validStatuses.has(conditions.status)) {
      throw new AppError(`Invalid condition status: ${conditions.status}`, 400);
    }
    clean.status = conditions.status;
  }
  if (conditions.classification) {
    if (!INCIDENT_CLASSIFICATIONS.includes(conditions.classification)) {
      throw new AppError(`Invalid condition classification: ${conditions.classification}`, 400);
    }
    clean.classification = conditions.classification;
  }
  if (conditions.impact) {
    if (!IMPACT_LEVELS.includes(conditions.impact)) {
      throw new AppError(`Invalid condition impact: ${conditions.impact}`, 400);
    }
    clean.impact = conditions.impact;
  }
  if (conditions.urgency) {
    if (!URGENCY_LEVELS.includes(conditions.urgency)) {
      throw new AppError(`Invalid condition urgency: ${conditions.urgency}`, 400);
    }
    clean.urgency = conditions.urgency;
  }

  return clean;
};

const validateActions = (actions) => {
  if (!Array.isArray(actions) || actions.length === 0) {
    throw new AppError('At least one workflow action is required.', 400);
  }

  return actions.map((action) => {
    if (!action || !WORKFLOW_ACTION_TYPES.includes(action.type)) {
      throw new AppError(`Invalid action type: ${action?.type}`, 400);
    }
    const params = action.params && typeof action.params === 'object' ? action.params : {};

    if (action.type === 'ASSIGN_ENGINEER') {
      return {
        type: action.type,
        params: { engineerId: validateObjectId(params.engineerId, 'engineerId') },
      };
    }

    if (action.type === 'SET_PRIORITY') {
      if (!TICKET_PRIORITIES.includes(params.priority)) {
        throw new AppError(`SET_PRIORITY requires valid priority: ${TICKET_PRIORITIES.join(', ')}`, 400);
      }
      return { type: action.type, params: { priority: params.priority } };
    }

    if (action.type === 'ESCALATE_TO_INCIDENT') {
      const classification = params.classification || 'Incident';
      const impact = params.impact || 'High';
      const urgency = params.urgency || 'High';
      if (!INCIDENT_CLASSIFICATIONS.includes(classification)) {
        throw new AppError('Invalid escalation classification.', 400);
      }
      if (!IMPACT_LEVELS.includes(impact) || !URGENCY_LEVELS.includes(urgency)) {
        throw new AppError('Invalid escalation impact or urgency.', 400);
      }
      return { type: action.type, params: { classification, impact, urgency } };
    }

    if (action.type === 'CREATE_NOTIFICATION') {
      const recipientRole = params.recipientRole || USER_ROLES.ADMIN;
      if (params.recipientId) {
        validateObjectId(params.recipientId, 'recipientId');
      } else if (!Object.values(USER_ROLES).includes(recipientRole)) {
        throw new AppError('Invalid notification recipientRole.', 400);
      }
      return {
        type: action.type,
        params: {
          ...(params.recipientId ? { recipientId: params.recipientId } : { recipientRole }),
          title: typeof params.title === 'string' ? params.title.trim().slice(0, 160) : '',
          message: typeof params.message === 'string' ? params.message.trim().slice(0, 1000) : '',
        },
      };
    }

    return { type: action.type, params };
  });
};

export const validateCreateWorkflowInput = (body = {}) => {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 3 || name.length > 120) {
    throw new AppError('Rule name must be between 3 and 120 characters.', 400);
  }

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length > 500) {
    throw new AppError('Description cannot exceed 500 characters.', 400);
  }

  const trigger = typeof body.trigger === 'string' ? body.trigger.trim() : '';
  if (!WORKFLOW_TRIGGERS.includes(trigger)) {
    throw new AppError(`Invalid trigger: ${trigger}`, 400);
  }

  const conditions = validateConditions(body.conditions || {});
  const actions = validateActions(body.actions);

  if (body.isActive !== undefined && typeof body.isActive !== 'boolean') {
    throw new AppError('isActive must be a boolean.', 400);
  }
  const isActive = body.isActive !== undefined ? body.isActive : true;
  const maxExecutionsPerTarget =
    body.maxExecutionsPerTarget !== undefined ? Number(body.maxExecutionsPerTarget) : 1;

  if (!Number.isInteger(maxExecutionsPerTarget) || maxExecutionsPerTarget < 1 || maxExecutionsPerTarget > 10) {
    throw new AppError('maxExecutionsPerTarget must be an integer between 1 and 10.', 400);
  }

  return {
    name,
    description,
    trigger,
    conditions,
    actions,
    isActive,
    maxExecutionsPerTarget,
  };
};

export const validateUpdateWorkflowInput = (body = {}) => {
  const updates = {};
  if (body.name !== undefined) {
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 3 || name.length > 120) {
      throw new AppError('Rule name must be between 3 and 120 characters.', 400);
    }
    updates.name = name;
  }
  if (body.description !== undefined) {
    updates.description = String(body.description).trim().slice(0, 500);
  }
  if (body.trigger !== undefined) {
    const trigger = String(body.trigger).trim();
    if (!WORKFLOW_TRIGGERS.includes(trigger)) {
      throw new AppError(`Invalid trigger: ${trigger}`, 400);
    }
    updates.trigger = trigger;
  }
  if (body.conditions !== undefined) {
    updates.conditions = validateConditions(body.conditions);
  }
  if (body.actions !== undefined) {
    updates.actions = validateActions(body.actions);
  }
  if (body.isActive !== undefined) {
    if (typeof body.isActive !== 'boolean') {
      throw new AppError('isActive must be a boolean.', 400);
    }
    updates.isActive = body.isActive;
  }
  if (body.maxExecutionsPerTarget !== undefined) {
    const n = Number(body.maxExecutionsPerTarget);
    if (!Number.isInteger(n) || n < 1 || n > 10) {
      throw new AppError('maxExecutionsPerTarget must be between 1 and 10.', 400);
    }
    updates.maxExecutionsPerTarget = n;
  }

  if (Object.keys(updates).length === 0) {
    throw new AppError('No update fields provided.', 400);
  }
  return updates;
};

export const validateDryRunInput = (body = {}) => {
  const targetType = body.targetType === 'Incident' ? 'Incident' : 'Ticket';
  const targetId = validateObjectId(body.targetId, 'targetId');
  return { targetType, targetId };
};
