// backend/scripts/verify-account-lifecycle-staging.mjs
// Verification of Account Provisioning and Lifecycle Implementation Addendum on Remote Cloudflare Staging
// Target Worker: https://electoral-results-v2-staging.hassankabeer8935.workers.dev
// Cloudflare Account 1: 47716e9c26df83f7d7669ff79d09608e (hassankabeer8935@gmail.com)
// Staging D1: 2cb4a156-e44c-418e-86bc-b80516e4dbcb
// Staging KV: 579c7e37d9404708bf3cfb3de93c0321
// Protected Production D1: ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 (Untouched)

import crypto from 'node:crypto';

const BASE_URL =
  process.env.STAGING_BASE_URL ||
  'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';

async function runVerification() {
  console.log(`\n================================================================`);
  console.log(`ACCOUNT PROVISIONING & LIFECYCLE REMOTE STAGING AUDIT`);
  console.log(`Target: ${BASE_URL}`);
  console.log(`Cloudflare Account 1: 47716e9c26df83f7d7669ff79d09608e`);
  console.log(`Staging D1 ID: 2cb4a156-e44c-418e-86bc-b80516e4dbcb`);
  console.log(`Staging KV: 579c7e37d9404708bf3cfb3de93c0321`);
  console.log(`Protected Production D1: ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 (READ-ONLY)`);
  console.log(`================================================================\n`);

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      process.stdout.write(`TEST: ${name}... `);
      await fn();
      console.log(`✅ PASSED`);
      passed++;
    } catch (err) {
      console.log(`❌ FAILED: ${err.message}`);
      failed++;
    }
  }

  const SUPER_ADMIN = { loginId: 'admin.super', password: 'SuperAdmin@2027!' };
  let superAdminToken = '';
  let testUserId = '';
  let testLoginId = `eo.lifecycle.${Date.now().toString(36)}`;
  let temporaryPassword = '';
  let newPassword = 'ChangedPassword@2027!';
  let testUserToken = '';

  // 1. Policy Enforcement: Public registration forbidden
  await test('Public registration endpoint returns 403 PUBLIC_REGISTRATION_FORBIDDEN', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'rogue.user',
        password: 'Password123!',
        fullName: 'Rogue User',
        email: 'rogue@example.com',
      }),
    });
    const body = await res.json();
    if (res.status !== 403 || body.error?.code !== 'PUBLIC_REGISTRATION_FORBIDDEN') {
      throw new Error(`Expected 403 PUBLIC_REGISTRATION_FORBIDDEN, got ${res.status}: ${JSON.stringify(body)}`);
    }
  });

  // 2. Policy Enforcement: Public password reset forbidden
  await test('Public password reset endpoint returns 403 PUBLIC_PASSWORD_RESET_FORBIDDEN', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'admin.super@inecnigeria.org' }),
    });
    const body = await res.json();
    if (res.status !== 403 || body.error?.code !== 'PUBLIC_PASSWORD_RESET_FORBIDDEN') {
      throw new Error(`Expected 403 PUBLIC_PASSWORD_RESET_FORBIDDEN, got ${res.status}: ${JSON.stringify(body)}`);
    }
  });

  // 3. Super Admin Authentication
  await test('Super Admin can authenticate against remote staging', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(SUPER_ADMIN),
    });
    const body = await res.json();
    if (!res.ok || !body.data?.token) {
      throw new Error(`Super admin login failed (${res.status}): ${JSON.stringify(body)}`);
    }
    superAdminToken = body.data.token;
  });

  // 4. Role Hierarchy: Cannot provision SUPER_ADMIN
  await test('Attempt to provision SUPER_ADMIN via API is forbidden (Vertical Privilege Escalation Denied)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        loginId: `super.${Date.now()}`,
        fullName: 'Second Super Admin',
        email: 'secondsuper@inecnigeria.org',
        role: 'SUPER_ADMIN',
      }),
    });
    const body = await res.json();
    if (res.status !== 403) {
      throw new Error(`Expected 403 on SUPER_ADMIN provisioning, got ${res.status}: ${JSON.stringify(body)}`);
    }
  });

  // 5. User Provisioning with auto-generated temporary password
  await test('Administrator provisions ELECTION_OFFICER with auto-generated temporary password and mustChangePassword=1', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        loginId: testLoginId,
        fullName: 'Lifecycle Staging Officer',
        email: `${testLoginId}@inecnigeria.org`,
        phone: '+2348039998877',
        role: 'ELECTION_OFFICER',
        stateCode: 'FC',
        lgaCode: 'FC-01',
        wardCode: 'FC-01-01',
        pollingUnitCode: 'FC-01-01-001',
      }),
    });
    const body = await res.json();
    if (res.status !== 201 || !body.data?.temporaryPassword) {
      throw new Error(`User provisioning failed (${res.status}): ${JSON.stringify(body)}`);
    }
    testUserId = body.data.id || body.data.user?.id;
    temporaryPassword = body.data.temporaryPassword;
    const mustChange = body.data.mustChangePassword ?? body.data.user?.mustChangePassword;
    if (mustChange !== 1 && mustChange !== true) {
      throw new Error(`Expected mustChangePassword=1/true, got ${mustChange}`);
    }
  });

  // 6. User listing and scoped search
  await test('User search and status filter returns newly provisioned user', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/users?search=${encodeURIComponent(testLoginId)}&status=active`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const body = await res.json();
    const userList = Array.isArray(body.data) ? body.data : (body.data?.users || []);
    if (!res.ok || !userList.some(u => u.loginId === testLoginId)) {
      throw new Error(`User search failed: ${JSON.stringify(body)}`);
    }
  });

  // 7. Login with Temporary Password
  await test('Newly provisioned user logs in with temporary password (mustChangePassword flag verified)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: testLoginId, password: temporaryPassword }),
    });
    const body = await res.json();
    if (!res.ok || !body.data?.token) {
      throw new Error(`Login with temporary password failed (${res.status}): ${JSON.stringify(body)}`);
    }
    testUserToken = body.data.token;
    if (!body.data.user?.mustChangePassword) {
      throw new Error(`Expected mustChangePassword=true in login payload`);
    }
  });

  // 8. Mandatory Password Rotation
  await test('User changes password on first login via POST /api/v2/auth/change-password', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/auth/change-password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${testUserToken}`,
      },
      body: JSON.stringify({
        currentPassword: temporaryPassword,
        newPassword: newPassword,
      }),
    });
    const body = await res.json();
    if (!res.ok || !body.success) {
      throw new Error(`Password change failed (${res.status}): ${JSON.stringify(body)}`);
    }

    // Verify subsequent login with new password
    const loginRes = await fetch(`${BASE_URL}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: testLoginId, password: newPassword }),
    });
    const loginBody = await loginRes.json();
    if (!loginRes.ok || !loginBody.data?.token) {
      throw new Error(`Login with rotated password failed: ${JSON.stringify(loginBody)}`);
    }
    if (loginBody.data.user?.mustChangePassword) {
      throw new Error(`mustChangePassword should now be false/0 after rotation`);
    }
    testUserToken = loginBody.data.token;
  });

  // 9. Account Suspension & Immediate Invalidation
  await test('Super Admin suspends account; active session is immediately revoked across D1 and KV', async () => {
    const patchRes = await fetch(`${BASE_URL}/api/v2/admin/users/${testUserId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({ status: 'suspended', reason: 'Staging verification test' }),
    });
    const patchBody = await patchRes.json();
    if (!patchRes.ok || !patchBody.success) {
      throw new Error(`Status update to suspended failed: ${JSON.stringify(patchBody)}`);
    }

    // Immediate check with old token
    const testCall = await fetch(`${BASE_URL}/api/v2/auth/me`, {
      headers: { Authorization: `Bearer ${testUserToken}` },
    });
    if (testCall.status !== 401 && testCall.status !== 403) {
      throw new Error(`Expected 401 or 403 after suspension, got ${testCall.status}`);
    }

    // Attempting login with suspended credentials
    const loginCall = await fetch(`${BASE_URL}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: testLoginId, password: newPassword }),
    });
    const loginBody = await loginCall.json();
    if (loginCall.status !== 403 || loginBody.error?.code !== 'ACCOUNT_SUSPENDED') {
      throw new Error(`Expected 403 ACCOUNT_SUSPENDED, got ${loginCall.status}: ${JSON.stringify(loginBody)}`);
    }
  });

  // 10. Account Reactivation
  await test('Super Admin reactivates account; user is able to log back in', async () => {
    const patchRes = await fetch(`${BASE_URL}/api/v2/admin/users/${testUserId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({ status: 'active', reason: 'Reactivation verification' }),
    });
    const patchBody = await patchRes.json();
    if (!patchRes.ok || !patchBody.success) {
      throw new Error(`Status update to active failed: ${JSON.stringify(patchBody)}`);
    }

    const loginRes = await fetch(`${BASE_URL}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: testLoginId, password: newPassword }),
    });
    const loginBody = await loginRes.json();
    if (!loginRes.ok || !loginBody.data?.token) {
      throw new Error(`Login after reactivation failed: ${JSON.stringify(loginBody)}`);
    }
    testUserToken = loginBody.data.token;
  });

  // 11. Admin Password Reset
  await test('Super Admin resets user password; generates new temporary password and invalidates sessions', async () => {
    const resetRes = await fetch(`${BASE_URL}/api/v2/admin/users/${testUserId}/reset-password`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const resetBody = await resetRes.json();
    if (!resetRes.ok || !resetBody.data?.temporaryPassword) {
      throw new Error(`Admin password reset failed: ${JSON.stringify(resetBody)}`);
    }
    const newTempPassword = resetBody.data.temporaryPassword;

    // Previous session token must be revoked
    const checkOldSession = await fetch(`${BASE_URL}/api/v2/auth/me`, {
      headers: { Authorization: `Bearer ${testUserToken}` },
    });
    if (checkOldSession.status !== 401) {
      throw new Error(`Expected old session to be revoked (401), got ${checkOldSession.status}`);
    }

    // Login with new temporary password
    const loginWithTemp = await fetch(`${BASE_URL}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: testLoginId, password: newTempPassword }),
    });
    const tempLoginBody = await loginWithTemp.json();
    if (!loginWithTemp.ok || !tempLoginBody.data?.token) {
      throw new Error(`Login with new temporary password failed: ${JSON.stringify(tempLoginBody)}`);
    }
    testUserToken = tempLoginBody.data.token;
  });

  // 12. Admin Session Revocation
  await test('Super Admin revokes user sessions via POST /api/v2/admin/users/:id/sessions/revoke', async () => {
    const revokeRes = await fetch(`${BASE_URL}/api/v2/admin/users/${testUserId}/sessions/revoke`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const revokeBody = await revokeRes.json();
    if (!revokeRes.ok || !revokeBody.success) {
      throw new Error(`Session revocation failed: ${JSON.stringify(revokeBody)}`);
    }

    const checkRevoked = await fetch(`${BASE_URL}/api/v2/auth/me`, {
      headers: { Authorization: `Bearer ${testUserToken}` },
    });
    if (checkRevoked.status !== 401) {
      throw new Error(`Expected session to be invalid (401), got ${checkRevoked.status}`);
    }
  });

  // 13. Audit Trail Verification
  await test('Audit logs record USER_PROVISIONED, ACCOUNT_SUSPENDED, ACCOUNT_REACTIVATED, PASSWORD_RESET_ADMIN, USER_SESSIONS_REVOKED', async () => {
    const auditRes = await fetch(`${BASE_URL}/api/v2/admin/audit-logs?entityType=user&limit=100`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const auditBody = await auditRes.json();
    if (!auditRes.ok || !auditBody.data) {
      throw new Error(`Audit query failed: ${JSON.stringify(auditBody)}`);
    }
    const events = (auditBody.data.logs || auditBody.data || []).map(l => l.action);
    const expectedEvents = ['USER_PROVISIONED', 'ACCOUNT_SUSPENDED', 'ACCOUNT_REACTIVATED', 'PASSWORD_RESET_ADMIN', 'USER_SESSIONS_REVOKED'];
    for (const exp of expectedEvents) {
      if (!events.includes(exp)) {
        throw new Error(`Missing expected audit event ${exp} in audit logs: ${events.join(', ')}`);
      }
    }
  });

  console.log(`\n================================================================`);
  console.log(`STAGING LIFECYCLE AUDIT SUMMARY`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runVerification().catch(err => {
  console.error('Fatal staging verification error:', err);
  process.exit(1);
});
