import { runInTransaction } from '../config/db.js';
import Ticket, { generateNextTicketNumber } from '../models/Ticket.js';
import Asset from '../models/Asset.js';
import Comment from '../models/Comment.js';
import TicketActivity from '../models/TicketActivity.js';
import User, { USER_ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { domainEvents } from '../utils/domainEvents.js';
import {
  APPROACHING_SLA_MS,
  STOPPED_SLA_STATUSES,
  calculateSlaDeadline,
  computeSlaMeta,
} from '../utils/sla.js';

const USER_POPULATE_FIELDS = 'name email role';

const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  Open: {
    [USER_ROLES.ENGINEER]: ['Assigned', 'In Progress'],
    [USER_ROLES.ADMIN]: ['Assigned', 'In Progress', 'Resolved', 'Closed'],
  },
  Assigned: {
    [USER_ROLES.ENGINEER]: ['In Progress', 'Resolved'],
    [USER_ROLES.ADMIN]: ['Open', 'In Progress', 'Resolved', 'Closed'],
  },
  'In Progress': {
    [USER_ROLES.ENGINEER]: ['Assigned', 'Resolved'],
    [USER_ROLES.ADMIN]: ['Open', 'Assigned', 'Resolved', 'Closed'],
  },
  Resolved: {
    [USER_ROLES.ENGINEER]: ['In Progress', 'Closed'],
    [USER_ROLES.ADMIN]: ['Open', 'Assigned', 'In Progress', 'Closed'],
  },
  Closed: {
    [USER_ROLES.ENGINEER]: [],
    [USER_ROLES.ADMIN]: ['Open', 'Assigned', 'In Progress'],
  },
});

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createWithSession = async (Model, doc, session) => {
  if (session) {
    const [created] = await Model.create([doc], { session });
    return created;
  }
  return Model.create(doc);
};

const serializeTicket = (ticketDoc, now = new Date()) => {
  const obj = typeof ticketDoc.toObject === 'function' ? ticketDoc.toObject() : { ...ticketDoc };
  obj.sla = computeSlaMeta(obj, now);
  return obj;
};

const recordActivity = async (
  { ticketId, performedBy, action, previousValue = null, newValue = null },
  session = null
) =>
  createWithSession(
    TicketActivity,
    {
      ticket: ticketId,
      performedBy,
      action,
      previousValue,
      newValue,
    },
    session
  );

const assertTicketAccess = (ticket, user) => {
  if (user.role === USER_ROLES.ADMIN) return;

  const userId = String(user._id);
  const creatorId = String(ticket.createdBy?._id || ticket.createdBy);
  const assigneeId = ticket.assignedTo ? String(ticket.assignedTo?._id || ticket.assignedTo) : null;

  if (user.role === USER_ROLES.EMPLOYEE && creatorId === userId) return;
  if (user.role === USER_ROLES.ENGINEER && assigneeId === userId) return;

  throw new AppError('Access denied. You do not have permission to access this ticket.', 403);
};

export const createTicket = async (input, user) => {
  if (input.relatedAsset) {
    const asset = await Asset.findById(input.relatedAsset);
    if (!asset) {
      throw new AppError('Referenced asset not found.', 404);
    }
    if (
      user.role === USER_ROLES.EMPLOYEE &&
      (!asset.assignedTo || String(asset.assignedTo) !== String(user._id))
    ) {
      throw new AppError('Employees can only link tickets to assets assigned to them.', 403);
    }
  }

  const ticketNumber = await generateNextTicketNumber();
  const now = new Date();
  const slaDeadline = calculateSlaDeadline(now, input.priority);

  const createdId = await runInTransaction(async (session) => {
    const ticket = await createWithSession(
      Ticket,
      {
        ...input,
        ticketNumber,
        createdBy: user._id,
        status: 'Open',
        slaDeadline,
        slaBreached: false,
      },
      session
    );

    await recordActivity(
      {
        ticketId: ticket._id,
        performedBy: user._id,
        action: 'TICKET_CREATED',
        newValue: {
          ticketNumber: ticket.ticketNumber,
          category: ticket.category,
          priority: ticket.priority,
          status: ticket.status,
          slaDeadline,
        },
      },
      session
    );

    return ticket._id;
  });

  const populated = await Ticket.findById(createdId)
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('assignedTo', USER_POPULATE_FIELDS);

  const serialized = serializeTicket(populated);
  domainEvents.emit('ticket.created', { ticket: serialized, automationDepth: 0 });
  return serialized;
};

