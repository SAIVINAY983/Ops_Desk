import { domainEvents } from '../utils/domainEvents.js';
import {
  processEvent,
  runRetrySweep,
  runSlaBreachSweep,
} from '../services/workflowEngine.service.js';

let listenersRegistered = false;
let schedulerTimer = null;
let isSweepRunning = false;

const safeRun = (label, fn) => async (payload) => {
  try {
    await fn(payload);
  } catch (err) {
    console.error(`[WorkflowScheduler:${label}]`, err.message);
  }
};

export const registerWorkflowListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  domainEvents.on(
    'ticket.created',
    safeRun('ticket.created', (p) =>
      processEvent({
        trigger: 'ticket.created',
        targetType: 'Ticket',
        targetId: p.ticket._id,
        entity: p.ticket,
        eventKey: 'created',
        automationDepth: p.automationDepth || 0,
      })
    )
  );

  domainEvents.on(
    'ticket.assigned',
    safeRun('ticket.assigned', (p) =>
      processEvent({
        trigger: 'ticket.assigned',
        targetType: 'Ticket',
        targetId: p.ticket._id,
        entity: p.ticket,
        eventKey: `assigned_${p.ticket.assignedTo?._id || p.ticket.assignedTo}_${p.eventStamp}`,
        automationDepth: p.automationDepth || 0,
      })
    )
  );

  domainEvents.on(
    'ticket.priorityChanged',
    safeRun('ticket.priorityChanged', (p) =>
      processEvent({
        trigger: 'ticket.priorityChanged',
        targetType: 'Ticket',
        targetId: p.ticket._id,
        entity: p.ticket,
        eventKey: `prio_${p.ticket.priority}_${p.eventStamp}`,
        automationDepth: p.automationDepth || 0,
      })
    )
  );

  domainEvents.on(
    'ticket.statusChanged',
    safeRun('ticket.statusChanged', (p) =>
      processEvent({
        trigger: 'ticket.statusChanged',
        targetType: 'Ticket',
        targetId: p.ticket._id,
        entity: p.ticket,
        eventKey: `status_${p.ticket.status}_${p.eventStamp}`,
        automationDepth: p.automationDepth || 0,
      })
    )
  );

  domainEvents.on(
    'incident.created',
    safeRun('incident.created', (p) =>
      processEvent({
        trigger: 'incident.created',
        targetType: 'Incident',
        targetId: p.incidentId,
        entity: p.incident || p,
        eventKey: 'created',
        automationDepth: p.automationDepth || 0,
      })
    )
  );

  domainEvents.on(
    'incident.majorDeclared',
    safeRun('incident.majorDeclared', (p) =>
      processEvent({
        trigger: 'incident.majorDeclared',
        targetType: 'Incident',
        targetId: p.incidentId,
        entity: p.incident || p,
        eventKey: `major_${p.eventStamp || 'declared'}`,
        automationDepth: p.automationDepth || 0,
      })
    )
  );
};

export const runScheduledSweep = async () => {
  if (isSweepRunning) {
    return { skipped: true, reason: 'sweep_already_running' };
  }

  isSweepRunning = true;
  try {
    const slaResult = await runSlaBreachSweep();
    const retryResult = await runRetrySweep();
    return { skipped: false, slaResult, retryResult };
  } finally {
    isSweepRunning = false;
  }
};

export const startAutomationScheduler = () => {
  registerWorkflowListeners();
  if (schedulerTimer) return;

  const intervalMs = Number(process.env.SLA_MONITOR_INTERVAL_MS) || 60000;
  schedulerTimer = setInterval(async () => {
    try {
      await runScheduledSweep();
    } catch (err) {
      console.error('[AutomationScheduler]', err.message);
    }
  }, intervalMs);

  // Do not keep Node event loop alive solely for this timer during CLI scripts.
  schedulerTimer.unref?.();
};

export const stopAutomationScheduler = () => {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
};
