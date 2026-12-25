import assert from 'node:assert/strict';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB } from '../src/config/db.js';
import { runScheduledSweep } from '../src/jobs/automationScheduler.js';
import Incident from '../src/models/Incident.js';
import Notification from '../src/models/Notification.js';
import Ticket from '../src/models/Ticket.js';
import User, { USER_ROLES } from '../src/models/User.js';

dotenv.config();

const runTests = async () => {
  const runId = Date.now();
  const password = 'SlaNotifUser@2026';

  const createdUserIds = [];
  const createdTicketIds = [];
  const createdIncidentIds = [];

  try {
    await connectDB();

    const [emp, eng, admin] = await User.create([
      { name: 'SLA Emp', email: `sla_emp_${runId}@opsdesk.test`, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'SLA Eng', email: `sla_eng_${runId}@opsdesk.test`, password, role: USER_ROLES.ENGINEER, isActive: true },
      { name: 'SLA Admin', email: `sla_admin_${runId}@opsdesk.test`, password, role: USER_ROLES.ADMIN, isActive: true },
    ]);
    createdUserIds.push(emp._id, eng._id, admin._id);

    const now = Date.now();
    const approachingTicketDeadline = new Date(now + 45 * 60 * 1000); // 45m left (< 2h)
    const breachedTicketDeadline = new Date(now - 30 * 60 * 1000); // 30m overdue
    const approachingIncidentDeadline = new Date(now + 30 * 60 * 1000); // 30m left (< 1h)
    const breachedIncidentDeadline = new Date(now - 15 * 60 * 1000); // 15m overdue

    const [tApproaching, tBreached, tResolved] = await Ticket.create([
      {
        ticketNumber: `OPS-SN-1-${runId}`,
        title: 'Approaching ticket',
        description: 'Testing approaching SLA notification for engineer.',
        category: 'Network',
        priority: 'High',
        status: 'Assigned',
        createdBy: emp._id,
        assignedTo: eng._id,
        slaDeadline: approachingTicketDeadline,
      },
      {
        ticketNumber: `OPS-SN-2-${runId}`,
        title: 'Breached ticket',
        description: 'Testing breached SLA notification for admin.',
        category: 'Hardware',
        priority: 'Critical',
        status: 'In Progress',
        createdBy: emp._id,
        assignedTo: eng._id,
        slaDeadline: breachedTicketDeadline,
      },
      {
        ticketNumber: `OPS-SN-3-${runId}`,
        title: 'Resolved ticket ignored',
        description: 'Resolved ticket must not trigger SLA alerts.',
        category: 'Software',
        priority: 'Low',
        status: 'Resolved',
        createdBy: emp._id,
        assignedTo: eng._id,
        slaDeadline: breachedTicketDeadline,
        resolvedAt: new Date(now - 60 * 60 * 1000),
      },
    ]);
    createdTicketIds.push(tApproaching._id, tBreached._id, tResolved._id);

    const [incApproaching, incBreached, incClosed] = await Incident.create([
      {
        incidentNumber: `INC-SN-1-${runId}`,
        title: 'Approaching incident',
        description: 'Testing approaching incident SLA notification.',
        classification: 'Incident',
        impact: 'High',
        urgency: 'Medium',
        priority: 'High',
        status: 'Investigating',
        createdBy: admin._id,
        owner: eng._id,
        slaDeadline: approachingIncidentDeadline,
      },
      {
        incidentNumber: `INC-SN-2-${runId}`,
        title: 'Breached incident',
        description: 'Testing breached incident SLA notification.',
        classification: 'Incident',
        impact: 'High',
        urgency: 'High',
        priority: 'Critical',
        status: 'Investigating',
        createdBy: admin._id,
        owner: eng._id,
        slaDeadline: breachedIncidentDeadline,
      },
      {
        incidentNumber: `INC-SN-3-${runId}`,
        title: 'Closed incident ignored',
        description: 'Closed incident must not trigger SLA alerts.',
        classification: 'Problem',
        impact: 'Low',
        urgency: 'Low',
        priority: 'Low',
        status: 'Closed',
        createdBy: admin._id,
        owner: eng._id,
        slaDeadline: breachedIncidentDeadline,
        closedAt: new Date(now - 60 * 60 * 1000),
      },
    ]);
    createdIncidentIds.push(incApproaching._id, incBreached._id, incClosed._id);

    // 1. Concurrent scheduler calls: one runs, one skips without overlapping
    const [sweepA, sweepB] = await Promise.all([runScheduledSweep(), runScheduledSweep()]);
    const skippedCount = [sweepA, sweepB].filter((r) => r.skipped).length;
    assert.equal(skippedCount, 1, 'Expected overlapping concurrent sweep to be skipped');
    console.log('PASS 1: Overlapping scheduler execution prevented');

    // 2. Verify engineer received SLA_APPROACHING for tApproaching & incApproaching (and NOT for resolved/closed)
    const engApproaching = await Notification.find({
      recipient: eng._id,
      type: 'SLA_APPROACHING',
      targetId: { $in: [tApproaching._id, incApproaching._id, tResolved._id, incClosed._id] },
    });
    assert.equal(engApproaching.length, 2, 'Expected 2 SLA_APPROACHING notifications for engineer');
    console.log('PASS 2: Assigned engineer notified for approaching Ticket and Incident SLAs');

    // 3. Verify admin received SLA_BREACH for tBreached & incBreached (and NOT for resolved/closed)
    const adminBreaches = await Notification.find({
      recipient: admin._id,
      type: 'SLA_BREACH',
      targetId: { $in: [tBreached._id, incBreached._id, tResolved._id, incClosed._id] },
    });
    assert.equal(adminBreaches.length, 2, 'Expected 2 SLA_BREACH notifications for admin');
    console.log('PASS 3: Admin notified for breached Ticket and Incident SLAs; Resolved/Closed ignored');

    // 4. Repeat sweep must NOT create duplicate notifications
    await runScheduledSweep();
    const engAfterRepeat = await Notification.find({
      recipient: eng._id,
      type: 'SLA_APPROACHING',
      targetId: { $in: [tApproaching._id, incApproaching._id] },
    });
    const adminAfterRepeat = await Notification.find({
      recipient: admin._id,
      type: 'SLA_BREACH',
      targetId: { $in: [tBreached._id, incBreached._id] },
    });
    assert.equal(engAfterRepeat.length, 2);
    assert.equal(adminAfterRepeat.length, 2);
    console.log('PASS 4: Repeated scheduler executions did not create duplicate notifications');

    console.log('\nALL SLA ESCALATION NOTIFICATION TESTS PASSED.');
  } finally {
    if (mongoose.connection.readyState !== 0) {
      if (createdTicketIds.length > 0 || createdIncidentIds.length > 0) {
        await Notification.deleteMany({
          targetId: { $in: [...createdTicketIds, ...createdIncidentIds] },
        });
      }
      if (createdTicketIds.length > 0) await Ticket.deleteMany({ _id: { $in: createdTicketIds } });
      if (createdIncidentIds.length > 0) await Incident.deleteMany({ _id: { $in: createdIncidentIds } });
      if (createdUserIds.length > 0) await User.deleteMany({ _id: { $in: createdUserIds } });
      await mongoose.disconnect();
    }
  }
};

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
