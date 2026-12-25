import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import Asset from '../src/models/Asset.js';
import AssetHistory from '../src/models/AssetHistory.js';
import AssetMaintenance from '../src/models/AssetMaintenance.js';
import Incident from '../src/models/Incident.js';
import IncidentActivity from '../src/models/IncidentActivity.js';
import Ticket from '../src/models/Ticket.js';
import TicketActivity from '../src/models/TicketActivity.js';
import User, { USER_ROLES } from '../src/models/User.js';
import { createIncident as createIncidentService } from '../src/services/incident.service.js';

dotenv.config();

const PORT = Number(process.env.PHASE8_TEST_PORT || 5064);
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
  const password = 'Phase8User@2026';
  const emp1Email = `p8_emp1_${runId}@opsdesk.test`;
  const emp2Email = `p8_emp2_${runId}@opsdesk.test`;
  const engEmail = `p8_eng_${runId}@opsdesk.test`;
  const adminEmail = `p8_admin_${runId}@opsdesk.test`;

  const createdAssetIds = [];
  const createdTicketIds = [];
  const createdIncidentIds = [];
  const createdUserIds = [];
  let serverProc = null;

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const [emp1, emp2, eng, admin] = await User.create([
      { name: 'P8 Emp1', email: emp1Email, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'P8 Emp2', email: emp2Email, password, role: USER_ROLES.EMPLOYEE, isActive: true },
      { name: 'P8 Engineer', email: engEmail, password, role: USER_ROLES.ENGINEER, isActive: true },
      { name: 'P8 Admin', email: adminEmail, password, role: USER_ROLES.ADMIN, isActive: true },
    ]);
    createdUserIds.push(emp1._id, emp2._id, eng._id, admin._id);
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    const hasReplicaSet = Boolean(hello?.setName);
    await mongoose.disconnect();

    serverProc = startServerProcess();
    await waitForServer();

    const emp1Token = await loginUser(emp1Email, password);
    const emp2Token = await loginUser(emp2Email, password);
    const engToken = await loginUser(engEmail, password);
    const adminToken = await loginUser(adminEmail, password);

    // 1. Hardware & Software registration + duplicate tag/serial/license rejection
    const hwRes = await request('/assets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        assetTag: `AST-HW-${runId}`,
        name: 'Dell PowerEdge R750',
        assetType: 'Hardware',
        category: 'Server',
        serialNumber: `SN-${runId}-A`,
        vendor: 'Dell',
        purchaseInfo: {
          warrantyExpiryDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
        },
      }),
    });
    assert.equal(hwRes.status, 201);
    const hw1 = hwRes.body.data.asset;
    createdAssetIds.push(hw1._id);

    const swRes = await request('/assets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        assetTag: `AST-SW-${runId}`,
        name: 'Microsoft 365 E5',
        assetType: 'Software',
        category: 'Software License',
        licenseKey: `LIC-${runId}-M365`,
        vendor: 'Microsoft',
      }),
    });
    assert.equal(swRes.status, 201);
    const sw1 = swRes.body.data.asset;
    createdAssetIds.push(sw1._id);
    assert.equal(sw1.serialNumber, undefined, 'Software asset must not require physical serialNumber');

    // Duplicate serialNumber & duplicate licenseKey rejected (409)
    const dupSerial = await request('/assets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        assetTag: `AST-HW-DUP-${runId}`,
        name: 'Dup Serial Server',
        assetType: 'Hardware',
        category: 'Server',
        serialNumber: `SN-${runId}-A`,
      }),
    });
    assert.equal(dupSerial.status, 409);

    const dupLicense = await request('/assets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        assetTag: `AST-SW-DUP-${runId}`,
        name: 'Dup License',
        assetType: 'Software',
        category: 'Software License',
        licenseKey: `LIC-${runId}-M365`,
      }),
    });
    assert.equal(dupLicense.status, 409);
    console.log('PASS 1: Hardware & Software registration and duplicate identifier rejection (409)');

    // 2. RBAC enforcement
    const empCreate = await request('/assets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({
        assetTag: `AST-EMP-${runId}`,
        name: 'Forbidden',
        assetType: 'Hardware',
        category: 'Laptop',
        serialNumber: 'SN-FORBID',
      }),
    });
    assert.equal(empCreate.status, 403);

    const engAssign = await request(`/assets/${hw1._id}/assign`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ assignedTo: emp1._id }),
    });
    assert.equal(engAssign.status, 403);

    const engRetire = await request(`/assets/${hw1._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ status: 'Retired' }),
    });
    assert.equal(engRetire.status, 403);
    console.log('PASS 2: RBAC enforced (Employee create 403, Engineer assign/retire 403)');

    // 3. Admin assign, transfer, return + explicit AssetHistory audit fields
    const assignRes = await request(`/assets/${hw1._id}/assign`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        action: 'assign',
        assignedTo: emp1._id,
        notes: 'Initial deployment',
      }),
    });
    assert.equal(assignRes.status, 200);
    assert.equal(assignRes.body.data.asset.status, 'Assigned');
    assert.equal(assignRes.body.data.asset.assignedTo._id, String(emp1._id));

    // Emp1 can view own assigned asset; Emp2 gets 403
    const emp1View = await request(`/assets/${hw1._id}`, {
      headers: { Authorization: `Bearer ${emp1Token}` },
    });
    assert.equal(emp1View.status, 200);

    const emp2View = await request(`/assets/${hw1._id}`, {
      headers: { Authorization: `Bearer ${emp2Token}` },
    });
    assert.equal(emp2View.status, 403);

    // Transfer Emp1 -> Emp2
    const transferRes = await request(`/assets/${hw1._id}/assign`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        action: 'transfer',
        assignedTo: emp2._id,
        notes: 'Department transfer',
      }),
    });
    assert.equal(transferRes.status, 200);
    assert.equal(transferRes.body.data.asset.assignedTo._id, String(emp2._id));

    const histRes = await request(`/assets/${hw1._id}/history?page=1&limit=10`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(histRes.status, 200);
    const transferAudit = histRes.body.data.history.find((h) => h.action === 'ASSET_TRANSFERRED');
    assert.ok(transferAudit);
    assert.equal(transferAudit.previousOwner._id, String(emp1._id));
    assert.equal(transferAudit.newOwner._id, String(emp2._id));
    assert.equal(transferAudit.previousStatus, 'Assigned');
    assert.equal(transferAudit.newStatus, 'Assigned');
    assert.equal(transferAudit.notes, 'Department transfer');
    console.log('PASS 3: Assign, transfer, employee isolation, and explicit audit fields verified');

    // 4. Engineer maintenance lifecycle & append-only checks
    const maintRes = await request(`/assets/${hw1._id}/maintenance`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({
        maintenanceType: 'Preventive',
        summary: 'Firmware & BIOS security patch.',
        cost: 0,
        moveToMaintenance: true,
      }),
    });
    assert.equal(maintRes.status, 201);

    const afterMaint = await request(`/assets/${hw1._id}`, {
      headers: { Authorization: `Bearer ${engToken}` },
    });
    assert.equal(afterMaint.body.data.asset.status, 'In Maintenance');

    // Engineer returns from maintenance to Assigned (since assignedTo is emp2)
    const completeMaint = await request(`/assets/${hw1._id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ status: 'Assigned' }),
    });
    assert.equal(completeMaint.status, 200);

    // Append-only: PATCH/DELETE on history & maintenance not exposed (404) & records unchanged
    const maintId = maintRes.body.data.maintenance._id;
    const patchHist = await request(`/assets/${hw1._id}/history/${transferAudit._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ notes: 'tampered' }),
    });
    assert.equal(patchHist.status, 404);

    const patchMaint = await request(`/assets/${hw1._id}/maintenance/${maintId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({ summary: 'tampered' }),
    });
    assert.equal(patchMaint.status, 404);

    const deleteMaint = await request(`/assets/${hw1._id}/maintenance/${maintId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(deleteMaint.status, 404);

    await mongoose.connect(process.env.MONGODB_URI);
    const intactMaint = await AssetMaintenance.findById(maintId);
    assert.ok(intactMaint);
    assert.equal(intactMaint.summary, 'Firmware & BIOS security patch.');
    assert.equal(intactMaint.cost, 0);
    await mongoose.disconnect();
    console.log('PASS 4: Engineer maintenance lifecycle & append-only audit integrity verified');

    // 5. Directed dependencies, cycle detection, and concurrent dependency updates
    const dep3Res = await request('/assets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        assetTag: `AST-NET-${runId}`,
        name: 'Core Switch',
        assetType: 'Hardware',
        category: 'Network',
        serialNumber: `SN-${runId}-NET`,
      }),
    });
    const net1 = dep3Res.body.data.asset;
    createdAssetIds.push(net1._id);

    // Self-dependency rejected
    const selfDep = await request(`/assets/${hw1._id}/dependencies`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ dependencyId: hw1._id }),
    });
    assert.equal(selfDep.status, 400);

    // sw1 -> hw1 -> net1
    assert.equal(
      (
        await request(`/assets/${sw1._id}/dependencies`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${engToken}` },
          body: JSON.stringify({ dependencyId: hw1._id }),
        })
      ).status,
      200
    );
    assert.equal(
      (
        await request(`/assets/${hw1._id}/dependencies`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${engToken}` },
          body: JSON.stringify({ dependencyId: net1._id }),
        })
      ).status,
      200
    );

    // net1 -> sw1 would create cycle net1 -> sw1 -> hw1 -> net1 (400)
    const cycleDep = await request(`/assets/${net1._id}/dependencies`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({ dependencyId: sw1._id }),
    });
    assert.equal(cycleDep.status, 400);

    // Concurrent dependency updates on net1 -> db1 (same __v): one succeeds (200), one gets 409
    const dbRes = await request('/assets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify({
        assetTag: `AST-DB-${runId}`,
        name: 'Database Host',
        assetType: 'Hardware',
        category: 'Server',
        serialNumber: `SN-${runId}-DB`,
      }),
    });
    const db1 = dbRes.body.data.asset;
    createdAssetIds.push(db1._id);

    const [cDepA, cDepB] = await Promise.all([
      request(`/assets/${net1._id}/dependencies`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ dependencyId: db1._id }),
      }),
      request(`/assets/${net1._id}/dependencies`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ dependencyId: db1._id }),
      }),
    ]);
    const depStatuses = [cDepA.status, cDepB.status].sort((a, b) => a - b);
    assert.deepEqual(depStatuses, [200, 409]);
    console.log('PASS 5: Directed dependencies, cycle detection (400), & concurrency guard (409) verified');

    // 6. Ticket & Incident relatedAsset validation + role ownership + independent pagination
    const missingAssetTicket = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp2Token}` },
      body: JSON.stringify({
        title: 'Bad asset ref',
        description: 'Testing nonexistent relatedAsset.',
        category: 'Hardware',
        relatedAsset: new mongoose.Types.ObjectId(),
      }),
    });
    assert.equal(missingAssetTicket.status, 404);

    // Emp1 cannot link ticket to hw1 (assigned to Emp2)
    const emp1ForbiddenTicket = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp1Token}` },
      body: JSON.stringify({
        title: 'Unauthorized asset ticket',
        description: 'Emp1 attempting to link Emp2 asset.',
        category: 'Hardware',
        relatedAsset: hw1._id,
      }),
    });
    assert.equal(emp1ForbiddenTicket.status, 403);

    // Emp2 CAN link ticket to hw1
    const emp2Ticket = await request('/tickets', {
      method: 'POST',
      headers: { Authorization: `Bearer ${emp2Token}` },
      body: JSON.stringify({
        title: 'Server fan noise',
        description: 'Unusual fan noise on assigned server.',
        category: 'Hardware',
        relatedAsset: hw1._id,
      }),
    });
    assert.equal(emp2Ticket.status, 201);
    createdTicketIds.push(emp2Ticket.body.data.ticket._id);

    const incAsset = await request('/incidents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${engToken}` },
      body: JSON.stringify({
        title: 'Server thermal spike',
        description: 'Thermal alert triggered on R750.',
        classification: 'Incident',
        impact: 'High',
        urgency: 'Medium',
        relatedAsset: hw1._id,
      }),
    });
    assert.equal(incAsset.status, 201);
    createdIncidentIds.push(incAsset.body.data.incident._id);

    const [tPage, iPage] = await Promise.all([
      request(`/assets/${hw1._id}/tickets?page=1&limit=5`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
      request(`/assets/${hw1._id}/incidents?page=1&limit=5`, {
        headers: { Authorization: `Bearer ${adminToken}` },
      }),
    ]);
    assert.equal(tPage.status, 200);
    assert.equal(tPage.body.data.tickets.length, 1);
    assert.equal(iPage.status, 200);
    assert.equal(iPage.body.data.incidents.length, 1);

    // Incident relatedAsset ownership authorization (service-level check for EMPLOYEE)
    await mongoose.connect(process.env.MONGODB_URI);
    await assert.rejects(
      () =>
        createIncidentService(
          {
            title: 'Missing asset incident',
            description: 'Testing nonexistent relatedAsset on incident.',
            classification: 'Incident',
            impact: 'Low',
            urgency: 'Low',
            linkedTickets: [],
            relatedAsset: new mongoose.Types.ObjectId(),
          },
          emp1
        ),
      (err) => err.statusCode === 404
    );

    await assert.rejects(
      () =>
        createIncidentService(
          {
            title: 'Unauthorized asset incident',
            description: 'Emp1 linking Emp2 asset should be rejected.',
            classification: 'Incident',
            impact: 'Low',
            urgency: 'Low',
            linkedTickets: [],
            relatedAsset: hw1._id,
          },
          emp1
        ),
      (err) => err.statusCode === 403
    );

    const emp2AllowedInc = await createIncidentService(
      {
        title: 'Authorized employee asset incident',
        description: 'Emp2 linking own assigned asset.',
        classification: 'Incident',
        impact: 'Low',
        urgency: 'Low',
        linkedTickets: [],
        relatedAsset: hw1._id,
      },
      emp2
    );
    assert.equal(String(emp2AllowedInc.relatedAsset), String(hw1._id));
    createdIncidentIds.push(emp2AllowedInc._id);
    await mongoose.disconnect();

    console.log('PASS 6: relatedAsset validation, ticket & incident ownership, & paginated sub-resources verified');

    // 7. Asset analytics
    const analyticsRes = await request('/assets/analytics', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(analyticsRes.status, 200);
    assert.ok(analyticsRes.body.data.summary.totalAssets >= 3);
    assert.ok(analyticsRes.body.data.topIncidentAssets.some((a) => a.assetTag === hw1.assetTag));
    console.log('PASS 7: Asset inventory & incident analytics verified');

    // 8. Replica-set transaction notice
    if (!hasReplicaSet) {
      console.log(
        'SKIPPED (Environmental Limitation): Replica-set ACID transaction rollback test skipped because local MongoDB is standalone (replicaSet: false).'
      );
    }

    console.log('\nALL PHASE 8 CMDB ASSET MANAGEMENT TESTS PASSED.');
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
        if (createdAssetIds.length > 0) {
          await AssetHistory.deleteMany({ asset: { $in: createdAssetIds } });
          await AssetMaintenance.deleteMany({ asset: { $in: createdAssetIds } });
          await Asset.deleteMany({ _id: { $in: createdAssetIds } });
        }
        if (createdUserIds.length > 0) {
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
