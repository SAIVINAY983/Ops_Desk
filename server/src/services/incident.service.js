import { runInTransaction } from '../config/db.js';
import { calculateIncidentPriority } from '../config/incidentMatrix.js';
import Incident, { generateNextIncidentNumber } from '../models/Incident.js';
import Asset from '../models/Asset.js';
import IncidentActivity from '../models/IncidentActivity.js';
import Ticket from '../models/Ticket.js';
import User, { USER_ROLES } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { domainEvents } from '../utils/domainEvents.js';
import {
  INCIDENT_APPROACHING_SLA_MS,
  STOPPED_INCIDENT_SLA_STATUSES,
  calculateIncidentSlaDeadline,
  computeIncidentSlaMeta,
} from '../utils/incidentSla.js';

const USER_POPULATE = 'name email role';
const TICKET_POPULATE = 'ticketNumber title status priority createdBy';

const ALLOWED_INCIDENT_TRANSITIONS = Object.freeze({
  Open: {
    [USER_ROLES.ENGINEER]: ['Investigating', 'Identified', 'Monitoring', 'Resolved'],
    [USER_ROLES.ADMIN]: ['Investigating', 'Identified', 'Monitoring', 'Resolved', 'Closed'],
  },
  Investigating: {
    [USER_ROLES.ENGINEER]: ['Identified', 'Monitoring', 'Resolved'],
    [USER_ROLES.ADMIN]: ['Open', 'Identified', 'Monitoring', 'Resolved', 'Closed'],
  },
  Identified: {
    [USER_ROLES.ENGINEER]: ['Investigating', 'Monitoring', 'Resolved'],
    [USER_ROLES.ADMIN]: ['Open', 'Investigating', 'Monitoring', 'Resolved', 'Closed'],
  },
  Monitoring: {
    [USER_ROLES.ENGINEER]: ['Investigating', 'Identified', 'Resolved'],
    [USER_ROLES.ADMIN]: ['Open', 'Investigating', 'Identified', 'Resolved', 'Closed'],
  },
  Resolved: {
    [USER_ROLES.ENGINEER]: ['Investigating', 'Closed'],
    [USER_ROLES.ADMIN]: ['Open', 'Investigating', 'Identified', 'Monitoring', 'Closed'],
  },
  Closed: {
    [USER_ROLES.ENGINEER]: [],
    [USER_ROLES.ADMIN]: ['Open', 'Investigating'],
  },
});

const PUBLIC_EMPLOYEE_ACTIVITY_ACTIONS = new Set([
  'INCIDENT_CREATED',
  'STATUS_CHANGED',
  'MAJOR_INCIDENT_DECLARED',
  'PRIORITY_RECALCULATED',
]);

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const createWithSession = async (Model, doc, session) => {
  if (session) {
    const [created] = await Model.create([doc], { session });
    return created;
  }
  return Model.create(doc);
};

const recordActivity = async (
  { incidentId, performedBy, action, previousValue = null, newValue = null },
  session = null
) =>
  createWithSession(
    IncidentActivity,
    {
      incident: incidentId,
      performedBy,
      action,
      previousValue,
      newValue,
    },
    session
  );

const sanitizeUserRefForEmployee = (u) =>
  u ? { _id: u._id, name: u.name, role: u.role } : null;

const serializeIncident = (doc, user, now = new Date()) => {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  obj.sla = computeIncidentSlaMeta(obj, now);

  if (user.role === USER_ROLES.EMPLOYEE) {
    const empId = String(user._id);
    delete obj.rca;
    obj.owner = sanitizeUserRefForEmployee(obj.owner);
    obj.commander = sanitizeUserRefForEmployee(obj.commander);
    obj.createdBy = sanitizeUserRefForEmployee(obj.createdBy);
    obj.linkedTickets = (obj.linkedTickets || []).filter(
      (t) => String(t.createdBy?._id || t.createdBy) === empId
    );
  }

  return obj;
};

const populateIncident = (query) =>
  query
    .populate('createdBy', USER_POPULATE)
    .populate('owner', USER_POPULATE)
    .populate('commander', USER_POPULATE)
    .populate('linkedTickets', TICKET_POPULATE);

const assertIncidentWriteAccess = (incident, user) => {
  if (user.role === USER_ROLES.ADMIN) return;
  if (user.role === USER_ROLES.ENGINEER) {
    const uid = String(user._id);
    const ownerId = incident.owner ? String(incident.owner._id || incident.owner) : null;
    const cmdId = incident.commander ? String(incident.commander._id || incident.commander) : null;
    const creatorId = String(incident.createdBy._id || incident.createdBy);
    if (uid === ownerId || uid === cmdId || (!ownerId && uid === creatorId)) {
      return;
    }
  }
  throw new AppError('Access denied. You do not have permission to modify this incident.', 403);
};

