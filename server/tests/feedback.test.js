import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Feedback from '../src/models/Feedback.js';
import Ticket from '../src/models/Ticket.js';
import TicketActivity from '../src/models/TicketActivity.js';
import User, { USER_ROLES } from '../src/models/User.js';

dotenv.config();

const PORT = Number(process.env.FEEDBACK_TEST_PORT || 5065);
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
    env: { ...process.env, PORT: String(PORT) },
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
  const password = 'FeedbackUser@2026';
  const emp1Email = `fb_emp1_${runId}@opsdesk.test`;
  const emp2Email = `fb_emp2_${runId}@opsdesk.test`;
  const engEmail = `fb_eng_${runId}@opsdesk.test`;
  const adminEmail = `fb_admin_${runId}@opsdesk.test`;

  const createdUserIds = [];
  const createdTicketIds = [];
  let serverProc = null;

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const [emp1, emp2, eng, admin] = await User.create([
      { name: 'FB Emp 1', email: emp1Email, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'FB Emp 2', email: emp2Email, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'FB Engineer', email: engEmail, password, role: USER_ROLES.ENGINEER, isActive: true },
      { name: 'FB Admin', email: adminEmail, password, role: USER_ROLES.ADMIN, isActive: true },
    ]);
    createdUserIds.push(emp1._id, emp2._id, eng._id, admin._id);
    await mongoose.disconnect();

    serverProc = startServerProcess();
    await waitForServer();

    const emp1Token = await loginUser(emp1Email, password);
    const emp2Token = await loginUser(emp2Email, password);
    const engToken = await loginUser(engEmail, password);
    const adminToken = await loginUser(adminEmail, password);

    // Create 3 tickets for emp1 and 1 for emp2
    const createTicket = async (token, title) => {
      const res = await request('/tickets', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title,
          description: 'Testing feedback lifecycle and permissions.',
          category: 'Software',
          priority: 'Medium',
        }),
      });
      assert.equal(res.status, 201);
      createdTicketIds.push(res.body.data.ticket._id);
      return res.body.data.ticket;
    };

    const tOpen = await createTicket(emp1Token, 'FB Open Ticket');
    const tResolved1 = await createTicket(emp1Token, 'FB Resolved Ticket 1');
    const tResolved2 = await createTicket(emp1Token, 'FB Resolved Ticket 2');
    const tEmp2 = await createTicket(emp2Token, 'FB Emp2 Ticket');

    // Resolve tResolved1, tResolved2, tEmp2
    for (const t of [tResolved1, tResolved2, tEmp2]) {
      const res = await request(`/tickets/${t._id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ status: 'Resolved', resolutionNotes: 'Fixed.' }),
      });
      assert.equal(res.status, 200);
    }

    // 3. Cannot submit before ticket resolution (400)
    const beforeResolve = await request('/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({ ticketId: tOpen._id, rating: 5, comment: 'Too early' }),
    });
    assert.equal(beforeResolve.status, 400);
    console.log('PASS 3: Cannot submit feedback before ticket resolution (400)');

    // 4 & 5. Rating 1-5 validation and comment length (<= 1000)
    const badRating0 = await request('/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({ ticketId: tResolved1._id, rating: 0 }),
    });
    assert.equal(badRating0.status, 400);

    const badRating6 = await request('/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({ ticketId: tResolved1._id, rating: 6 }),
    });
    assert.equal(badRating6.status, 400);

    const longComment = await request('/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({ ticketId: tResolved1._id, rating: 4, comment: 'a'.repeat(1001) }),
    });
    assert.equal(longComment.status, 400);
    console.log('PASS 4 & 5: Rating 1-5 and comment max 1000 chars validated (400)');

    // 2. Employee cannot submit feedback for another employee's ticket (403)
    const otherEmp = await request('/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({ ticketId: tEmp2._id, rating: 5 }),
    });
    assert.equal(otherEmp.status, 403);
    console.log('PASS 2: Employee cannot submit feedback for another employee ticket (403)');

    // 7. Engineer cannot submit feedback (403)
    const engAttempt = await request('/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ ticketId: tResolved1._id, rating: 5 }),
    });
    assert.equal(engAttempt.status, 403);
    console.log('PASS 7: Engineer cannot submit feedback (403)');

    // 1. Employee submits valid feedback
    const validRes = await request('/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({
        ticketId: tResolved1._id,
        rating: 5,
        comment: 'Fast and helpful resolution!',
      }),
    });
    assert.equal(validRes.status, 201);
    assert.equal(validRes.body.data.feedback.rating, 5);
    assert.equal(validRes.body.data.feedback.submittedBy.password, undefined);
    console.log('PASS 1: Employee submits valid feedback (201)');

    // 6. Duplicate submission rejected (409)
    const dupRes = await request('/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({ ticketId: tResolved1._id, rating: 4 }),
    });
    assert.equal(dupRes.status, 409);

    // Concurrent duplicate submissions on tResolved2 -> one 201, one 409
    const [concA, concB] = await Promise.all([
      request('/feedback', {
        method: 'POST',
        headers: { Authorization: `Bearer ${emp1Token}` },
        body: JSON.stringify({ ticketId: tResolved2._id, rating: 3, comment: 'Okay' }),
      }),
      request('/feedback', {
        method: 'POST',
        headers: { Authorization: `Bearer ${emp1Token}` },
        body: JSON.stringify({ ticketId: tResolved2._id, rating: 3, comment: 'Okay' }),
      }),
    ]);
    assert.deepEqual([concA.status, concB.status].sort((a, b) => a - b), [201, 409]);
    console.log('PASS 6: Sequential & concurrent duplicate feedback rejected (409)');

    // Emp2 submits rating 4 on tEmp2
    const emp2Fb = await request('/feedback', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp2Token}` },
      body: JSON.stringify({ ticketId: tEmp2._id, rating: 4, comment: 'Good support' }),
    });
    assert.equal(emp2Fb.status, 201);

    // 9. Employee cannot access admin feedback listing or analytics (403)
    const empAdminList = await request('/feedback', {
      headers: { Authorization: `Bearer ${emp1Token}` },
    });
    assert.equal(empAdminList.status, 403);

    const empAdminAnalytics = await request('/feedback/analytics', {
      headers: { Authorization: `Bearer ${emp1Token}` },
    });
    assert.equal(empAdminAnalytics.status, 403);
    console.log('PASS 9: Employee blocked from admin feedback list and analytics (403)');

    // 8, 11, 12. Admin views all feedback, filters, paginates, no sensitive user info exposed
    const adminList = await request('/feedback?page=1&limit=2', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminList.status, 200);
    assert.ok(adminList.body.data.feedback.length <= 2);
    assert.ok(adminList.body.data.pagination.totalRecords >= 3);
    for (const item of adminList.body.data.feedback) {
      assert.equal(item.submittedBy.password, undefined);
    }

    const filteredRating = await request(`/feedback?rating=5&ticketId=${tResolved1._id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(filteredRating.status, 200);
    assert.equal(filteredRating.body.data.feedback.length, 1);
    assert.equal(filteredRating.body.data.feedback[0].ticket._id, tResolved1._id);
    console.log('PASS 8, 11 & 12: Admin list, pagination, filters, & safe user fields verified');

    // 10. Analytics calculations
    const analyticsRes = await request('/feedback/analytics', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(analyticsRes.status, 200);
    assert.ok(analyticsRes.body.data.totalResponses >= 3);
    assert.ok(analyticsRes.body.data.averageRating > 0 && analyticsRes.body.data.averageRating <= 5);
    assert.equal(analyticsRes.body.data.distribution.length, 5);
    console.log('PASS 10: Feedback analytics calculations verified');

    console.log('\nALL FEEDBACK & RATINGS TESTS PASSED.');
  } finally {
    await stopServerProcess(serverProc);
    if (process.env.MONGODB_URI) {
      try {
        await mongoose.connect(process.env.MONGODB_URI);
        if (createdTicketIds.length > 0) {
          await Feedback.deleteMany({ ticket: { $in: createdTicketIds } });
          await TicketActivity.deleteMany({ ticket: { $in: createdTicketIds } });
          await Ticket.deleteMany({ _id: { $in: createdTicketIds } });
        }
        if (createdUserIds.length > 0) {
          await User.deleteMany({ _id: { $in: createdUserIds } });
        }
        await mongoose.disconnect();
      } catch {
        // Ignore cleanup
      }
    }
  }
};

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
