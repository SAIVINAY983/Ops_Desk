import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { calculateIncidentPriority } from '../src/config/incidentMatrix.js';
import Incident from '../src/models/Incident.js';
import IncidentActivity from '../src/models/IncidentActivity.js';
import Ticket from '../src/models/Ticket.js';
import TicketActivity from '../src/models/TicketActivity.js';
import User, { USER_ROLES } from '../src/models/User.js';

dotenv.config();

const PORT = Number(process.env.PHASE6_TEST_PORT || 5062);
const BASE_URL = `http://127.0.0.1:${PORT}/api`;

const waitForServer = async (timeoutMs = 15000) => {
  const start = Date.now();
  let lastErr = '';
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/health`);
      if (res.ok) return;
      lastErr = `HTTP ${res.status}`;
    } catch (e) {
      lastErr = e.message;
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server did not become ready within timeout (${lastErr}).`);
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
  const password = 'Phase6User@2026';
  const emp1Email = `p6_emp1_${runId}@opsdesk.test`;
  const emp2Email = `p6_emp2_${runId}@opsdesk.test`;
  const engEmail = `p6_eng_${runId}@opsdesk.test`;
  const adminEmail = `p6_admin_${runId}@opsdesk.test`;

  const createdIncidentIds = [];
  const createdTicketIds = [];
  let serverProc = null;

  try {
    // 1. All 9 Impact x Urgency priority matrix combinations
    const expectedMatrix = [
      ['High', 'High', 'Critical'],
      ['High', 'Medium', 'High'],
      ['High', 'Low', 'Medium'],
      ['Medium', 'High', 'High'],
      ['Medium', 'Medium', 'Medium'],
      ['Medium', 'Low', 'Low'],
      ['Low', 'High', 'Medium'],
      ['Low', 'Medium', 'Low'],
      ['Low', 'Low', 'Low'],
    ];
    for (const [impact, urgency, expected] of expectedMatrix) {
      assert.equal(calculateIncidentPriority(impact, urgency), expected);
    }
    console.log('PASS 1: All 9 Impact x Urgency priority matrix combinations verified');

    await mongoose.connect(process.env.MONGODB_URI);
    const [, , eng] = await User.create([
      { name: 'P6 Emp 1', email: emp1Email, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'P6 Emp 2', email: emp2Email, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'P6 Engineer', email: engEmail, password, role: USER_ROLES.ENGINEER, isActive: true },
      { name: 'P6 Admin', email: adminEmail, password, role: USER_ROLES.ADMIN, isActive: true },
    ]);
    await mongoose.disconnect();

    serverProc = startServerProcess();
    await waitForServer();

    const emp1Token = await loginUser(emp1Email, password);
    const emp2Token = await loginUser(emp2Email, password);
    const engToken = await loginUser(engEmail, password);
    const adminToken = await loginUser(adminEmail, password);

    // Create two tickets from two different employees
    const t1Res = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({
        title: 'Emp1 auth timeout',
        description: 'Employee 1 experiencing auth gateway 504 timeouts.',
        category: 'Network',
        priority: 'High',
      }),
    });
    const t1 = t1Res.body.data.ticket;
    createdTicketIds.push(t1._id);

    const t2Res = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp2Token}` },
      body: JSON.stringify({
        title: 'Emp2 auth timeout',
        description: 'Employee 2 experiencing auth gateway 504 timeouts.',
        category: 'Network',
        priority: 'High',
      }),
    });
    const t2 = t2Res.body.data.ticket;
    createdTicketIds.push(t2._id);

    // 2. Reject client-submitted priority & Employee create forbidden
    const empCreateInc = await request('/incidents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({
        title: 'Emp attempt',
        description: 'Should be forbidden for employee.',
        classification: 'Incident',
        impact: 'High',
        urgency: 'High',
      }),
    });
    assert.equal(empCreateInc.status, 403);

    const manualPrioInc = await request('/incidents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({
        title: 'Manual prio attempt',
        description: 'Should reject manual priority.',
        classification: 'Incident',
        impact: 'Low',
        urgency: 'Low',
        priority: 'Critical',
      }),
    });
    assert.equal(manualPrioInc.status, 400);
    console.log('PASS 2: Employee create blocked (403) & manual priority rejected (400)');

    // 3. Create incident & verify independent Incident SLA (High/Medium = High = 4h)
    const inc1Res = await request('/incidents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({
        title: 'Auth Gateway Degradation',
        description: 'Multiple users experiencing intermittent 504 errors on login.',
        classification: 'Incident',
        impact: 'High',
        urgency: 'Medium',
      }),
    });
    assert.equal(inc1Res.status, 201);
    const inc1 = inc1Res.body.data.incident;
    createdIncidentIds.push(inc1._id);
    assert.match(inc1.incidentNumber, /^INC-\d{4,}$/);
    assert.equal(inc1.priority, 'High');
    const inc1SlaHours =
      (new Date(inc1.slaDeadline).getTime() - new Date(inc1.createdAt).getTime()) /
      (1000 * 60 * 60);
    assert.ok(Math.abs(inc1SlaHours - 4) < 0.1, `Expected 4h incident SLA, got ${inc1SlaHours}`);

    // Update impact/urgency -> recalculates priority (High x High = Critical = 2h)
    const recalcRes = await request(`/incidents/${inc1._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ urgency: 'High' }),
    });
    assert.equal(recalcRes.status, 200);
    assert.equal(recalcRes.body.data.incident.priority, 'Critical');
    const newSlaHours =
      (new Date(recalcRes.body.data.incident.slaDeadline).getTime() -
        new Date(recalcRes.body.data.incident.createdAt).getTime()) /
      (1000 * 60 * 60);
    assert.ok(Math.abs(newSlaHours - 2) < 0.1, `Expected 2h Critical incident SLA, got ${newSlaHours}`);
    console.log('PASS 3: Incident priority matrix & independent SLA calculation/recalculation verified');

    // 4. Create second incident for concurrent ticket linking test
    const inc2Res = await request('/incidents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        title: 'Secondary Network Incident',
        description: 'Secondary incident used to test concurrent ticket linking.',
        classification: 'Problem',
        impact: 'Low',
        urgency: 'Low',
      }),
    });
    assert.equal(inc2Res.status, 201);
    const inc2 = inc2Res.body.data.incident;
    createdIncidentIds.push(inc2._id);

    // Concurrent ticket linking: try linking t1 to inc1 and inc2 simultaneously
    const [linkA, linkB] = await Promise.all([
      request(`/incidents/${inc1._id}/tickets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ ticketId: t1._id }),
      }),
      request(`/incidents/${inc2._id}/tickets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ ticketId: t1._id }),
      }),
    ]);
    const linkStatuses = [linkA.status, linkB.status].sort((a, b) => a - b);
    assert.deepEqual(linkStatuses, [200, 409], 'One concurrent link must succeed (200) and one must conflict (409)');

    // Ensure t1 is linked to inc1 for subsequent privacy test (unlink from inc2 if inc2 won)
    const winnerId = linkA.status === 200 ? inc1._id : inc2._id;
    if (winnerId !== inc1._id) {
      await request(`/incidents/${inc2._id}/tickets/${t1._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const relink = await request(`/incidents/${inc1._id}/tickets`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ ticketId: t1._id }),
      });
      assert.equal(relink.status, 200);
    }

    // Duplicate link to same incident rejected (409)
    const dupLink = await request(`/incidents/${inc1._id}/tickets`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ ticketId: t1._id }),
    });
    assert.equal(dupLink.status, 409);

    // Link t2 (Emp2's ticket) to inc1 as well
    const linkT2 = await request(`/incidents/${inc1._id}/tickets`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ ticketId: t2._id }),
    });
    assert.equal(linkT2.status, 200);
    console.log('PASS 4: Concurrent ticket linking & duplicate relationship rejection verified');

    // 5. Major incident commander validation & RBAC
    const majorNoCmd = await request(`/incidents/${inc1._id}/major`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ isMajorIncident: true }),
    });
    assert.equal(majorNoCmd.status, 400);

    const engMajorAttempt = await request(`/incidents/${inc1._id}/major`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ isMajorIncident: true, commander: eng._id }),
    });
    assert.equal(engMajorAttempt.status, 403);

    const majorOk = await request(`/incidents/${inc1._id}/major`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ isMajorIncident: true, commander: eng._id }),
    });
    assert.equal(majorOk.status, 200);
    assert.equal(majorOk.body.data.incident.isMajorIncident, true);
    assert.equal(majorOk.body.data.incident.commander._id, String(eng._id));
    console.log('PASS 5: Major incident declaration & commander validation verified');

    // 6. RCA update & Employee Privacy
    const rcaRes = await request(`/incidents/${inc1._id}/rca`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({
        rootCause: 'Upstream TLS handshake pool exhaustion.',
        correctiveActions: 'Increased connection pool and restarted gateway pods.',
        preventiveActions: 'Added pool saturation alert at 75%.',
      }),
    });
    assert.equal(rcaRes.status, 200);

    // Employee 1 sees inc1 (major + linked to t1), NO rca, NO emp2's ticket t2, NO owner/commander email
    const emp1Detail = await request(`/incidents/${inc1._id}`, {
      headers: { Authorization: `Bearer ${emp1Token}` },
    });
    assert.equal(emp1Detail.status, 200);
    assert.equal(emp1Detail.body.data.incident.rca, undefined);
    assert.equal(emp1Detail.body.data.incident.commander.email, undefined);
    const visibleLinked = emp1Detail.body.data.incident.linkedTickets.map((t) => t._id);
    assert.ok(visibleLinked.includes(t1._id));
    assert.ok(!visibleLinked.includes(t2._id), 'Emp1 must not see Emp2 linked ticket');

    // Employee 1 cannot view inc2 (not major and not linked to Emp1)
    const emp1Blocked = await request(`/incidents/${inc2._id}`, {
      headers: { Authorization: `Bearer ${emp1Token}` },
    });
    assert.equal(emp1Blocked.status, 403);
    console.log('PASS 6: RCA recorded & Employee privacy strictly enforced');

    // 7. Lifecycle transitions, SLA stop, & Activity history
    const engDirectClose = await request(`/incidents/${inc1._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ status: 'Closed' }),
    });
    assert.equal(engDirectClose.status, 400);

    const resolveInc = await request(`/incidents/${inc1._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ status: 'Resolved' }),
    });
    assert.equal(resolveInc.status, 200);
    assert.equal(resolveInc.body.data.incident.sla.isStopped, true);

    const actRes = await request(`/incidents/${inc1._id}/activity`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(actRes.status, 200);
    const actions = actRes.body.data.activities.map((a) => a.action);
    assert.ok(actions.includes('INCIDENT_CREATED'));
    assert.ok(actions.includes('PRIORITY_RECALCULATED'));
    assert.ok(actions.includes('TICKET_LINKED'));
    assert.ok(actions.includes('MAJOR_INCIDENT_DECLARED'));
    assert.ok(actions.includes('COMMANDER_ASSIGNED'));
    assert.ok(actions.includes('RCA_UPDATED'));
    assert.ok(actions.includes('STATUS_CHANGED'));
    console.log('PASS 7: Lifecycle state machine, SLA stop, & full IncidentActivity verified');

    // 8. 20 concurrent incident creations -> 20 unique INC-xxxx numbers
    const batch = Array.from({ length: 20 }, (_, i) =>
      request('/incidents', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({
          title: `Concurrent Incident ${i + 1}`,
          description: 'Testing concurrent atomic incidentNumber generation.',
          classification: 'Incident',
          impact: 'Medium',
          urgency: 'Medium',
        }),
      })
    );
    const batchResults = await Promise.all(batch);
    const incNumbers = new Set();
    for (const r of batchResults) {
      assert.equal(r.status, 201);
      createdIncidentIds.push(r.body.data.incident._id);
      assert.ok(!incNumbers.has(r.body.data.incident.incidentNumber));
      incNumbers.add(r.body.data.incident.incidentNumber);
    }
    assert.equal(incNumbers.size, 20);
    console.log('PASS 8: 20 concurrent incident creations produced 20 unique incidentNumbers');

    console.log('\nALL PHASE 6 INCIDENT MANAGEMENT TESTS PASSED.');
  } finally {
    await stopServerProcess(serverProc);
    if (process.env.MONGODB_URI) {
      try {
        await mongoose.connect(process.env.MONGODB_URI);
        if (createdIncidentIds.length > 0) {
          await IncidentActivity.deleteMany({ incident: { $in: createdIncidentIds } });
          await Incident.deleteMany({ _id: { $in: createdIncidentIds } });
        }
        if (createdTicketIds.length > 0) {
          await TicketActivity.deleteMany({ ticket: { $in: createdTicketIds } });
          await Ticket.deleteMany({ _id: { $in: createdTicketIds } });
        }
        await User.deleteMany({
          email: { $in: [emp1Email, emp2Email, engEmail, adminEmail] },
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
