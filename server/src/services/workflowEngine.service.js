import Incident from '../models/Incident.js';
import Ticket from '../models/Ticket.js';
import User, { USER_ROLES } from '../models/User.js';
import WorkflowExecution from '../models/WorkflowExecution.js';
import WorkflowRule from '../models/WorkflowRule.js';
import { AppError } from '../utils/AppError.js';
import {
  INCIDENT_APPROACHING_SLA_MS,
  STOPPED_INCIDENT_SLA_STATUSES,
} from '../utils/incidentSla.js';
import {
  APPROACHING_SLA_MS,
  STOPPED_SLA_STATUSES,
} from '../utils/sla.js';
import * as incidentService from './incident.service.js';
import * as notificationService from './notification.service.js';
import * as ticketService from './ticket.service.js';

const MAX_AUTOMATION_DEPTH = 1;
const RETRY_DELAYS_MS = [30 * 1000, 2 * 60 * 1000, 10 * 60 * 1000];

const SYSTEM_ACTOR = Object.freeze({
  _id: null,
  role: USER_ROLES.ADMIN,
  name: 'OpsDesk Automation',
});

let cachedSystemActorId = null;

const getSystemActor = async () => {
  if (!cachedSystemActorId) {
    const admin = await User.findOne({ role: USER_ROLES.ADMIN, isActive: true }).select('_id name role');
    if (admin) cachedSystemActorId = admin._id;
  }
  return { ...SYSTEM_ACTOR, _id: cachedSystemActorId };
};

export const matchesConditions = (conditions = {}, entity = {}) => {
  const fields = ['category', 'priority', 'status', 'classification', 'impact', 'urgency'];
  for (const field of fields) {
    const expected = conditions?.[field];
    if (expected !== undefined && expected !== null && expected !== '') {
      if (entity?.[field] !== expected) {
        return false;
      }
    }
  }
  return true;
};

const executeAction = async (action, { targetType, targetId, entity, actor }) => {
  const { type, params = {} } = action;

  if (type === 'ASSIGN_ENGINEER') {
    if (targetType !== 'Ticket') {
      throw new Error('ASSIGN_ENGINEER action is only valid for Ticket targets.');
    }
    await ticketService.assignTicket(targetId, params.engineerId, actor, { skipWorkflowEmit: true });
    return `Assigned to engineer ${params.engineerId}`;
  }

  if (type === 'SET_PRIORITY') {
    if (targetType !== 'Ticket') {
      throw new Error('SET_PRIORITY action is only valid for Ticket targets.');
    }
    await ticketService.updateTicket(
      targetId,
      { priority: params.priority },
      actor,
      { skipWorkflowEmit: true }
    );
    return `Priority set to ${params.priority}`;
  }

  if (type === 'ESCALATE_TO_INCIDENT') {
    if (targetType !== 'Ticket') {
      throw new Error('ESCALATE_TO_INCIDENT action is only valid for Ticket targets.');
    }
    const freshTicket = await Ticket.findById(targetId);
    if (!freshTicket) throw new Error('Target ticket not found for escalation.');
    if (freshTicket.linkedIncident) {
      return `Ticket already linked to incident ${freshTicket.linkedIncident}`;
    }

    const inc = await incidentService.createIncident(
      {
        title: `Escalated: ${freshTicket.ticketNumber} - ${freshTicket.title}`,
        description: freshTicket.description || `Auto-escalated from ${freshTicket.ticketNumber}`,
        classification: params.classification || 'Incident',
        impact: params.impact || 'High',
        urgency: params.urgency || 'High',
        linkedTickets: [freshTicket._id],
      },
      actor
    );
    return `Escalated to ${inc.incidentNumber}`;
  }

  if (type === 'CREATE_NOTIFICATION') {
    const label = entity?.ticketNumber || entity?.incidentNumber || String(targetId);
    await notificationService.createNotifications({
      recipientId: params.recipientId,
      recipientRole: params.recipientRole || USER_ROLES.ADMIN,
      title: params.title || `Workflow Alert: ${label}`,
      message: params.message || `Automated rule triggered on ${targetType} ${label}.`,
      type: 'WORKFLOW',
      targetType,
      targetId,
    });
    return `Notification created`;
  }

  throw new Error(`Unsupported action type: ${type}`);
};

const runRuleActions = async (rule, context) => {
  const actor = await getSystemActor();
  if (!actor._id) {
    throw new Error('No active ADMIN user available to attribute automated actions.');
  }

  const actionsExecuted = [];
  for (const action of rule.actions) {
    const detail = await executeAction(action, { ...context, actor });
    actionsExecuted.push({ type: action.type, status: 'succeeded', detail });
  }
  return actionsExecuted;
};