export const listTickets = async ({ filters, page, limit, sort }, user) => {
  const queryFilter = {};
  const now = new Date();

  if (filters.status) queryFilter.status = filters.status;
  if (filters.priority) queryFilter.priority = filters.priority;
  if (filters.category) queryFilter.category = filters.category;

  if (filters.sla === 'overdue') {
    queryFilter.status = filters.status ? filters.status : { $nin: STOPPED_SLA_STATUSES };
    if (STOPPED_SLA_STATUSES.includes(filters.status)) {
      queryFilter.slaBreached = true;
    } else {
      queryFilter.slaDeadline = { $lt: now };
    }
  } else if (filters.sla === 'approaching') {
    if (STOPPED_SLA_STATUSES.includes(filters.status)) {
      return {
        tickets: [],
        pagination: { totalRecords: 0, currentPage: page, totalPages: 1, limit },
      };
    }
    queryFilter.status = filters.status ? filters.status : { $nin: STOPPED_SLA_STATUSES };
    queryFilter.slaDeadline = {
      $gte: now,
      $lte: new Date(now.getTime() + APPROACHING_SLA_MS),
    };
  }

  if (filters.search) {
    const regex = new RegExp(escapeRegex(filters.search), 'i');
    queryFilter.$or = [{ ticketNumber: regex }, { title: regex }];
  }

  if (user.role === USER_ROLES.EMPLOYEE) {
    queryFilter.createdBy = user._id;
  } else if (user.role === USER_ROLES.ENGINEER) {
    queryFilter.assignedTo = user._id;
  } else if (user.role === USER_ROLES.ADMIN && filters.assignedTo) {
    queryFilter.assignedTo = filters.assignedTo;
  }

  const skip = (page - 1) * limit;

  const [tickets, totalRecords] = await Promise.all([
    Ticket.find(queryFilter)
      .populate('createdBy', USER_POPULATE_FIELDS)
      .populate('assignedTo', USER_POPULATE_FIELDS)
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Ticket.countDocuments(queryFilter),
  ]);

  const totalPages = Math.ceil(totalRecords / limit) || 1;

  return {
    tickets: tickets.map((t) => serializeTicket(t, now)),
    pagination: {
      totalRecords,
      currentPage: page,
      totalPages,
      limit,
    },
  };
};

export const getTicketById = async (ticketId, user) => {
  const ticket = await Ticket.findById(ticketId)
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('assignedTo', USER_POPULATE_FIELDS);

  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  assertTicketAccess(ticket, user);

  const [comments, activities] = await Promise.all([
    Comment.find({ ticket: ticket._id })
      .populate('author', USER_POPULATE_FIELDS)
      .sort({ createdAt: 1 }),
    TicketActivity.find({ ticket: ticket._id })
      .populate('performedBy', USER_POPULATE_FIELDS)
      .sort({ createdAt: 1 }),
  ]);

  return { ticket: serializeTicket(ticket), comments, activities };
};

export const updateTicket = async (ticketId, updates, user, options = {}) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  assertTicketAccess(ticket, user);

  if (user.role === USER_ROLES.EMPLOYEE && ticket.status !== 'Open') {
    throw new AppError('Employees can only edit tickets while they are in Open status.', 400);
  }

  if (updates.priority !== undefined && STOPPED_SLA_STATUSES.includes(ticket.status)) {
    throw new AppError('Cannot change priority after a ticket has been resolved or closed.', 400);
  }

  const previousPriority = ticket.priority;
  const changedFields = {};
  const previousFields = {};

  for (const [key, value] of Object.entries(updates)) {
    if (ticket[key] !== value) {
      previousFields[key] = ticket[key];
      changedFields[key] = value;
      ticket[key] = value;
    }
  }

  if (changedFields.priority !== undefined && !STOPPED_SLA_STATUSES.includes(ticket.status)) {
    ticket.slaDeadline = calculateSlaDeadline(ticket.createdAt, changedFields.priority);
    ticket.slaApproachingNotifiedAt = null;
    if (ticket.slaDeadline > new Date()) {
      ticket.slaBreachedNotifiedAt = null;
      ticket.slaBreached = false;
    }
  }

  await runInTransaction(async (session) => {
    await ticket.save(session ? { session } : undefined);

    if (changedFields.priority !== undefined) {
      await recordActivity(
        {
          ticketId: ticket._id,
          performedBy: user._id,
          action: 'PRIORITY_CHANGED',
          previousValue: previousPriority,
          newValue: changedFields.priority,
        },
        session
      );
      delete previousFields.priority;
      delete changedFields.priority;
    }

    if (Object.keys(changedFields).length > 0) {
      await recordActivity(
        {
          ticketId: ticket._id,
          performedBy: user._id,
          action: 'TICKET_UPDATED',
          previousValue: previousFields,
          newValue: changedFields,
        },
        session
      );
    }
  });

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('assignedTo', USER_POPULATE_FIELDS);

  const serialized = serializeTicket(populated);
  if (!options.skipWorkflowEmit && previousPriority !== serialized.priority) {
    domainEvents.emit('ticket.priorityChanged', {
      ticket: serialized,
      eventStamp: Date.now(),
      automationDepth: 0,
    });
  }
  return serialized;
};

