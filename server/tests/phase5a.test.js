import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User, { USER_ROLES } from '../src/models/User.js';
import Ticket from '../src/models/Ticket.js';
import Comment from '../src/models/Comment.js';
import TicketActivity from '../src/models/TicketActivity.js';
import { errorHandler } from '../src/middleware/error.middleware.js';

dotenv.config();

const PORT = Number(process.env.PHASE5A_TEST_PORT || 5059);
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
  const password = 'Phase5aUser@2026';
  const empEmail = `p5a_emp_${runId}@opsdesk.test`;
  const engEmail = `p5a_eng_${runId}@opsdesk.test`;
  const adminEmail = `p5a_admin_${runId}@opsdesk.test`;

  const createdTicketIds = [];
  let serverProc = null;

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const [, eng] = await User.create([
      { name: 'P5A Employee', email: empEmail, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'P5A Engineer', email: engEmail, password, role: USER_ROLES.ENGINEER, isActive: true },
      { name: 'P5A Admin', email: adminEmail, password, role: USER_ROLES.ADMIN, isActive: true },
    ]);
    await mongoose.disconnect();

    serverProc = startServerProcess();
    await waitForServer();

    const empToken = await loginUser(empEmail, password);
    const engToken = await loginUser(engEmail, password);
    const adminToken = await loginUser(adminEmail, password);

    // 1. Health & Readiness
    const liveness = await request('/health');
    assert.equal(liveness.status, 200);
    assert.equal(liveness.body.status, 'ok');

    const readiness = await request('/health/ready');
    assert.equal(readiness.status, 200);
    assert.equal(readiness.body.status, 'ready');
    assert.equal(readiness.body.database, 'connected');
    console.log('PASS 1: Liveness (/api/health) and Readiness (/api/health/ready) verified');

    // 2. Ticket lifecycle state machine
    const createRes = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${empToken}` },
      body: JSON.stringify({
        title: 'State machine test ticket',
        description: 'Testing strict lifecycle state transitions.',
        category: 'Software',
        priority: 'Low',
      }),
    });
    assert.equal(createRes.status, 201);
    const ticket = createRes.body.data.ticket;
    createdTicketIds.push(ticket._id);

    // Cannot set Assigned or In Progress without assignedTo
    const unassignedAssigned = await request(`/tickets/${ticket._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Assigned' }),
    });
    assert.equal(unassignedAssigned.status, 400);

    const unassignedInProgress = await request(`/tickets/${ticket._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'In Progress' }),
    });
    assert.equal(unassignedInProgress.status, 400);

    // Assign to engineer (Open -> Assigned)
    const assignRes = await request(`/tickets/${ticket._id}/assign`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ assignedTo: eng._id }),
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.body.data.ticket.status, 'Assigned');

    // Engineer CANNOT close directly from Assigned without resolution
    const engDirectClose = await request(`/tickets/${ticket._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ status: 'Closed' }),
    });
    assert.equal(engDirectClose.status, 400);

    // Engineer moves Assigned -> In Progress -> Resolved -> Closed
    const inProgRes = await request(`/tickets/${ticket._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ status: 'In Progress' }),
    });
    assert.equal(inProgRes.status, 200);

    const resolvedRes = await request(`/tickets/${ticket._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ status: 'Resolved', resolutionNotes: 'Fixed.' }),
    });
    assert.equal(resolvedRes.status, 200);
    assert.ok(resolvedRes.body.data.ticket.resolvedAt);

    const closedRes = await request(`/tickets/${ticket._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ status: 'Closed' }),
    });
    assert.equal(closedRes.status, 200);
    assert.ok(closedRes.body.data.ticket.closedAt);

    // Engineer CANNOT reopen Closed ticket
    const engReopenClosed = await request(`/tickets/${ticket._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ status: 'In Progress' }),
    });
    assert.equal(engReopenClosed.status, 400);

    // Admin CAN reopen Closed -> In Progress, clearing resolvedAt & closedAt
    const adminReopen = await request(`/tickets/${ticket._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'In Progress' }),
    });
    assert.equal(adminReopen.status, 200);
    assert.equal(adminReopen.body.data.ticket.resolvedAt, null);
    assert.equal(adminReopen.body.data.ticket.closedAt, null);
    assert.equal(adminReopen.body.data.ticket.slaBreached, false);
    console.log('PASS 2: Ticket lifecycle state machine & reopen timestamp cleanup verified');

    // 3. Concurrent ticket creation (25 simultaneous requests) + SLA sorting
    const concurrentRequests = Array.from({ length: 25 }, (_, i) =>
      request('/tickets', {
        method: 'POST',
        headers: { Authorization: `Bearer ${empToken}` },
        body: JSON.stringify({
          title: `Concurrent ticket ${i + 1}`,
          description: 'Testing atomic ticketNumber generation under concurrent load.',
          category: 'Hardware',
          priority: i % 2 === 0 ? 'Critical' : 'Low',
        }),
      })
    );

    const concurrentResults = await Promise.all(concurrentRequests);
    const numbers = new Set();
    for (const r of concurrentResults) {
      assert.equal(r.status, 201);
      const t = r.body.data.ticket;
      createdTicketIds.push(t._id);
      assert.ok(!numbers.has(t.ticketNumber), `Duplicate ticketNumber: ${t.ticketNumber}`);
      numbers.add(t.ticketNumber);
    }
    assert.equal(numbers.size, 25);
    console.log('PASS 3: 25 concurrent ticket creations produced 25 unique ticketNumbers');

    const slaSortRes = await request('/tickets?sort=sla&limit=5', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(slaSortRes.status, 200);
    const deadlines = slaSortRes.body.data.tickets.map((t) => new Date(t.slaDeadline).getTime());
    for (let i = 1; i < deadlines.length; i += 1) {
      assert.ok(deadlines[i] >= deadlines[i - 1], 'Tickets must be sorted by slaDeadline asc');
    }
    console.log('PASS 4: SLA deadline sorting (?sort=sla) verified');

    // 5. Error middleware: 503 on MongoNetworkError & no stack trace exposed
    const mockRes = {
      statusCode: 0,
      payload: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(body) {
        this.payload = body;
        return this;
      },
    };
    const dbErr = new Error('Socket timeout');
    dbErr.name = 'MongoNetworkError';
    errorHandler(dbErr, { method: 'GET', originalUrl: '/api/tickets' }, mockRes, () => {});
    assert.equal(mockRes.statusCode, 503);
    assert.equal(mockRes.payload.success, false);
    assert.equal(mockRes.payload.stack, undefined);
    console.log('PASS 5: Transient Mongo errors map to 503 without exposing stack traces');

    console.log('\nALL PHASE 5A BACKEND HARDENING TESTS PASSED.');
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
