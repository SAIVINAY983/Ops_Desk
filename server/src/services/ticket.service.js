import Ticket, { generateNextTicketNumber } from '../models/Ticket.js';
import Comment from '../models/Comment.js';
import TicketActivity from '../models/TicketActivity.js';
import User, { USER_ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import {
  APPROACHING_SLA_MS,
  STOPPED_SLA_STATUSES,
  calculateSlaDeadline,
  computeSlaMeta,
} from '../utils/sla.js';

const USER_POPULATE_FIELDS = 'name email role';

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const serializeTicket = (ticketDoc, now = new Date()) => {
  const obj = typeof ticketDoc.toObject === 'function' ? ticketDoc.toObject() : { ...ticketDoc };
  obj.sla = computeSlaMeta(obj, now);
  return obj;
};

const recordActivity = async ({ ticketId, performedBy, action, previousValue = null, newValue = null }) =>
  TicketActivity.create({
    ticket: ticketId,
    performedBy,
    action,
    previousValue,
    newValue,
  });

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
  const ticketNumber = await generateNextTicketNumber();
  const now = new Date();
  const slaDeadline = calculateSlaDeadline(now, input.priority);

  const ticket = await Ticket.create({
    ...input,
    ticketNumber,
    createdBy: user._id,
    status: 'Open',
    slaDeadline,
    slaBreached: false,
  });

  await recordActivity({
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
  });

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('assignedTo', USER_POPULATE_FIELDS);

  return serializeTicket(populated);
};

export const listTickets = async ({ filters, page, limit, sort }, user) => {
  const queryFilter = {};
  const now = new Date();

  if (filters.status) queryFilter.status = filters.status;
  if (filters.priority) queryFilter.priority = filters.priority;
  if (filters.category) queryFilter.category = filters.category;

  if (filters.sla === 'overdue') {
    queryFilter.status = filters.status
      ? filters.status
      : { $nin: STOPPED_SLA_STATUSES };
    if (STOPPED_SLA_STATUSES.includes(filters.status)) {
      queryFilter.slaBreached = true;
    } else {
      queryFilter.slaDeadline = { $lt: now };
    }
  } else if (filters.sla === 'approaching') {
    queryFilter.status = filters.status
      ? filters.status
      : { $nin: STOPPED_SLA_STATUSES };
    if (STOPPED_SLA_STATUSES.includes(filters.status)) {
      queryFilter._id = null; // Stopped tickets cannot be approaching deadline
    } else {
      queryFilter.slaDeadline = {
        $gte: now,
        $lte: new Date(now.getTime() + APPROACHING_SLA_MS),
      };
    }
  }

  if (filters.search) {
    const regex = new RegExp(escapeRegex(filters.search), 'i');
    queryFilter.$or = [{ ticketNumber: regex }, { title: regex }];
  }

  // Enforce strict role-based visibility regardless of client query parameters.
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

export const updateTicket = async (ticketId, updates, user) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  assertTicketAccess(ticket, user);

  if (user.role === USER_ROLES.EMPLOYEE && ticket.status !== 'Open') {
    throw new AppError('Employees can only edit tickets while they are in Open status.', 400);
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

  // Documented SLA recalculation rule:
  // When priority changes on an active ticket, recalculate slaDeadline from createdAt.
  if (changedFields.priority !== undefined && !STOPPED_SLA_STATUSES.includes(ticket.status)) {
    ticket.slaDeadline = calculateSlaDeadline(ticket.createdAt, changedFields.priority);
  }

  await ticket.save();

  if (changedFields.priority !== undefined) {
    await recordActivity({
      ticketId: ticket._id,
      performedBy: user._id,
      action: 'PRIORITY_CHANGED',
      previousValue: previousPriority,
      newValue: changedFields.priority,
    });
    delete previousFields.priority;
    delete changedFields.priority;
  }

  if (Object.keys(changedFields).length > 0) {
    await recordActivity({
      ticketId: ticket._id,
      performedBy: user._id,
      action: 'TICKET_UPDATED',
      previousValue: previousFields,
      newValue: changedFields,
    });
  }

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('assignedTo', USER_POPULATE_FIELDS);

  return serializeTicket(populated);
};

export const assignTicket = async (ticketId, engineerId, adminUser) => {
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

  await ticket.save();

  await recordActivity({
    ticketId: ticket._id,
    performedBy: adminUser._id,
    action: 'TICKET_ASSIGNED',
    previousValue: previousAssignee,
    newValue: String(engineer._id),
  });

  if (previousStatus !== ticket.status) {
    await recordActivity({
      ticketId: ticket._id,
      performedBy: adminUser._id,
      action: 'STATUS_CHANGED',
      previousValue: previousStatus,
      newValue: ticket.status,
    });
  }

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('assignedTo', USER_POPULATE_FIELDS);

  return serializeTicket(populated);
};

export const updateTicketStatus = async (ticketId, { status, resolutionNotes }, user) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  assertTicketAccess(ticket, user);

  const previousStatus = ticket.status;
  const now = new Date();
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
  } else {
    // Reopened ticket resumes active SLA tracking
    ticket.slaBreached = false;
  }

  await ticket.save();

  if (previousStatus !== status) {
    await recordActivity({
      ticketId: ticket._id,
      performedBy: user._id,
      action: 'STATUS_CHANGED',
      previousValue: previousStatus,
      newValue: status,
    });
  }

  const populated = await Ticket.findById(ticket._id)
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('assignedTo', USER_POPULATE_FIELDS);

  return serializeTicket(populated, now);
};

export const addComment = async (ticketId, { message }, user) => {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) {
    throw new AppError('Ticket not found.', 404);
  }

  assertTicketAccess(ticket, user);

  const comment = await Comment.create({
    ticket: ticket._id,
    author: user._id,
    message,
  });

  await recordActivity({
    ticketId: ticket._id,
    performedBy: user._id,
    action: 'COMMENT_ADDED',
    newValue: { commentId: comment._id },
  });

  return Comment.findById(comment._id).populate('author', USER_POPULATE_FIELDS);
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