export const assignTicket = async (ticketId, engineerId, adminUser, options = {}) => {
  const [ticket, engineer] = await Promise.all([
    Ticket.findById(ticketId),
    User.findById(engineerId),
  ]);

  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  if (!engineer || !engineer.isActive || engineer.role !== USER_ROLES.ENGINEER) {
    throw new AppError('Target assignee must be an active ENGINEER account.', 400);
  }

  const previousAssignee = ticket.assignedTo ? String(ticket.assignedTo) : null;
  const previousStatus = ticket.status;

  ticket.assignedTo = engineer._id;
  if (ticket.status === 'Open') {
    ticket.status = 'Assigned';
  }

  await runInTransaction(async (session) => {
    await ticket.save(session ? { session } : undefined);

    await recordActivity(
      {
        ticketId: ticket._id,
        performedBy: adminUser._id,
        action: 'TICKET_ASSIGNED',
        previousValue: previousAssignee,
        newValue: String(engineer._id),
      },
      session
    );

    if (previousStatus !== ticket.status) {
      await recordActivity(
        {
          ticketId: ticket._id,
          performedBy: adminUser._id,
          action: 'STATUS_CHANGED',
          previousValue: previousStatus,
          newValue: ticket.status,
        },
        session
      );
    }
  });

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('assignedTo', USER_POPULATE_FIELDS);

  const serialized = serializeTicket(populated);
  if (!options.skipWorkflowEmit) {
    domainEvents.emit('ticket.assigned', {
      ticket: serialized,
      eventStamp: Date.now(),
      automationDepth: 0,
    });
  }
  return serialized;
};

export const updateTicketStatus = async (ticketId, { status, resolutionNotes }, user, options = {}) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  assertTicketAccess(ticket, user);

  const previousStatus = ticket.status;
  const now = new Date();

  if (previousStatus !== status) {
    const allowedTargets = ALLOWED_STATUS_TRANSITIONS[previousStatus]?.[user.role] || [];
    if (!allowedTargets.includes(status)) {
      throw new AppError(
        `Invalid status transition from "${previousStatus}" to "${status}" for role ${user.role}.`,
        400
      );
    }

    if ((status === 'Assigned' || status === 'In Progress') && !ticket.assignedTo) {
      throw new AppError(
        `Cannot move ticket to "${status}" without an assigned engineer.`,
        400
      );
    }
  }

  ticket.status = status;

  if (resolutionNotes !== undefined) {
    ticket.resolutionNotes = resolutionNotes;
  }

  if (status === 'Resolved') {
    if (!ticket.resolvedAt) ticket.resolvedAt = now;
    ticket.slaBreached = ticket.slaDeadline ? ticket.resolvedAt > ticket.slaDeadline : false;
  } else if (status === 'Closed') {
    if (!ticket.closedAt) ticket.closedAt = now;
    const stopTime = ticket.resolvedAt || ticket.closedAt;
    ticket.slaBreached = ticket.slaDeadline ? stopTime > ticket.slaDeadline : false;
  } else if (STOPPED_SLA_STATUSES.includes(previousStatus)) {
    // Reopening from Resolved/Closed clears stale resolution/closure timestamps and resumes SLA.
    ticket.resolvedAt = null;
    ticket.closedAt = null;
    ticket.slaBreached = false;
    ticket.slaApproachingNotifiedAt = null;
    ticket.slaBreachedNotifiedAt = null;
    if (status === 'Open') {
      ticket.assignedTo = null;
    }
  }

  await runInTransaction(async (session) => {
    await ticket.save(session ? { session } : undefined);

    if (previousStatus !== status) {
      await recordActivity(
        {
          ticketId: ticket._id,
          performedBy: user._id,
          action: 'STATUS_CHANGED',
          previousValue: previousStatus,
          newValue: status,
        },
        session
      );
    }
  });

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('assignedTo', USER_POPULATE_FIELDS);

  const serialized = serializeTicket(populated, now);
  if (!options.skipWorkflowEmit && previousStatus !== status) {
    domainEvents.emit('ticket.statusChanged', {
      ticket: serialized,
      eventStamp: Date.now(),
      automationDepth: 0,
    });
  }
  return serialized;
};

export const addComment = async (ticketId, { message }, user) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  assertTicketAccess(ticket, user);

  const commentId = await runInTransaction(async (session) => {
    const comment = await createWithSession(
      Comment,
      {
        ticket: ticket._id,
        author: user._id,
        message,
      },
      session
    );

    await recordActivity(
      {
        ticketId: ticket._id,
        performedBy: user._id,
        action: 'COMMENT_ADDED',
        newValue: { commentId: comment._id },
      },
      session
    );

    return comment._id;
  });

  return Comment.findById(commentId).populate('author', USER_POPULATE_FIELDS);
};

export const getComments = async (ticketId, user) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  assertTicketAccess(ticket, user);

  return Comment.find({ ticket: ticket._id })
    .populate('author', USER_POPULATE_FIELDS)
    .sort({ createdAt: 1 });
};

export const getActivityHistory = async (ticketId, user) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  assertTicketAccess(ticket, user);

  return TicketActivity.find({ ticket: ticket._id })
    .populate('performedBy', USER_POPULATE_FIELDS)
    .sort({ createdAt: 1 });
};
