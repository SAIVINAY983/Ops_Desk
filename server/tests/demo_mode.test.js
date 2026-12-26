import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User, { USER_ROLES } from '../src/models/User.js';

dotenv.config();

const TEST_PORT = 5067;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}/api`;

const waitForServer = async () => {
  for (let i = 0; i < 80; i += 1) {
    try {
      const res = await fetch(`${BASE_URL}/health/ready`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Demo mode test server on port ${TEST_PORT} did not become ready.`);
};

const runTests = async () => {
  const createdUserIds = [];
  let serverProc = null;

  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const password = 'DemoGuard#2026!';
    const demoEmails = [
      { name: 'Demo Emp Guard', email: 'employee.demo@opsdesk.local', role: USER_ROLES.EMPLOYEE },
      { name: 'Demo Eng Guard', email: 'engineer.demo@opsdesk.local', role: USER_ROLES.ENGINEER },
      { name: 'Demo Admin Guard', email: 'admin.demo@opsdesk.local', role: USER_ROLES.ADMIN },
    ];

    const users = {};
    for (const spec of demoEmails) {
      let doc = await User.findOne({ email: spec.email });
      if (!doc) {
        doc = await User.create({
          name: spec.name,
          email: spec.email,
          password,
          role: spec.role,
          isActive: true,
        });
        createdUserIds.push(doc._id);
      }
      users[spec.role] = doc;
    }

    // 1. Service-level deletion guard in DEMO_MODE=true
    process.env.DEMO_MODE = 'true';
    const { deleteUserByAdmin } = await import('../src/services/user.service.js');

    for (const role of [USER_ROLES.EMPLOYEE, USER_ROLES.ENGINEER, USER_ROLES.ADMIN]) {
      await assert.rejects(
        () => deleteUserByAdmin(users[role]._id),
        (err) => err.statusCode === 403 && /cannot be deleted/i.test(err.message),
        `Service deleteUserByAdmin must reject ${role} demo account with 403`
      );
    }
    console.log('PASS 1: Service-level deleteUserByAdmin blocks all 3 demo accounts (403)');

    // 2. HTTP-level checks with DEMO_MODE=true
    serverProc = spawn(process.execPath, ['src/server.js'], {
      env: { ...process.env, PORT: String(TEST_PORT), DEMO_MODE: 'true' },
      stdio: 'ignore',
    });
    await waitForServer();

    const csrfRes = await fetch(`${BASE_URL}/auth/csrf-token`);
    const csrfCookie = csrfRes.headers.getSetCookie().map((s) => s.split(';')[0]).join('; ');
    const csrfToken = (await csrfRes.json()).data.csrfToken;

    const loginRes = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-CSRF-Token': csrfToken,
        Cookie: csrfCookie,
      },
      body: JSON.stringify({ email: users[USER_ROLES.ADMIN].email, password }),
    });
    assert.equal(loginRes.status, 200);
    const adminToken = (await loginRes.json()).data.token;

    for (const role of [USER_ROLES.EMPLOYEE, USER_ROLES.ENGINEER, USER_ROLES.ADMIN]) {
      const target = users[role];

      const deactRes = await fetch(`${BASE_URL}/users/${target._id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ isActive: false }),
      });
      assert.equal(deactRes.status, 403, `Deactivate ${target.email} must return 403`);

      const nextRole = role === USER_ROLES.ADMIN ? USER_ROLES.EMPLOYEE : USER_ROLES.ADMIN;
      const roleRes = await fetch(`${BASE_URL}/users/${target._id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ role: nextRole }),
      });
      assert.equal(roleRes.status, 403, `Role change ${target.email} must return 403`);

      const delRes = await fetch(`${BASE_URL}/users/${target._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      assert.equal(delRes.status, 404, `DELETE /api/users/:id must not be exposed (404)`);

      const stillExists = await User.findById(target._id);
      assert.ok(stillExists && stillExists.isActive === true && stillExists.role === role);
    }
    console.log('PASS 2: HTTP deactivation (403), role change (403), and DELETE (404) verified for all 3 demo accounts');
    console.log('\nALL DEMO MODE PROTECTION TESTS PASSED.');
  } finally {
    if (serverProc && !serverProc.killed) {
      serverProc.kill('SIGTERM');
    }
    if (createdUserIds.length > 0 && mongoose.connection.readyState === 1) {
      await User.deleteMany({ _id: { $in: createdUserIds } });
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
};

runTests().catch((err) => {
  console.error('DEMO MODE TEST FAILURE:', err);
  process.exit(1);
});
