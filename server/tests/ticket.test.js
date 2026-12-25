import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User, { USER_ROLES } from '../src/models/User.js';
import Ticket from '../src/models/Ticket.js';
import Comment from '../src/models/Comment.js';
import TicketActivity from '../src/models/TicketActivity.js';

dotenv.config();

const PORT = Number(process.env.TICKET_TEST_PORT || 5057);
const BASE_URL = `http://localhost:${PORT}/api`;

const waitForServer = async (timeoutMs = 15000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE_URL}/health`);
      if (res.ok) return;
    } catch {
      // Server still booting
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
    headers: { Authorization: 'Bearer placeholder-for-csrf-bypass-in-api-client' },
    body: JSON.stringify({ email, password }),
  });
  assert.equal(res.status, 200, `Login failed for ${email}`);
  return res.body.data.token;
};

const runTests = async () => {
  const runId = Date.now();
  const password = 'TicketUser@2026';
  const emp1Email = `emp1_${runId}@opsdesk.test`;
  const emp2Email = `emp2_${runId}@opsdesk.test`;
  const engEmail = `eng_${runId}@opsdesk.test`;
  const adminEmail = `admin_t_${runId}@opsdesk.test`;

  const createdTicketIds = [];
  let serverProc = null;

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const [emp1, emp2, eng, admin] = await User.create([
      { name: 'Employee One', email: emp1Email, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'Employee Two', email: emp2Email, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'Support Engineer', email: engEmail, password, role: USER_ROLES.ENGINEER, isActive: true },
      { name: 'Ops Admin', email: adminEmail, password, role: USER_ROLES.ADMIN, isActive: true },
    ]);
    await mongoose.disconnect();

    serverProc = startServerProcess();
    await waitForServer();

    const emp1Token = await loginUser(emp1Email, password);
    const emp2Token = await loginUser(emp2Email, password);
    const engToken = await loginUser(engEmail, password);
    const adminToken = await loginUser(adminEmail, password);

    // 1. Employee creates tickets
    const create1 = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({
        title: 'VPN disconnects frequently',
        description: 'Corporate VPN drops every 15 minutes on Windows laptop.',
        category: 'Network',
        priority: 'High',
      }),
    });
    assert.equal(create1.status, 201);
    const t1 = create1.body.data.ticket;
    createdTicketIds.push(t1._id);
    assert.match(t1.ticketNumber, /^OPS-\d{4,}$/);
    assert.equal(t1.status, 'Open');
    console.log('PASS 1: Employee creates a ticket');

    const create2 = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({
        title: 'Laptop battery swelling',
        description: 'Workstation battery is swollen and needs replacement.',
        category: 'Hardware',
        priority: 'Low',
      }),
    });
    assert.equal(create2.status, 201);
    const t2 = create2.body.data.ticket;
    createdTicketIds.push(t2._id);

    const createEmp2 = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp2Token}` },
      body: JSON.stringify({
        title: 'GitHub access request',
        description: 'Need read/write access to internal Frigga Cloud repository.',
        category: 'Access',
        priority: 'Medium',
      }),
    });
    assert.equal(createEmp2.status, 201);
    const tEmp2 = createEmp2.body.data.ticket;
    createdTicketIds.push(tEmp2._id);

    // 2 & 3. Employee sees only their own tickets and cannot see another employee's tickets
    const emp1List = await request(`/tickets?assignedTo=${eng._id}`, {
      headers: { Authorization: `Bearer ${emp1Token}` },
    });
    assert.equal(emp1List.status, 200);
    const emp1Ids = emp1List.body.data.tickets.map((t) => t._id);
    assert.ok(emp1Ids.includes(t1._id) && emp1Ids.includes(t2._id));
    assert.ok(!emp1Ids.includes(tEmp2._id), 'Employee 1 must not see Employee 2 ticket');
    console.log('PASS 2 & 3: Employee sees only their own tickets');

    // 4. Employee cannot access another employee's ticket by ID
    const forbiddenDetail = await request(`/tickets/${tEmp2._id}`, {
      headers: { Authorization: `Bearer ${emp1Token}` },
    });
    assert.equal(forbiddenDetail.status, 403);
    console.log('PASS 4: Employee cannot access another employee ticket by ID (403)');

    // 5. Employee cannot assign a ticket or change priority
    const empAssign = await request(`/tickets/${t1._id}/assign`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({ assignedTo: eng._id }),
    });
    assert.equal(empAssign.status, 403);

    const empPriority = await request(`/tickets/${t1._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({ priority: 'Critical' }),
    });
    assert.equal(empPriority.status, 403);
    console.log('PASS 5: Employee cannot assign ticket or change priority (403)');

    // 6. Invalid MongoDB ID rejected
    const badIdRes = await request('/tickets/invalid-object-id', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(badIdRes.status, 400);
    console.log('PASS 6: Invalid MongoDB ID rejected (400)');

    // 7. Invalid priority and invalid status rejected
    const badPriorityRes = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({
        title: 'Invalid priority test',
        description: 'Testing invalid priority enum validation.',
        category: 'Software',
        priority: 'Urgent',
      }),
    });
    assert.equal(badPriorityRes.status, 400);

    const badStatusRes = await request(`/tickets/${t1._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ status: 'Archived' }),
    });
    assert.equal(badStatusRes.status, 400);
    console.log('PASS 7: Invalid status and priority rejected (400)');

    // 8 & 9. Engineer sees only assigned tickets, cannot update unassigned ticket, cannot self-assign
    const engInitialList = await request('/tickets', {
      headers: { Authorization: `Bearer ${engToken}` },
    });
    assert.equal(engInitialList.status, 200);
    assert.equal(engInitialList.body.data.tickets.length, 0);

    const engUnassignedUpdate = await request(`/tickets/${t1._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ status: 'In Progress' }),
    });
    assert.equal(engUnassignedUpdate.status, 403);

    const engSelfAssign = await request(`/tickets/${t1._id}/assign`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ assignedTo: eng._id }),
    });
    assert.equal(engSelfAssign.status, 403);
    console.log('PASS 8 & 9: Engineer sees only assigned tickets & cannot update/assign unassigned');

    // 10. Admin can view all tickets
    const adminList = await request('/tickets', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminList.status, 200);
    const adminIds = adminList.body.data.tickets.map((t) => t._id);
    assert.ok(adminIds.includes(t1._id) && adminIds.includes(t2._id) && adminIds.includes(tEmp2._id));
    console.log('PASS 10: Admin can view all tickets');

    // 11. Admin assigns ticket to engineer & changes priority
    const assignRes = await request(`/tickets/${t1._id}/assign`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ assignedTo: eng._id }),
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.body.data.ticket.assignedTo._id, String(eng._id));
    assert.equal(assignRes.body.data.ticket.status, 'Assigned');

    const adminPriorityRes = await request(`/tickets/${t1._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ priority: 'Critical' }),
    });
    assert.equal(adminPriorityRes.status, 200);
    assert.equal(adminPriorityRes.body.data.ticket.priority, 'Critical');
    console.log('PASS 11: Admin assigns ticket to engineer & updates priority');

    // Engineer now sees t1 and updates status
    const engAssignedList = await request('/tickets', {
      headers: { Authorization: `Bearer ${engToken}` },
    });
    assert.equal(engAssignedList.body.data.tickets.length, 1);
    assert.equal(engAssignedList.body.data.tickets[0]._id, t1._id);

    const engStatusRes = await request(`/tickets/${t1._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({
        status: 'Resolved',
        resolutionNotes: 'Updated VPN client and reset tunnel config.',
      }),
    });
    assert.equal(engStatusRes.status, 200);
    assert.equal(engStatusRes.body.data.ticket.status, 'Resolved');
    assert.ok(engStatusRes.body.data.ticket.resolvedAt);
    console.log('PASS 12: Engineer updates assigned ticket status & resolution notes');

    // 13. Comments saved correctly
    const empCommentRes = await request(`/tickets/${t1._id}/comments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({ message: 'Happens mostly after 2 PM.' }),
    });
    assert.equal(empCommentRes.status, 201);

    const engCommentRes = await request(`/tickets/${t1._id}/comments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ message: 'Deployed VPN patch, please verify.' }),
    });
    assert.equal(engCommentRes.status, 201);

    const commentsList = await request(`/tickets/${t1._id}/comments`, {
      headers: { Authorization: `Bearer ${emp1Token}` },
    });
    assert.equal(commentsList.status, 200);
    assert.equal(commentsList.body.data.comments.length, 2);
    console.log('PASS 13: Comments saved and retrieved');

    // 14. Activity history recorded
    const activityRes = await request(`/tickets/${t1._id}/activity`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(activityRes.status, 200);
    const actions = activityRes.body.data.activities.map((a) => a.action);
    assert.ok(actions.includes('TICKET_CREATED'));
    assert.ok(actions.includes('TICKET_ASSIGNED'));
    assert.ok(actions.includes('PRIORITY_CHANGED'));
    assert.ok(actions.includes('STATUS_CHANGED'));
    assert.ok(actions.includes('COMMENT_ADDED'));
    console.log('PASS 14: Activity history recorded for all key events');

    // 15. Filtering and pagination
    const filterRes = await request(
      `/tickets?status=Resolved&priority=Critical&category=Network&search=${t1.ticketNumber}`,
      { headers: { Authorization: `Bearer ${adminToken}` } }
    );
    assert.equal(filterRes.status, 200);
    assert.equal(filterRes.body.data.tickets.length, 1);
    assert.equal(filterRes.body.data.tickets[0]._id, t1._id);

    const page1Res = await request('/tickets?page=1&limit=1&sort=oldest', {
      headers: { Authorization: `Bearer ${emp1Token}` },
    });
    assert.equal(page1Res.status, 200);
    assert.equal(page1Res.body.data.tickets.length, 1);
    assert.equal(page1Res.body.data.pagination.currentPage, 1);
    assert.equal(page1Res.body.data.pagination.totalRecords, 2);
    assert.equal(page1Res.body.data.pagination.totalPages, 2);
    console.log('PASS 15: Filtering and pagination work accurately');

    console.log('\nALL PHASE 3 TICKET MANAGEMENT TESTS PASSED.');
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
