import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User, { USER_ROLES } from '../src/models/User.js';

dotenv.config();

const PORT = Number(process.env.TEST_PORT || 5055);
const RATE_TEST_PORT = Number(process.env.RATE_TEST_PORT || 5056);

const getBaseUrl = (port = PORT) => `http://localhost:${port}/api`;

const waitForServer = async (port = PORT, timeoutMs = 15000) => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${getBaseUrl(port)}/health`);
      if (res.ok) return;
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Server on port ${port} did not become ready within timeout.`);
};

const startServerProcess = (port = PORT, extraEnv = {}) =>
  spawn('node', ['src/server.js'], {
    env: { ...process.env, PORT: String(port), ...extraEnv },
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

const request = async (path, options = {}, port = PORT) => {
  const res = await fetch(`${getBaseUrl(port)}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json();
  return { status: res.status, headers: res.headers, body };
};

const extractCookiePair = (setCookieValues, cookieName) => {
  for (const header of setCookieValues) {
    const match = header.match(new RegExp(`^${cookieName}=([^;]+)`));
    if (match) return `${cookieName}=${match[1]}`;
  }
  return null;
};

const getSetCookies = (headers) => {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  const single = headers.get('set-cookie');
  return single ? [single] : [];
};

const runTests = async () => {
  const runId = Date.now();
  const employeeEmail = `emp_${runId}@opsdesk.test`;
  const adminAttemptEmail = `escalate_${runId}@opsdesk.test`;
  const adminEmail = `admin_${runId}@opsdesk.test`;
  const inactiveEmail = `inactive_${runId}@opsdesk.test`;
  const strongPassword = 'TestUser@2026';

  let serverProc = null;
  let rateServerProc = null;

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    await User.create([
      {
        name: 'Test Admin',
        email: adminEmail,
        password: strongPassword,
        role: USER_ROLES.ADMIN,
        isActive: true,
      },
      {
        name: 'Inactive User',
        email: inactiveEmail,
        password: strongPassword,
        role: USER_ROLES.EMPLOYEE,
        isActive: false,
      },
    ]);
    await mongoose.disconnect();

    serverProc = startServerProcess(PORT);
    await waitForServer(PORT);

    // Fetch CSRF token for browser-like cookie requests
    const csrfRes = await request('/auth/csrf-token');
    assert.equal(csrfRes.status, 200);
    const csrfToken = csrfRes.body.data.csrfToken;
    const csrfCookie = extractCookiePair(getSetCookies(csrfRes.headers), process.env.CSRF_COOKIE_NAME || 'opsdesk_csrf');
    assert.ok(csrfToken && csrfCookie, 'Expected CSRF token and cookie');

    // 1. Employee registration (using CSRF cookie + header, simulating browser)
    const regRes = await request('/auth/register', {
      method: 'POST',
      headers: {
        Cookie: csrfCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        name: 'Test Employee',
        email: employeeEmail,
        password: strongPassword,
      }),
    });
    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.success, true);
    assert.equal(regRes.body.data.user.role, 'EMPLOYEE');
    assert.equal(regRes.body.data.user.password, undefined);
    const regSetCookies = getSetCookies(regRes.headers);
    assert.ok(regSetCookies.some((c) => c.includes('HttpOnly')), 'Expected HttpOnly auth cookie');
    console.log('PASS 1: Employee registration');

    // 2. Duplicate registration rejection
    const dupRes = await request('/auth/register', {
      method: 'POST',
      headers: {
        Cookie: csrfCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        name: 'Duplicate Employee',
        email: employeeEmail,
        password: strongPassword,
      }),
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.success, false);
    console.log('PASS 2: Duplicate registration rejection');

    // 3. Successful login (captures HttpOnly auth cookie + Bearer token)
    const loginRes = await request('/auth/login', {
      method: 'POST',
      headers: {
        Cookie: csrfCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ email: employeeEmail, password: strongPassword }),
    });
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.body.success, true);
    const empToken = loginRes.body.data.token;
    const empAuthCookie = extractCookiePair(
      getSetCookies(loginRes.headers),
      process.env.COOKIE_NAME || 'opsdesk_token'
    );
    assert.ok(empToken && empAuthCookie);
    console.log('PASS 3: Successful login');

    // 4. Incorrect password rejection
    const badLoginRes = await request('/auth/login', {
      method: 'POST',
      headers: {
        Cookie: csrfCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ email: employeeEmail, password: 'WrongPassword@1' }),
    });
    assert.equal(badLoginRes.status, 401);
    assert.equal(badLoginRes.body.success, false);
    console.log('PASS 4: Incorrect password rejection');

    // 5. GET /api/auth/me with valid Bearer token & case-insensitive Bearer
    const meRes = await request('/auth/me', {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    assert.equal(meRes.status, 200);
    assert.equal(meRes.body.data.user.email, employeeEmail);
    assert.equal(meRes.body.data.user.password, undefined);

    const meLowerBearer = await request('/auth/me', {
      headers: { Authorization: `bearer ${empToken}` },
    });
    assert.equal(meLowerBearer.status, 200);
    console.log('PASS 5: GET /api/auth/me with valid Bearer token');

    // 5b. Cookie-based authentication (without Authorization header)
    const cookieMeRes = await request('/auth/me', {
      headers: { Cookie: empAuthCookie },
    });
    assert.equal(cookieMeRes.status, 200);
    assert.equal(cookieMeRes.body.data.user.email, employeeEmail);
    console.log('PASS 5b: Cookie-based authentication');

    // 5c. Bearer token precedence over stale/invalid cookie
    const precedenceRes = await request('/auth/me', {
      headers: {
        Cookie: `${process.env.COOKIE_NAME || 'opsdesk_token'}=invalid.stale.cookie`,
        Authorization: `Bearer ${empToken}`,
      },
    });
    assert.equal(precedenceRes.status, 200);
    assert.equal(precedenceRes.body.data.user.email, employeeEmail);
    console.log('PASS 5c: Valid Bearer token takes precedence over stale cookie');

    // 6. GET /api/auth/me without token
    const noTokenRes = await request('/auth/me');
    assert.equal(noTokenRes.status, 401);
    console.log('PASS 6: GET /api/auth/me without token');

    // 7. Expired or invalid token rejection
    const invalidTokenRes = await request('/auth/me', {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(invalidTokenRes.status, 401);

    const expiredToken = jwt.sign(
      { id: meRes.body.data.user._id, role: 'EMPLOYEE' },
      process.env.JWT_SECRET,
      { algorithm: 'HS256', expiresIn: -10 }
    );
    const expiredRes = await request('/auth/me', {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredRes.status, 401);
    assert.match(expiredRes.body.message, /expired/i);
    console.log('PASS 7: Expired and invalid token rejection');

    // 8. Employee registration attempting to create ADMIN
    const escalateRes = await request('/auth/register', {
      method: 'POST',
      headers: {
        Cookie: csrfCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({
        name: 'Privilege Attempt',
        email: adminAttemptEmail,
        password: strongPassword,
        role: 'ADMIN',
      }),
    });
    assert.equal(escalateRes.status, 201);
    assert.equal(escalateRes.body.data.user.role, 'EMPLOYEE');
    console.log('PASS 8: Public registration ignores ADMIN role and enforces EMPLOYEE');

    // 9. Role-based authorization (EMPLOYEE 403, ADMIN 200)
    const empUsersRes = await request('/users', {
      headers: { Cookie: empAuthCookie },
    });
    assert.equal(empUsersRes.status, 403);

    const adminLoginRes = await request('/auth/login', {
      method: 'POST',
      headers: {
        Cookie: csrfCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ email: adminEmail, password: strongPassword }),
    });
    assert.equal(adminLoginRes.status, 200);
    const adminToken = adminLoginRes.body.data.token;

    const adminUsersRes = await request('/users', {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminUsersRes.status, 200);
    assert.ok(Array.isArray(adminUsersRes.body.data.users));
    console.log('PASS 9: Role-based authorization (EMPLOYEE 403, ADMIN 200)');

    // 11. CSRF protection tests (missing, invalid, valid + logout cookie clearing)
    const missingCsrfRes = await request('/auth/logout', {
      method: 'POST',
      headers: { Cookie: empAuthCookie },
    });
    assert.equal(missingCsrfRes.status, 403);
    console.log('PASS 11a: Missing CSRF token rejected (403)');

    const invalidCsrfRes = await request('/auth/logout', {
      method: 'POST',
      headers: {
        Cookie: `${empAuthCookie}; ${csrfCookie}`,
        'X-CSRF-Token': 'tampered.csrf.token',
      },
    });
    assert.equal(invalidCsrfRes.status, 403);
    console.log('PASS 11b: Invalid CSRF token rejected (403)');

    const validLogoutRes = await request('/auth/logout', {
      method: 'POST',
      headers: {
        Cookie: `${empAuthCookie}; ${csrfCookie}`,
        'X-CSRF-Token': csrfToken,
      },
    });
    assert.equal(validLogoutRes.status, 200);
    const logoutCookies = getSetCookies(validLogoutRes.headers);
    const clearedAuthCookie = logoutCookies.find((c) =>
      c.startsWith(`${process.env.COOKIE_NAME || 'opsdesk_token'}=;`)
    );
    assert.ok(clearedAuthCookie, 'Expected auth cookie to be cleared on logout');
    console.log('PASS 11c: Valid CSRF token accepted & logout cleared auth cookie');

    // 12. Inactive user rejection
    const inactiveLoginRes = await request('/auth/login', {
      method: 'POST',
      headers: {
        Cookie: csrfCookie,
        'X-CSRF-Token': csrfToken,
      },
      body: JSON.stringify({ email: inactiveEmail, password: strongPassword }),
    });
    assert.equal(inactiveLoginRes.status, 403);
    console.log('PASS 12: Inactive user rejected (403)');

    // 13. CORS origin handling
    const allowedOriginRes = await request('/health', {
      headers: { Origin: 'http://localhost:5173' },
    });
    assert.equal(allowedOriginRes.status, 200);
    assert.equal(allowedOriginRes.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(allowedOriginRes.headers.get('access-control-allow-credentials'), 'true');

    const blockedOriginRes = await request('/health', {
      headers: { Origin: 'https://malicious.example.com' },
    });
    assert.equal(blockedOriginRes.status, 403);
    assert.equal(blockedOriginRes.headers.get('access-control-allow-origin'), null);
    console.log('PASS 13: CORS origin allowlist & rejection verified');

    // 10. Database persistence after server restart
    await stopServerProcess(serverProc);
    serverProc = startServerProcess(PORT);
    await waitForServer(PORT);

    const postRestartMe = await request('/auth/me', {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    assert.equal(postRestartMe.status, 200);
    assert.equal(postRestartMe.body.data.user.email, employeeEmail);
    console.log('PASS 10: Database persistence after server restart');

    // 14. Login & Registration rate limiting (429) on dedicated low-threshold server
    rateServerProc = startServerProcess(RATE_TEST_PORT, {
      LOGIN_RATE_LIMIT_MAX: '2',
      REGISTER_RATE_LIMIT_MAX: '2',
    });
    await waitForServer(RATE_TEST_PORT);

    const rateCsrfRes = await request('/auth/csrf-token', {}, RATE_TEST_PORT);
    const rateCsrfToken = rateCsrfRes.body.data.csrfToken;
    const rateCsrfCookie = extractCookiePair(
      getSetCookies(rateCsrfRes.headers),
      process.env.CSRF_COOKIE_NAME || 'opsdesk_csrf'
    );

    for (let i = 0; i < 2; i += 1) {
      await request(
        '/auth/login',
        {
          method: 'POST',
          headers: { Cookie: rateCsrfCookie, 'X-CSRF-Token': rateCsrfToken },
          body: JSON.stringify({ email: employeeEmail, password: 'WrongPassword@1' }),
        },
        RATE_TEST_PORT
      );
    }
    const loginRateLimited = await request(
      '/auth/login',
      {
        method: 'POST',
        headers: { Cookie: rateCsrfCookie, 'X-CSRF-Token': rateCsrfToken },
        body: JSON.stringify({ email: employeeEmail, password: 'WrongPassword@1' }),
      },
      RATE_TEST_PORT
    );
    assert.equal(loginRateLimited.status, 429);
    console.log('PASS 14a: Login rate limiting (429)');

    for (let i = 0; i < 2; i += 1) {
      await request(
        '/auth/register',
        {
          method: 'POST',
          headers: { Cookie: rateCsrfCookie, 'X-CSRF-Token': rateCsrfToken },
          body: JSON.stringify({ name: 'Bad', email: 'not-an-email', password: '123' }),
        },
        RATE_TEST_PORT
      );
    }
    const regRateLimited = await request(
      '/auth/register',
      {
        method: 'POST',
        headers: { Cookie: rateCsrfCookie, 'X-CSRF-Token': rateCsrfToken },
        body: JSON.stringify({ name: 'Bad', email: 'not-an-email', password: '123' }),
      },
      RATE_TEST_PORT
    );
    assert.equal(regRateLimited.status, 429);
    console.log('PASS 14b: Registration rate limiting (429)');

    console.log('\nALL PHASE 2 SECURITY & AUTHENTICATION TESTS PASSED.');
  } finally {
    await stopServerProcess(serverProc);
    await stopServerProcess(rateServerProc);
    if (process.env.MONGODB_URI) {
      try {
        await mongoose.connect(process.env.MONGODB_URI);
        await User.deleteMany({
          email: { $in: [employeeEmail, adminAttemptEmail, adminEmail, inactiveEmail] },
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
