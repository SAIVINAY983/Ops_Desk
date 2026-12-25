import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User, { USER_ROLES } from '../src/models/User.js';
import Ticket from '../src/models/Ticket.js';
import Comment from '../src/models/Comment.js';
import TicketActivity from '../src/models/TicketActivity.js';

dotenv.config();

const PORT = Number(process.env.PHASE4_TEST_PORT || 5058);
const BASE_URL = `http://localhost:${PORT}/api`;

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
    env: { ...process.env, PORT: String(PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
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
  const password = 'Phase4User@2026';
  const empEmail = `p4_emp_${runId}@opsdesk.test`;
  const engEmail = `p4_eng_${runId}@opsdesk.test`;
  const adminEmail = `p4_admin_${runId}@opsdesk.test`;

  const createdTicketIds = [];
  let serverProc = null;

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const [emp, eng] = await User.create([
      { name: 'P4 Employee', email: empEmail, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'P4 Engineer', email: engEmail, password, role: USER_ROLES.ENGINEER, isActive: true },
      { name: 'P4 Admin', email: adminEmail, password, role: USER_ROLES.ADMIN, isActive: true },
    ]);
    await mongoose.disconnect();

    serverProc = startServerProcess();
    await waitForServer();

    const empToken = await loginUser(empEmail, password);
    const engToken = await loginUser(engEmail, password);
    const adminToken = await loginUser(adminEmail, password);

    // 1. SLA deadline calculation on creation (Medium = 24h)
    const createRes = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${empToken}` },
      body: JSON.stringify({
        title: 'Email client sync error',
        description: 'Outlook fails to sync inbox folders since morning.',
        category: 'Software',
        priority: 'Medium',
      }),
    });
    assert.equal(createRes.status, 201);
    const ticket1 = createRes.body.data.ticket;
    createdTicketIds.push(ticket1._id);

    const diffHours =
      (new Date(ticket1.slaDeadline).getTime() - new Date(ticket1.createdAt).getTime()) /
      (1000 * 60 * 60);
    assert.ok(Math.abs(diffHours - 24) < 0.1, `Expected ~24h SLA, got ${diffHours}`);
    assert.equal(ticket1.sla.isOverdue, false);
    console.log('PASS 1: SLA deadline calculated on ticket creation (Medium = 24h)');

    // 2. Priority change recalculates SLA deadline (Critical = 4h)
    const prioRes = await request(`/tickets/${ticket1._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ priority: 'Critical' }),
    });
    assert.equal(prioRes.status, 200);
    const updatedT1 = prioRes.body.data.ticket;
    const newDiffHours =
      (new Date(updatedT1.slaDeadline).getTime() - new Date(updatedT1.createdAt).getTime()) /
      (1000 * 60 * 60);
    assert.ok(Math.abs(newDiffHours - 4) < 0.1, `Expected ~4h SLA after Critical, got ${newDiffHours}`);
    console.log('PASS 2: Priority change recalculates SLA deadline (Critical = 4h)');

    // 3. Create overdue & approaching tickets and verify server-side SLA filters
    const overdueCreate = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${empToken}` },
      body: JSON.stringify({
        title: 'Switch port down',
        description: 'Conference room ethernet port is offline.',
        category: 'Network',
        priority: 'High',
      }),
    });
    const overdueTicket = overdueCreate.body.data.ticket;
    createdTicketIds.push(overdueTicket._id);

    const approachingCreate = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${empToken}` },
      body: JSON.stringify({
        title: 'VPN token expiring soon',
        description: 'Need hardware token refresh before expiry.',
        category: 'Access',
        priority: 'Low',
      }),
    });
    const approachingTicket = approachingCreate.body.data.ticket;
    createdTicketIds.push(approachingTicket._id);

    // Backdate deadlines in DB to simulate overdue (-2h) and approaching (+45m)
    await mongoose.connect(process.env.MONGODB_URI);
    await Ticket.findByIdAndUpdate(overdueTicket._id, {
      slaDeadline: new Date(Date.now() - 2 * 60 * 60 * 1000),
    });
    await Ticket.findByIdAndUpdate(approachingTicket._id, {
      slaDeadline: new Date(Date.now() + 45 * 60 * 1000),
    });
    await mongoose.disconnect();

    // Assign overdue ticket to engineer
    await request(`/tickets/${overdueTicket._id}/assign`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ assignedTo: eng._id }),
    });

    const overdueFilterRes = await request('/tickets?sla=overdue', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(overdueFilterRes.status, 200);
    assert.ok(
      overdueFilterRes.body.data.tickets.some((t) => t._id === overdueTicket._id && t.sla.isOverdue),
      'Expected overdue ticket in ?sla=overdue'
    );

    const approachingFilterRes = await request('/tickets?sla=approaching', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(approachingFilterRes.status, 200);
    assert.ok(
      approachingFilterRes.body.data.tickets.some(
        (t) => t._id === approachingTicket._id && t.sla.isApproaching
      ),
      'Expected approaching ticket in ?sla=approaching'
    );
    console.log('PASS 3: Overdue and approaching-deadline SLA filtering verified');

    // 4a. Stopping SLA when resolved BEFORE deadline -> slaBreached false
    const resolveOnTimeRes = await request(`/tickets/${ticket1._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        status: 'Resolved',
        resolutionNotes: 'Resolved before SLA deadline.',
      }),
    });
    assert.equal(resolveOnTimeRes.status, 200);
    assert.equal(resolveOnTimeRes.body.data.ticket.sla.isStopped, true);
    assert.equal(resolveOnTimeRes.body.data.ticket.sla.isOverdue, false);
    assert.equal(resolveOnTimeRes.body.data.ticket.slaBreached, false);

    // 4b. Changing priority after Resolved/Closed is prevented (400)
    const prioAfterResolve = await request(`/tickets/${ticket1._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ priority: 'Low' }),
    });
    assert.equal(prioAfterResolve.status, 400);
    console.log('PASS 4a & 4b: On-time resolve has slaBreached=false; priority change after Resolved rejected (400)');

    // 4c. Stopping SLA when resolved AFTER deadline -> slaBreached true
    const resolveRes = await request(`/tickets/${overdueTicket._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({
        status: 'Resolved',
        resolutionNotes: 'Replaced patch cable and verified link.',
      }),
    });
    assert.equal(resolveRes.status, 200);
    assert.equal(resolveRes.body.data.ticket.sla.isStopped, true);
    assert.equal(resolveRes.body.data.ticket.sla.isOverdue, true);
    assert.equal(resolveRes.body.data.ticket.slaBreached, true);
    console.log('PASS 4c: SLA clock stops on overdue Resolved and records slaBreached=true');

    // 5. Role-specific dashboard analytics (MongoDB aggregation)
    const [adminDash, engDash, empDash] = await Promise.all([
      request('/analytics/dashboard', { headers: { Authorization: `Bearer ${adminToken}` } }),
      request('/analytics/dashboard', { headers: { Authorization: `Bearer ${engToken}` } }),
      request('/analytics/dashboard', { headers: { Authorization: `Bearer ${empToken}` } }),
    ]);

    assert.equal(adminDash.status, 200);
    assert.ok(adminDash.body.data.summary.totalTickets >= 3);
    assert.ok(Array.isArray(adminDash.body.data.byPriority));
    assert.ok(Array.isArray(adminDash.body.data.byCategory));
    assert.ok(Array.isArray(adminDash.body.data.byStatus));
    assert.ok(
      adminDash.body.data.engineerWorkload.some((w) => String(w.engineerId) === String(eng._id))
    );

    assert.equal(engDash.status, 200);
    assert.equal(engDash.body.data.summary.assignedTickets, 1);
    assert.equal(engDash.body.data.summary.resolvedTickets, 1);

    assert.equal(empDash.status, 200);
    assert.equal(empDash.body.data.summary.myTotalTickets, 3);
    assert.equal(empDash.body.data.summary.resolvedTickets, 2);
    assert.equal(empDash.body.data.summary.openTickets, 1);
    console.log('PASS 5: Role-specific MongoDB aggregation analytics verified');

    console.log('\nALL PHASE 4 SLA & ANALYTICS TESTS PASSED.');
  } finally {
    await stopServerProcess(serverProc);
    if (process.env.MONGODB_URI) {
      try {
        await mongoose.connect(process.env.MONGODB_URI);
        if (createdTicketIds.length > 0) {
          await Comment.deleteMany({ ticket: { $in: createdTicketIds } });
          await TicketActivity.deleteMany({ ticket: { $in: createdTicketIds } });
          await Ticket.deleteMany({ _id: { $in: createdTicketIds } });
        }
        await User.deleteMany({
          email: { $in: [empEmail, engEmail, adminEmail] },
        });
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
