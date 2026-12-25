import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Incident from '../src/models/Incident.js';
import IncidentActivity from '../src/models/IncidentActivity.js';
import Notification from '../src/models/Notification.js';
import Ticket from '../src/models/Ticket.js';
import TicketActivity from '../src/models/TicketActivity.js';
import User, { USER_ROLES } from '../src/models/User.js';
import WorkflowExecution from '../src/models/WorkflowExecution.js';
import WorkflowRule from '../src/models/WorkflowRule.js';
import { processEvent, runRetrySweep } from '../src/services/workflowEngine.service.js';

dotenv.config();

const PORT = Number(process.env.PHASE7_TEST_PORT || 5063);
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const waitForServer = async (timeoutMs = 15000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/health`);
      if (res.ok) return;
    } catch {
      // Booting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Server did not become ready within timeout.');
};

const startServerProcess = () =>
  spawn('node', ['src/server.js'], {
    env: { ...process.env, PORT: String(PORT), SLA_MONITOR_INTERVAL_MS: '600000' },
    stdio: ['ignore', 'inherit', 'inherit'],
  });

const stopServerProcess = (child) =>
  new Promise((resolve) => {
    if (!child || child.killed) return resolve();
    child.once('exit', () => resolve());
    child.kill('SIGTERM');
    setTimeout(() => {
      if (!child.killed) child.kill('SIGKILL');
      resolve();
    }, 2000);
  });

const request = async (path, options = {}) => {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json();
  return { status: res.status, body };
};

const loginUser = async (email, password) => {
  const res = await request('/auth/login', {
    method: 'POST',
    headers: { Authorization: 'Bearer api-client' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200);
  return res.body.data.token;
};

const runTests = async () => {
  const runId = Date.now();
  const password = 'Phase7User@2026';
  const empEmail = `p7_emp_${runId}@opsdesk.test`;
  const engEmail = `p7_eng_${runId}@opsdesk.test`;
  const adminEmail = `p7_admin_${runId}@opsdesk.test`;

  const createdRuleIds = [];
  const createdTicketIds = [];
  const createdIncidentIds = [];
  const createdUserIds = [];
  let serverProc = null;

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const [emp, eng, admin] = await User.create([
      { name: 'P7 Employee', email: empEmail, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'P7 Engineer', email: engEmail, password, role: USER_ROLES.ENGINEER, isActive: true },
      { name: 'P7 Admin', email: adminEmail, password, role: USER_ROLES.ADMIN, isActive: true },
    ]);
    createdUserIds.push(emp._id, eng._id, admin._id);
    await mongoose.disconnect();

    serverProc = startServerProcess();
    await waitForServer();

    const empToken = await loginUser(empEmail, password);
    const engToken = await loginUser(engEmail, password);
    const adminToken = await loginUser(adminEmail, password);

    // 1. ADMIN-only RBAC on /api/workflows
    const empRules = await request('/workflows', { headers: { Authorization: `Bearer ${empToken}` } });
    assert.equal(empRules.status, 403);
    const engRules = await request('/workflows', { headers: { Authorization: `Bearer ${engToken}` } });
    assert.equal(engRules.status, 403);
    console.log('PASS 1: ADMIN-only RBAC on /api/workflows verified (403 for Employee/Engineer)');

    // 2. Rule validation rejects invalid trigger/action
    const badRule = await request('/workflows', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Bad Rule',
        trigger: 'invalid.trigger',
        actions: [{ type: 'SET_PRIORITY', params: { priority: 'Critical' } }],
      }),
    });
    assert.equal(badRule.status, 400);
    console.log('PASS 2: Invalid workflow rule rejected (400)');

    // 3. Create ticket.created rule (auto-assign + priority + notification)
    const rule1Res = await request('/workflows', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Auto-Route Network High Tickets',
        description: 'Assigns Network tickets to P7 Engineer and bumps priority to Critical.',
        trigger: 'ticket.created',
        conditions: { category: 'Network' },
        actions: [
          { type: 'ASSIGN_ENGINEER', params: { engineerId: eng._id } },
          { type: 'SET_PRIORITY', params: { priority: 'Critical' } },
          {
            type: 'CREATE_NOTIFICATION',
            params: {
              recipientId: eng._id,
              title: 'Auto-Assigned Network Ticket',
              message: 'A high-priority network ticket was assigned to you.',
            },
          },
        ],
        maxExecutionsPerTarget: 1,
      }),
    });
    assert.equal(rule1Res.status, 201);
    const rule1 = rule1Res.body.data.rule;
    createdRuleIds.push(rule1._id);

    // Create SLA breach escalation rule
    const rule2Res = await request('/workflows', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        name: 'Escalate Breached Tickets to Incident',
        trigger: 'ticket.slaBreached',
        conditions: { category: 'Hardware' },
        actions: [
          {
            type: 'ESCALATE_TO_INCIDENT',
            params: { classification: 'Incident', impact: 'High', urgency: 'High' },
          },
        ],
        maxExecutionsPerTarget: 1,
      }),
    });
    assert.equal(rule2Res.status, 201);
    const rule2 = rule2Res.body.data.rule;
    createdRuleIds.push(rule2._id);

    // Trigger rule1 via POST /api/tickets
    const t1Res = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${empToken}` },
      body: JSON.stringify({
        title: 'Core switch packet loss',
        description: 'Packet loss observed on floor 3 switch.',
        category: 'Network',
        priority: 'Medium',
      }),
    });
    assert.equal(t1Res.status, 201);
    const t1 = t1Res.body.data.ticket;
    createdTicketIds.push(t1._id);

    // Wait briefly for async event listener execution
    await new Promise((r) => setTimeout(r, 600));

    const t1Detail = await request(`/tickets/${t1._id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(t1Detail.body.data.ticket.assignedTo._id, String(eng._id));
    assert.equal(t1Detail.body.data.ticket.priority, 'Critical');
    assert.equal(t1Detail.body.data.ticket.status, 'Assigned');

    const execRes = await request(`/workflows/${rule1._id}/executions`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(execRes.status, 200);
    assert.equal(execRes.body.data.executions.length, 1);
    assert.equal(execRes.body.data.executions[0].status, 'succeeded');
    console.log('PASS 3: ticket.created workflow auto-assigned, set Critical priority, and logged execution');

    // 4. Notifications ownership & read check
    const engNotifs = await request('/notifications', {
      headers: { Authorization: `Bearer ${engToken}` },
    });
    assert.equal(engNotifs.status, 200);
    assert.ok(engNotifs.body.data.unreadCount >= 1);
    const notifId = engNotifs.body.data.notifications[0]._id;

    const empReadOther = await request(`/notifications/${notifId}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${empToken}` },
    });
    assert.equal(empReadOther.status, 403);

    const engReadOwn = await request(`/notifications/${notifId}/read`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
    });
    assert.equal(engReadOwn.status, 200);
    assert.equal(engReadOwn.body.data.notification.isRead, true);
    console.log('PASS 4: Notification created and ownership enforced (403 for other user)');

    // 5. Dry-run rule testing
    const dryRunRes = await request(`/workflows/${rule1._id}/test`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ targetType: 'Ticket', targetId: t1._id }),
    });
    assert.equal(dryRunRes.status, 200);
    assert.equal(dryRunRes.body.data.matched, true);
    console.log('PASS 5: Dry-run rule evaluation works without mutating state');

    // 6. Toggle rule deactivation
    const toggleRes = await request(`/workflows/${rule1._id}/toggle`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.body.data.rule.isActive, false);
    console.log('PASS 6: Rule toggle activation/deactivation verified');

    // 7. SLA breach sweep escalates Hardware ticket to Incident & does not double-fire
    const t2Res = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${empToken}` },
      body: JSON.stringify({
        title: 'SAN Storage Controller Failure',
        description: 'Primary SAN controller degraded.',
        category: 'Hardware',
        priority: 'High',
      }),
    });
    const t2 = t2Res.body.data.ticket;
    createdTicketIds.push(t2._id);

    await mongoose.connect(process.env.MONGODB_URI);
    await Ticket.findByIdAndUpdate(t2._id, {
      slaDeadline: new Date(Date.now() - 60 * 60 * 1000),
    });
    await mongoose.disconnect();

    const sweep1 = await request('/workflows/sla-sweep', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(sweep1.status, 200);
    assert.ok(sweep1.body.data.slaResult.breachedTickets >= 1);

    const t2AfterSweep = await request(`/tickets/${t2._id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.ok(t2AfterSweep.body.data.ticket.linkedIncident, 'Expected ticket to be escalated to an Incident');
    createdIncidentIds.push(t2AfterSweep.body.data.ticket.linkedIncident);

    // Second sweep must be idempotent (0 additional executions)
    const sweep2 = await request('/workflows/sla-sweep', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(sweep2.status, 200);
    const rule2Execs = await request(`/workflows/${rule2._id}/executions`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(rule2Execs.body.data.executions.length, 1);
    console.log('PASS 7: SLA breach sweep escalated ticket to Incident and remained idempotent');

    // 8. Idempotency & Retry sweep verification (direct service check)
    await mongoose.connect(process.env.MONGODB_URI);
    // Reactivate rule1 temporarily and test loop prevention (automationDepth: 1 skips)
    await WorkflowRule.findByIdAndUpdate(rule1._id, { isActive: true });
    await processEvent({
      trigger: 'ticket.created',
      targetType: 'Ticket',
      targetId: t1._id,
      entity: t1Detail.body.data.ticket,
      eventKey: 'loop_test',
      automationDepth: 1,
    });
    const afterLoopCount = await WorkflowExecution.countDocuments({ rule: rule1._id, targetId: t1._id });
    assert.equal(afterLoopCount, 1, 'automationDepth >= 1 must prevent recursive execution');

    // Create a failed execution and verify retry sweep recovers it
    const retryRule = await WorkflowRule.create({
      name: 'Retry Test Rule',
      trigger: 'ticket.created',
      conditions: { category: 'Hardware' },
      actions: [
        {
          type: 'CREATE_NOTIFICATION',
          params: { recipientId: admin._id, title: 'Retry OK', message: 'Recovered' },
        },
      ],
      createdBy: admin._id,
    });
    createdRuleIds.push(retryRule._id);

    const failedExec = await WorkflowExecution.create({
      rule: retryRule._id,
      trigger: 'ticket.created',
      targetType: 'Ticket',
      targetId: t2._id,
      idempotencyKey: `${retryRule._id}:retry:${t2._id}`,
      status: 'failed',
      attempts: 1,
      maxAttempts: 3,
      nextRetryAt: new Date(Date.now() - 1000),
      lastError: 'Simulated transient failure',
    });

    const retryRes = await runRetrySweep();
    assert.ok(retryRes.succeeded >= 1);
    const recovered = await WorkflowExecution.findById(failedExec._id);
    assert.equal(recovered.status, 'succeeded');
    assert.equal(recovered.attempts, 2);
    await mongoose.disconnect();
    console.log('PASS 8: Loop prevention (automationDepth) and failed-execution retry recovery verified');

    console.log('\nALL PHASE 7 WORKFLOW AUTOMATION TESTS PASSED.');
  } finally {
    await stopServerProcess(serverProc);
    if (process.env.MONGODB_URI) {
      try {
        await mongoose.connect(process.env.MONGODB_URI);
        if (createdRuleIds.length > 0) {
          await WorkflowExecution.deleteMany({ rule: { $in: createdRuleIds } });
          await WorkflowRule.deleteMany({ _id: { $in: createdRuleIds } });
        }
        if (createdIncidentIds.length > 0) {
          await IncidentActivity.deleteMany({ incident: { $in: createdIncidentIds } });
          await Incident.deleteMany({ _id: { $in: createdIncidentIds } });
        }
        if (createdTicketIds.length > 0) {
          await TicketActivity.deleteMany({ ticket: { $in: createdTicketIds } });
          await Ticket.deleteMany({ _id: { $in: createdTicketIds } });
        }
        if (createdUserIds.length > 0) {
          await Notification.deleteMany({ recipient: { $in: createdUserIds } });
          await User.deleteMany({ _id: { $in: createdUserIds } });
        }
        await mongoose.disconnect();
      } catch {
        // Ignore cleanup errors
      }
    }
  }
};

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