export const processEvent = async ({
  trigger,
  targetType,
  targetId,
  entity,
  eventKey,
  automationDepth = 0,
}) => {
  if (automationDepth >= MAX_AUTOMATION_DEPTH) {
    return;
  }

  const rules = await WorkflowRule.find({ trigger, isActive: true }).sort({ createdAt: 1 });
  if (rules.length === 0) return;

  for (const rule of rules) {
    if (!matchesConditions(rule.conditions, entity)) {
      continue;
    }

    const existingSuccessCount = await WorkflowExecution.countDocuments({
      rule: rule._id,
      targetId,
      status: 'succeeded',
    });

    if (existingSuccessCount >= rule.maxExecutionsPerTarget) {
      continue;
    }

    const idempotencyKey = `${rule._id}:${trigger}:${targetId}:${eventKey}`;
    let execution;
    try {
      execution = await WorkflowExecution.create({
        rule: rule._id,
        trigger,
        targetType,
        targetId,
        idempotencyKey,
        status: 'pending',
        attempts: 1,
      });
    } catch (err) {
      if (err.code === 11000) {
        continue; // Already claimed/executed for this idempotencyKey
      }
      throw err;
    }

    try {
      const actionsExecuted = await runRuleActions(rule, { targetType, targetId, entity });
      execution.status = 'succeeded';
      execution.actionsExecuted = actionsExecuted;
      execution.executedAt = new Date();
      execution.nextRetryAt = null;
      await execution.save();

      await WorkflowRule.updateOne({ _id: rule._id }, { $inc: { executionCount: 1 } });
    } catch (err) {
      const delayMs = RETRY_DELAYS_MS[0];
      execution.status = 'failed';
      execution.lastError = err.message || 'Workflow execution failed';
      execution.nextRetryAt = execution.attempts < execution.maxAttempts
        ? new Date(Date.now() + delayMs)
        : null;
      await execution.save();
    }
  }
};

export const runSlaBreachSweep = async () => {
  const now = new Date();
  const ticketApproachingCutoff = new Date(now.getTime() + APPROACHING_SLA_MS);
  const incidentApproachingCutoff = new Date(now.getTime() + INCIDENT_APPROACHING_SLA_MS);

  let approachingTickets = 0;
  let approachingIncidents = 0;
  let breachedTickets = 0;
  let breachedIncidents = 0;

  // 1. Approaching-SLA notifications for assigned engineers on active Tickets
  while (true) {
    const ticket = await Ticket.findOneAndUpdate(
      {
        status: { $nin: STOPPED_SLA_STATUSES },
        assignedTo: { $ne: null },
        slaDeadline: { $gte: now, $lte: ticketApproachingCutoff },
        slaApproachingNotifiedAt: null,
      },
      { $set: { slaApproachingNotifiedAt: now } },
      { returnDocument: 'after' }
    );
    if (!ticket) break;
    approachingTickets += 1;

    await notificationService.createNotifications({
      recipientId: ticket.assignedTo,
      title: `SLA Approaching: ${ticket.ticketNumber}`,
      message: `Ticket "${ticket.title}" (${ticket.priority}) is approaching its SLA deadline.`,
      type: 'SLA_APPROACHING',
      targetType: 'Ticket',
      targetId: ticket._id,
    });
  }

  // 2. Approaching-SLA notifications for assigned owner/commander on active Incidents
  while (true) {
    const incident = await Incident.findOneAndUpdate(
      {
        status: { $nin: STOPPED_INCIDENT_SLA_STATUSES },
        $or: [{ owner: { $ne: null } }, { commander: { $ne: null } }],
        slaDeadline: { $gte: now, $lte: incidentApproachingCutoff },
        slaApproachingNotifiedAt: null,
      },
      { $set: { slaApproachingNotifiedAt: now } },
      { returnDocument: 'after' }
    );
    if (!incident) break;
    approachingIncidents += 1;

    const recipients = new Set(
      [incident.owner, incident.commander].filter(Boolean).map((id) => String(id))
    );
    for (const recipientId of recipients) {
      await notificationService.createNotifications({
        recipientId,
        title: `Incident SLA Approaching: ${incident.incidentNumber}`,
        message: `Incident "${incident.title}" (${incident.priority}) is approaching its SLA deadline.`,
        type: 'SLA_APPROACHING',
        targetType: 'Incident',
        targetId: incident._id,
      });
    }
  }

  // 3. Breached-SLA notifications for Administrators + workflow rules on active Tickets
  while (true) {
    const ticket = await Ticket.findOneAndUpdate(
      {
        status: { $nin: STOPPED_SLA_STATUSES },
        slaDeadline: { $lt: now },
        slaBreachedNotifiedAt: null,
      },
      { $set: { slaBreachedNotifiedAt: now, slaBreached: true } },
      { returnDocument: 'after' }
    );
    if (!ticket) break;
    breachedTickets += 1;

    await notificationService.createNotifications({
      recipientRole: USER_ROLES.ADMIN,
      title: `SLA Breached: ${ticket.ticketNumber}`,
      message: `Ticket "${ticket.title}" (${ticket.priority}) has breached its SLA deadline.`,
      type: 'SLA_BREACH',
      targetType: 'Ticket',
      targetId: ticket._id,
    });

    await processEvent({
      trigger: 'ticket.slaBreached',
      targetType: 'Ticket',
      targetId: ticket._id,
      entity: ticket,
      eventKey: 'sla_breach',
      automationDepth: 0,
    });
  }

  // 4. Breached-SLA notifications for Administrators + workflow rules on active Incidents
  while (true) {
    const incident = await Incident.findOneAndUpdate(
      {
        status: { $nin: STOPPED_INCIDENT_SLA_STATUSES },
        slaDeadline: { $lt: now },
        slaBreachedNotifiedAt: null,
      },
      { $set: { slaBreachedNotifiedAt: now, slaBreached: true } },
      { returnDocument: 'after' }
    );
    if (!incident) break;
    breachedIncidents += 1;

    await notificationService.createNotifications({
      recipientRole: USER_ROLES.ADMIN,
      title: `Incident SLA Breached: ${incident.incidentNumber}`,
      message: `Incident "${incident.title}" (${incident.priority}) has breached its SLA deadline.`,
      type: 'SLA_BREACH',
      targetType: 'Incident',
      targetId: incident._id,
    });

    await processEvent({
      trigger: 'incident.slaBreached',
      targetType: 'Incident',
      targetId: incident._id,
      entity: incident,
      eventKey: 'sla_breach',
      automationDepth: 0,
    });
  }

  return {
    approachingTickets,
    approachingIncidents,
    breachedTickets,
    breachedIncidents,
  };
};

