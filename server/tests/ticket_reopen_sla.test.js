import assert from 'node:assert/strict';
import Incident from '../src/models/Incident.js';
import Notification from '../src/models/Notification.js';
import Ticket from '../src/models/Ticket.js';
import TicketActivity from '../src/models/TicketActivity.js';
import User, { USER_ROLES } from '../src/models/User.js';
import WorkflowRule from '../src/models/WorkflowRule.js';
import { runSlaBreachSweep } from '../src/services/workflowEngine.service.js';
import { updateTicketStatus } from '../src/services/ticket.service.js';

const admin = { _id: 'admin-id', role: USER_ROLES.ADMIN };
let currentTicket;
const notifications = [];

const createTicketQuery = (ticket) => ({
  populate() {
    return this;
  },
  then(resolve, reject) {
    return Promise.resolve(ticket).then(resolve, reject);
  },
});

const originalMethods = {
  ticketFindById: Ticket.findById,
  ticketFindOneAndUpdate: Ticket.findOneAndUpdate,
  ticketActivityCreate: TicketActivity.create,
  incidentFindOneAndUpdate: Incident.findOneAndUpdate,
  notificationInsertMany: Notification.insertMany,
  userFind: User.find,
  workflowRuleFind: WorkflowRule.find,
};

const restoreMethods = () => {
  Ticket.findById = originalMethods.ticketFindById;
  Ticket.findOneAndUpdate = originalMethods.ticketFindOneAndUpdate;
  TicketActivity.create = originalMethods.ticketActivityCreate;
  Incident.findOneAndUpdate = originalMethods.incidentFindOneAndUpdate;
  Notification.insertMany = originalMethods.notificationInsertMany;
  User.find = originalMethods.userFind;
  WorkflowRule.find = originalMethods.workflowRuleFind;
};

Ticket.findById = () => createTicketQuery(currentTicket);
Ticket.findOneAndUpdate = async (filter, update) => {
  if (['Resolved', 'Closed'].includes(currentTicket.status)) return null;

  if (Object.prototype.hasOwnProperty.call(filter, 'slaApproachingNotifiedAt')) {
    const cutoff = filter.slaDeadline.$lte;
    if (
      !currentTicket.assignedTo ||
      currentTicket.slaApproachingNotifiedAt !== null ||
      currentTicket.slaDeadline < filter.slaDeadline.$gte ||
      currentTicket.slaDeadline > cutoff
    ) {
      return null;
    }
  } else if (
    currentTicket.slaBreachedNotifiedAt !== null ||
    currentTicket.slaDeadline >= filter.slaDeadline.$lt
  ) {
    return null;
  }

  Object.assign(currentTicket, update.$set);
  return currentTicket;
};
TicketActivity.create = async (activity) => activity;
Incident.findOneAndUpdate = async () => null;
Notification.insertMany = async (documents) => {
  notifications.push(...documents);
  return documents;
};
User.find = () => ({
  select: async () => [{ _id: admin._id }],
});
WorkflowRule.find = () => ({
  sort: async () => [],
});

const makeTicket = (slaDeadline, markers) => ({
  _id: 'ticket-id',
  ticketNumber: 'OPS-0001',
  title: 'Reopened ticket',
  description: 'Ticket used to verify reopened SLA notifications.',
  category: 'Network',
  priority: 'High',
  status: 'Resolved',
  createdBy: 'employee-id',
  assignedTo: 'engineer-id',
  slaDeadline,
  slaBreached: true,
  slaApproachingNotifiedAt: markers.slaApproachingNotifiedAt,
  slaBreachedNotifiedAt: markers.slaBreachedNotifiedAt,
  resolvedAt: new Date(Date.now() - 60_000),
  closedAt: null,
  async save() {},
});

const reopenAndCheckNotifications = async ({ deadlineOffsetMs, expectedType }) => {
  notifications.length = 0;
  const previousNotificationAt = new Date(Date.now() - 30_000);
  const markers =
    expectedType === 'SLA_APPROACHING'
      ? { slaApproachingNotifiedAt: previousNotificationAt, slaBreachedNotifiedAt: null }
      : {
          slaApproachingNotifiedAt: previousNotificationAt,
          slaBreachedNotifiedAt: previousNotificationAt,
        };
  currentTicket = makeTicket(new Date(Date.now() + deadlineOffsetMs), markers);

  await updateTicketStatus(
    currentTicket._id,
    { status: 'In Progress' },
    admin
  );

  assert.equal(currentTicket.slaApproachingNotifiedAt, null);
  assert.equal(currentTicket.slaBreachedNotifiedAt, null);

  await runSlaBreachSweep();
  assert.equal(
    notifications.filter((notification) => notification.type === expectedType).length,
    1,
    `Expected one fresh ${expectedType} notification`
  );

  await runSlaBreachSweep();
  assert.equal(
    notifications.filter((notification) => notification.type === expectedType).length,
    1,
    `Expected duplicate ${expectedType} notification to be prevented`
  );
};

try {
  await reopenAndCheckNotifications({
    deadlineOffsetMs: 45 * 60 * 1000,
    expectedType: 'SLA_APPROACHING',
  });
  await reopenAndCheckNotifications({
    deadlineOffsetMs: -30 * 60 * 1000,
    expectedType: 'SLA_BREACH',
  });
  console.log('Ticket reopen SLA notification tests passed.');
} finally {
  restoreMethods();
}