const claimTicketsAtomically = async (ticketIds, incidentId, session) => {
  if (!ticketIds || ticketIds.length === 0) return;

  const existingTickets = await Ticket.find({ _id: { $in: ticketIds } }).session(session || null);
  if (existingTickets.length !== ticketIds.length) {
    throw new AppError('One or more tickets do not exist.', 404);
  }

  const claimedIds = [];
  try {
    for (const ticketId of ticketIds) {
      const updated = await Ticket.findOneAndUpdate(
        {
          _id: ticketId,
          $or: [{ linkedIncident: null }, { linkedIncident: { $exists: false } }],
        },
        { $set: { linkedIncident: incidentId } },
        { new: true, session: session || undefined }
      );

      if (!updated) {
        const current = await Ticket.findById(ticketId).session(session || null);
        if (current && String(current.linkedIncident) === String(incidentId)) {
          throw new AppError(`Ticket ${current.ticketNumber} is already linked to this incident.`, 409);
        }
        throw new AppError(
          `Ticket ${current?.ticketNumber || ticketId} is already linked to another active incident.`,
          409
        );
      }

      claimedIds.push(ticketId);
    }
  } catch (err) {
    // In standalone mode (no session), roll back any tickets claimed in this batch.
    if (!session && claimedIds.length > 0) {
      await Ticket.updateMany(
        { _id: { $in: claimedIds }, linkedIncident: incidentId },
        { $set: { linkedIncident: null } }
      );
    }
    throw err;
  }
};

export const createIncident = async (input, user) => {
  if (input.relatedAsset) {
    const asset = await Asset.findById(input.relatedAsset);
    if (!asset) {
      throw new AppError('Referenced asset not found.', 404);
    }
    if (
      user.role === USER_ROLES.EMPLOYEE &&
      (!asset.assignedTo || String(asset.assignedTo) !== String(user._id))
    ) {
      throw new AppError('Employees can only link incidents to assets assigned to them.', 403);
    }
  }

  const incidentNumber = await generateNextIncidentNumber();
  const now = new Date();
  const priority = calculateIncidentPriority(input.impact, input.urgency);
  const slaDeadline = calculateIncidentSlaDeadline(now, priority);

  const createdId = await runInTransaction(async (session) => {
    const incident = await createWithSession(
      Incident,
      {
        title: input.title,
        description: input.description,
        classification: input.classification,
        impact: input.impact,
        urgency: input.urgency,
        priority,
        status: 'Open',
        incidentNumber,
        createdBy: user._id,
        owner: user.role === USER_ROLES.ENGINEER ? user._id : null,
        linkedTickets: [],
        relatedAsset: input.relatedAsset || null,
        slaDeadline,
        slaBreached: false,
      },
      session
    );

    if (input.linkedTickets.length > 0) {
      await claimTicketsAtomically(input.linkedTickets, incident._id, session);
      incident.linkedTickets = input.linkedTickets;
      await incident.save(session ? { session } : undefined);
    }

    await recordActivity(
      {
        incidentId: incident._id,
        performedBy: user._id,
        action: 'INCIDENT_CREATED',
        newValue: {
          incidentNumber,
          classification: incident.classification,
          impact: incident.impact,
          urgency: incident.urgency,
          priority,
          slaDeadline,
        },
      },
      session
    );

    return incident._id;
  });

  const populated = await populateIncident(Incident.findById(createdId));
  const serialized = serializeIncident(populated, user);

  domainEvents.emit('incident.created', {
    incidentId: serialized._id,
    incidentNumber: serialized.incidentNumber,
    priority: serialized.priority,
    createdBy: user._id,
    incident: serialized,
  });

  return serialized;
};