export const runRetrySweep = async () => {
  const now = new Date();
  const failedExecutions = await WorkflowExecution.find({
    status: 'failed',
    nextRetryAt: { $lte: now },
    $expr: { $lt: ['$attempts', '$maxAttempts'] },
  }).limit(20);

  let retried = 0;
  let succeeded = 0;

  for (const execution of failedExecutions) {
    const rule = await WorkflowRule.findById(execution.rule);
    if (!rule || !rule.isActive) {
      execution.status = 'skipped';
      execution.nextRetryAt = null;
      await execution.save();
      continue;
    }

    const Model = execution.targetType === 'Incident' ? Incident : Ticket;
    const entity = await Model.findById(execution.targetId);
    if (!entity) {
      execution.status = 'skipped';
      execution.lastError = 'Target entity no longer exists.';
      execution.nextRetryAt = null;
      await execution.save();
      continue;
    }

    retried += 1;
    execution.attempts += 1;

    try {
      const actionsExecuted = await runRuleActions(rule, {
        targetType: execution.targetType,
        targetId: execution.targetId,
        entity,
      });
      execution.status = 'succeeded';
      execution.actionsExecuted = actionsExecuted;
      execution.lastError = '';
      execution.executedAt = new Date();
      execution.nextRetryAt = null;
      await execution.save();
      await WorkflowRule.updateOne({ _id: rule._id }, { $inc: { executionCount: 1 } });
      succeeded += 1;
    } catch (err) {
      execution.status = 'failed';
      execution.lastError = err.message || 'Retry failed';
      const delayIndex = Math.min(execution.attempts - 1, RETRY_DELAYS_MS.length - 1);
      execution.nextRetryAt =
        execution.attempts < execution.maxAttempts
          ? new Date(Date.now() + RETRY_DELAYS_MS[delayIndex])
          : null;
      await execution.save();
    }
  }

  return { retried, succeeded };
};

export const dryRunRule = async (ruleId, { targetType, targetId }) => {
  const rule = await WorkflowRule.findById(ruleId);
  if (!rule) {
    throw new AppError('Workflow rule not found.', 404);
  }

  const Model = targetType === 'Incident' ? Incident : Ticket;
  const entity = await Model.findById(targetId);
  if (!entity) {
    throw new AppError(`${targetType} not found.`, 404);
  }

  const matched = matchesConditions(rule.conditions, entity);
  return {
    ruleId: rule._id,
    ruleName: rule.name,
    trigger: rule.trigger,
    targetType,
    targetId,
    matched,
    conditions: rule.conditions,
    wouldExecuteActions: matched ? rule.actions.map((a) => a.type) : [],
  };
};