export const listIncidents = async ({ filters, page, limit, sort }, user) => {
  const queryFilter = {};
  const now = new Date();

  if (filters.classification) queryFilter.classification = filters.classification;
  if (filters.status) queryFilter.status = filters.status;
  if (filters.priority) queryFilter.priority = filters.priority;
  if (filters.isMajorIncident !== undefined) queryFilter.isMajorIncident = filters.isMajorIncident;

  if (filters.sla === 'overdue') {
    queryFilter.status = filters.status ? filters.status : { $nin: STOPPED_INCIDENT_SLA_STATUSES };
    if (STOPPED_INCIDENT_SLA_STATUSES.includes(filters.status)) {
      queryFilter.slaBreached = true;
    } else {
      queryFilter.slaDeadline = { $lt: now };
    }
  } else if (filters.sla === 'approaching') {
    if (STOPPED_INCIDENT_SLA_STATUSES.includes(filters.status)) {
      return {
        incidents: [],
        pagination: { totalRecords: 0, currentPage: page, totalPages: 1, limit },
      };
    }
    queryFilter.status = filters.status ? filters.status : { $nin: STOPPED_INCIDENT_SLA_STATUSES };
    queryFilter.slaDeadline = {
      $gte: now,
      $lte: new Date(now.getTime() + INCIDENT_APPROACHING_SLA_MS),
    };
  }

  if (filters.search) {
    const regex = new RegExp(escapeRegex(filters.search), 'i');
    queryFilter.$or = [{ incidentNumber: regex }, { title: regex }];
  }

  if (user.role === USER_ROLES.EMPLOYEE) {
    const myTicketIds = await Ticket.find({ createdBy: user._id }).distinct('_id');
    queryFilter.$and = [
      ...(queryFilter.$and || []),
      {
        $or: [{ isMajorIncident: true }, { linkedTickets: { $in: myTicketIds } }],
      },
    ];
  }

  const skip = (page - 1) * limit;

  const [incidents, totalRecords] = await Promise.all([
    populateIncident(Incident.find(queryFilter))
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Incident.countDocuments(queryFilter),
  ]);

  const totalPages = Math.ceil(totalRecords / limit) || 1;

  return {
    incidents: incidents.map((inc) => serializeIncident(inc, user, now)),
    pagination: {
      totalRecords,
      currentPage: page,
      totalPages,
      limit,
    },
  };
};

export const getIncidentById = async (incidentId, user) => {
  const incident = await populateIncident(Incident.findById(incidentId));
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  if (user.role === USER_ROLES.EMPLOYEE) {
    const empId = String(user._id);
    const hasOwnLinkedTicket = (incident.linkedTickets || []).some(
      (t) => String(t.createdBy?._id || t.createdBy) === empId
    );
    if (!incident.isMajorIncident && !hasOwnLinkedTicket) {
      throw new AppError('Access denied. You do not have permission to view this incident.', 403);
    }
  }

  let activities = await IncidentActivity.find({ incident: incident._id })
    .populate('performedBy', USER_POPULATE)
    .sort({ createdAt: 1 });

  if (user.role === USER_ROLES.EMPLOYEE) {
    activities = activities
      .filter((a) => PUBLIC_EMPLOYEE_ACTIVITY_ACTIONS.has(a.action))
      .map((a) => {
        const obj = a.toObject();
        obj.performedBy = sanitizeUserRefForEmployee(obj.performedBy);
        return obj;
      });
  }

  return {
    incident: serializeIncident(incident, user),
    activities,
  };
};

export const updateIncident = async (incidentId, updates, user) => {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  assertIncidentWriteAccess(incident, user);

  if (
    (updates.impact !== undefined || updates.urgency !== undefined) &&
    STOPPED_INCIDENT_SLA_STATUSES.includes(incident.status)
  ) {
    throw new AppError('Cannot change impact or urgency after an incident is resolved or closed.', 400);
  }

  const prevPriority = incident.priority;
  const changed = {};
  const previous = {};

  for (const [k, v] of Object.entries(updates)) {
    if (incident[k] !== v) {
      previous[k] = incident[k];
      changed[k] = v;
      incident[k] = v;
    }
  }

  const nextPriority = calculateIncidentPriority(incident.impact, incident.urgency);
  const priorityChanged = nextPriority !== prevPriority;

  if (priorityChanged) {
    incident.priority = nextPriority;
    if (!STOPPED_INCIDENT_SLA_STATUSES.includes(incident.status)) {
      incident.slaDeadline = calculateIncidentSlaDeadline(incident.createdAt, nextPriority);
      incident.slaApproachingNotifiedAt = null;
      if (incident.slaDeadline > new Date()) {
        incident.slaBreachedNotifiedAt = null;
        incident.slaBreached = false;
      }
    }
  }

  await runInTransaction(async (session) => {
    await incident.save(session ? { session } : undefined);

    if (priorityChanged) {
      await recordActivity(
        {
          incidentId: incident._id,
          performedBy: user._id,
          action: 'PRIORITY_RECALCULATED',
          previousValue: prevPriority,
          newValue: nextPriority,
        },
        session
      );
    }

    if (Object.keys(changed).length > 0) {
      await recordActivity(
        {
          incidentId: incident._id,
          performedBy: user._id,
          action: 'INCIDENT_UPDATED',
          previousValue: previous,
          newValue: changed,
        },
        session
      );
    }
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  return serializeIncident(populated, user);
};

export const setMajorIncident = async (incidentId, { isMajorIncident, commander }, adminUser) => {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const targetCommanderId = commander || incident.commander;
  if (isMajorIncident && !targetCommanderId) {
    throw new AppError('A valid Incident Commander must be assigned when declaring a Major Incident.', 400);
  }

  if (commander) {
    const cmdUser = await User.findById(commander);
    if (
      !cmdUser ||
      !cmdUser.isActive ||
      ![USER_ROLES.ENGINEER, USER_ROLES.ADMIN].includes(cmdUser.role)
    ) {
      throw new AppError('Incident Commander must be an active ENGINEER or ADMIN.', 400);
    }
  }

  const prevMajor = incident.isMajorIncident;
  const prevCommander = incident.commander ? String(incident.commander) : null;

  incident.isMajorIncident = isMajorIncident;
  incident.majorDeclaredAt = isMajorIncident ? incident.majorDeclaredAt || new Date() : null;
  if (commander) {
    incident.commander = commander;
  }

  await runInTransaction(async (session) => {
    await incident.save(session ? { session } : undefined);

    if (prevMajor !== isMajorIncident) {
      await recordActivity(
        {
          incidentId: incident._id,
          performedBy: adminUser._id,
          action: 'MAJOR_INCIDENT_DECLARED',
          previousValue: prevMajor,
          newValue: isMajorIncident,
        },
        session
      );
    }

    if (commander && prevCommander !== String(commander)) {
      await recordActivity(
        {
          incidentId: incident._id,
          performedBy: adminUser._id,
          action: 'COMMANDER_ASSIGNED',
          previousValue: prevCommander,
          newValue: String(commander),
        },
        session
      );
    }
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  const serialized = serializeIncident(populated, adminUser);

  if (isMajorIncident && !prevMajor) {
    domainEvents.emit('incident.majorDeclared', {
      incidentId: incident._id,
      incidentNumber: incident.incidentNumber,
      commander: incident.commander,
      incident: serialized,
      eventStamp: Date.now(),
    });
  }

  return serialized;
};

export const assignIncident = async (incidentId, { owner, commander }, adminUser) => {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  const validateResponder = async (userId, label) => {
    const u = await User.findById(userId);
    if (!u || !u.isActive || ![USER_ROLES.ENGINEER, USER_ROLES.ADMIN].includes(u.role)) {
      throw new AppError(`${label} must be an active ENGINEER or ADMIN.`, 400);
    }
  };

  if (owner) await validateResponder(owner, 'Incident Owner');
  if (commander) await validateResponder(commander, 'Incident Commander');

  const prevOwner = incident.owner ? String(incident.owner) : null;
  const prevCommander = incident.commander ? String(incident.commander) : null;

  if (owner) incident.owner = owner;
  if (commander) incident.commander = commander;

  await runInTransaction(async (session) => {
    await incident.save(session ? { session } : undefined);

    if (owner && prevOwner !== String(owner)) {
      await recordActivity(
        {
          incidentId: incident._id,
          performedBy: adminUser._id,
          action: 'OWNER_ASSIGNED',
          previousValue: prevOwner,
          newValue: String(owner),
        },
        session
      );
    }

    if (commander && prevCommander !== String(commander)) {
      await recordActivity(
        {
          incidentId: incident._id,
          performedBy: adminUser._id,
          action: 'COMMANDER_ASSIGNED',
          previousValue: prevCommander,
          newValue: String(commander),
        },
        session
      );
    }
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  return serializeIncident(populated, adminUser);
};

export const updateIncidentStatus = async (incidentId, { status }, user) => {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  assertIncidentWriteAccess(incident, user);

  const previousStatus = incident.status;
  const now = new Date();

  if (previousStatus !== status) {
    const allowed = ALLOWED_INCIDENT_TRANSITIONS[previousStatus]?.[user.role] || [];
    if (!allowed.includes(status)) {
      throw new AppError(
        `Invalid status transition from "${previousStatus}" to "${status}" for role ${user.role}.`,
        400
      );
    }
  }

  incident.status = status;

  if (status === 'Resolved') {
    if (!incident.resolvedAt) incident.resolvedAt = now;
    incident.slaBreached = incident.slaDeadline ? incident.resolvedAt > incident.slaDeadline : false;
  } else if (status === 'Closed') {
    if (!incident.closedAt) incident.closedAt = now;
    const stopTime = incident.resolvedAt || incident.closedAt;
    incident.slaBreached = incident.slaDeadline ? stopTime > incident.slaDeadline : false;
  } else if (STOPPED_INCIDENT_SLA_STATUSES.includes(previousStatus)) {
    incident.resolvedAt = null;
    incident.closedAt = null;
    incident.slaBreached = false;
  }

  await runInTransaction(async (session) => {
    await incident.save(session ? { session } : undefined);

    if (STOPPED_INCIDENT_SLA_STATUSES.includes(status) && incident.linkedTickets.length > 0) {
      await Ticket.updateMany(
        { _id: { $in: incident.linkedTickets }, linkedIncident: incident._id },
        { $set: { linkedIncident: null } },
        session ? { session } : undefined
      );
    }

    if (previousStatus !== status) {
      await recordActivity(
        {
          incidentId: incident._id,
          performedBy: user._id,
          action: 'STATUS_CHANGED',
          previousValue: previousStatus,
          newValue: status,
        },
        session
      );
    }
  });

  if (previousStatus !== status) {
    domainEvents.emit('incident.statusChanged', {
      incidentId: incident._id,
      incidentNumber: incident.incidentNumber,
      previousStatus,
      newStatus: status,
    });
  }

  const populated = await populateIncident(Incident.findById(incident._id));
  return serializeIncident(populated, user, now);
};

export const linkTickets = async (incidentId, ticketIds, user) => {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  assertIncidentWriteAccess(incident, user);

  if (STOPPED_INCIDENT_SLA_STATUSES.includes(incident.status)) {
    throw new AppError('Cannot link tickets to a resolved or closed incident.', 400);
  }

  await runInTransaction(async (session) => {
    await claimTicketsAtomically(ticketIds, incident._id, session);

    await Incident.findByIdAndUpdate(
      incident._id,
      { $addToSet: { linkedTickets: { $each: ticketIds } } },
      { session: session || undefined }
    );

    await recordActivity(
      {
        incidentId: incident._id,
        performedBy: user._id,
        action: 'TICKET_LINKED',
        newValue: { ticketIds: ticketIds.map(String) },
      },
      session
    );
  });

  domainEvents.emit('incident.ticketLinked', {
    incidentId: incident._id,
    ticketIds: ticketIds.map(String),
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  return serializeIncident(populated, user);
};

export const unlinkTicket = async (incidentId, ticketId, user) => {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  assertIncidentWriteAccess(incident, user);

  const isLinked = incident.linkedTickets.some((id) => String(id) === String(ticketId));
  if (!isLinked) {
    throw new AppError('Ticket is not linked to this incident.', 404);
  }

  await runInTransaction(async (session) => {
    await Incident.findByIdAndUpdate(
      incident._id,
      { $pull: { linkedTickets: ticketId } },
      { session: session || undefined }
    );

    await Ticket.updateOne(
      { _id: ticketId, linkedIncident: incident._id },
      { $set: { linkedIncident: null } },
      session ? { session } : undefined
    );

    await recordActivity(
      {
        incidentId: incident._id,
        performedBy: user._id,
        action: 'TICKET_UNLINKED',
        previousValue: { ticketId: String(ticketId) },
      },
      session
    );
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  return serializeIncident(populated, user);
};

export const updateRca = async (incidentId, rcaUpdates, user) => {
  const incident = await Incident.findById(incidentId);
  if (!incident) {
    throw new AppError('Incident not found.', 404);
  }

  assertIncidentWriteAccess(incident, user);

  const previousRca = {
    rootCause: incident.rca?.rootCause || '',
    correctiveActions: incident.rca?.correctiveActions || '',
    preventiveActions: incident.rca?.preventiveActions || '',
  };

  incident.rca = {
    ...previousRca,
    ...rcaUpdates,
    updatedBy: user._id,
    updatedAt: new Date(),
  };

  await runInTransaction(async (session) => {
    await incident.save(session ? { session } : undefined);

    await recordActivity(
      {
        incidentId: incident._id,
        performedBy: user._id,
        action: 'RCA_UPDATED',
        previousValue: previousRca,
        newValue: rcaUpdates,
      },
      session
    );
  });

  const populated = await populateIncident(Incident.findById(incident._id));
  return serializeIncident(populated, user);
};

export const getIncidentActivity = async (incidentId, user) => {
  const result = await getIncidentById(incidentId, user);
  return result.activities;
};
