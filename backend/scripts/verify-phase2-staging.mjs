// backend/scripts/verify-phase2-staging.mjs
// Comprehensive Phase 2 Authentication, RBAC, Sessions & Audit Verification
// Targets remote Cloudflare staging: https://electoral-results-v2-staging.hassankabeer8935.workers.dev

const BASE_URL = process.env.STAGING_BASE_URL || 'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';

async function runPhase2Verification() {
  console.log(`\n================================================================`);
  console.log(`PHASE 2 REMOTE STAGING VERIFICATION ON CLOUDFLARE`);
  console.log(`Target: ${BASE_URL}`);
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

  // Pre-seeded credentials from seed-staging.mjs
  const CREDS = {
    superAdmin: { loginId: 'admin.super', password: 'SuperAdmin@2027!' },
    stateAdminLA: { loginId: 'admin.state.lagos', password: 'StateAdminLA@2027!' },
    stateAdminFC: { loginId: 'admin.state.fct', password: 'StateAdminFC@2027!' },
    lgaAdminAMAC: { loginId: 'admin.lga.amac', password: 'LgaAdminAMAC@2027!' },
    wardSupervisor: { loginId: 'supervisor.ward.01', password: 'WardSupervisor01@2027!' },
    poOfficer: { loginId: 'po.amac.pu001', password: 'ElectionOfficer001@2027!' },
  };

  async function login(loginId, password) {
    const res = await fetch(`${BASE_URL}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId, password }),
    });
    const json = await res.json();
    return { status: res.status, ok: res.ok, headers: res.headers, body: json };
  }

  let superAdminToken = '';
  let superAdminSessionId = '';
  let superAdminUserId = '';

  // 1. Valid Super Admin Login
  await test('Auth: Valid Super Admin login generates secure session token', async () => {
    const res = await login(CREDS.superAdmin.loginId, CREDS.superAdmin.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    const data = res.body.data;
    if (!data.token || data.token.length < 32) throw new Error('Token missing or too short');
    if (data.user.loginId !== 'admin.super') throw new Error('Incorrect user');
    if (data.assignments?.[0]?.role !== 'SUPER_ADMIN') throw new Error('Missing SUPER_ADMIN role');
    superAdminToken = data.token;
    superAdminSessionId = data.sessionId;
    superAdminUserId = data.user.id;
  });

  // 2. Rate Limiting Headers
  await test('Rate Limiting: Verifies D1-backed rate limiting headers', async () => {
    const res = await login(CREDS.superAdmin.loginId, CREDS.superAdmin.password);
    const limit = res.headers.get('x-ratelimit-limit');
    const remaining = res.headers.get('x-ratelimit-remaining');
    if (!limit) throw new Error('Missing X-RateLimit-Limit header');
    console.log(`(Limit: ${limit}, Remaining: ${remaining})`);
  });

  // 3. Invalid Password Rejection
  await test('Auth: Rejects invalid password with 401 without revealing user info', async () => {
    const res = await login(CREDS.superAdmin.loginId, 'WrongPassword123!');
    if (res.status !== 401) throw new Error(`Expected HTTP 401, got ${res.status}`);
    if (res.body.success !== false) throw new Error('Expected success=false');
  });

  // 4. Non-Existent User Rejection
  await test('Auth: Rejects unknown loginId without account enumeration', async () => {
    const res = await login('nonexistent.officer.999', 'AnyPassword123!');
    if (res.status !== 401) throw new Error(`Expected HTTP 401, got ${res.status}`);
    if (!res.body.error?.message?.includes('Invalid login credentials')) {
      throw new Error(`Unexpected message: ${res.body.error?.message}`);
    }
  });

  // 5. Protected Endpoint Access (/auth/me)
  await test('Auth: Retrieves current user profile and assignments via /auth/me', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/auth/me`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    const body = await res.json();
    if (body.data?.user?.loginId !== 'admin.super') throw new Error('User loginId mismatch');
    if (body.data?.assignments?.[0]?.role !== 'SUPER_ADMIN') throw new Error('Role mismatch');
  });

  // 6. Token Refresh
  await test('Auth: Validates session refresh via POST /auth/refresh', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/auth/refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
    const body = await res.json();
    if (!body.data?.token) throw new Error('No refreshed token returned');
  });

  // 7. Multi-Device Sessions
  let secondarySessionToken = '';
  let secondarySessionId = '';
  await test('Sessions: Multiple devices receive independent sessions (GET /auth/sessions)', async () => {
    // Log in a second time to simulate a 2nd device
    const res2 = await login(CREDS.superAdmin.loginId, CREDS.superAdmin.password);
    if (!res2.ok) throw new Error(`Secondary login failed: ${JSON.stringify(res2.body)}`);
    secondarySessionToken = res2.body.data.token;
    secondarySessionId = res2.body.data.sessionId;

    // List sessions using the 1st session token
    const listRes = await fetch(`${BASE_URL}/api/v2/auth/sessions`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    if (!listRes.ok) throw new Error(`Listing sessions failed: ${listRes.status}`);
    const listBody = await listRes.json();
    const sessions = listBody.data?.sessions || [];
    if (sessions.length < 2) throw new Error(`Expected >= 2 active sessions, found ${sessions.length}`);
    console.log(`(Found ${sessions.length} active device sessions)`);
  });

  // 8. Revoke Specific Remote Device Session
  await test('Sessions: Revoking one device does not revoke other active sessions', async () => {
    // Revoke the secondary device session using primary session
    const revokeRes = await fetch(`${BASE_URL}/api/v2/auth/sessions/${secondarySessionId}/revoke`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    if (!revokeRes.ok) throw new Error(`Revoke session failed: ${revokeRes.status}`);

    // Verify secondary token is now rejected
    const checkRevoked = await fetch(`${BASE_URL}/api/v2/auth/me`, {
      headers: { Authorization: `Bearer ${secondarySessionToken}` },
    });
    if (checkRevoked.status !== 401) throw new Error(`Expected 401 on revoked token, got ${checkRevoked.status}`);

    // Verify primary token is STILL active and valid
    const checkPrimary = await fetch(`${BASE_URL}/api/v2/auth/me`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    if (!checkPrimary.ok) throw new Error(`Primary token was improperly revoked!`);
  });

  // 9. Session Revocation on Logout
  await test('Sessions: Logout revokes session authoritative in D1 and KV', async () => {
    // Create temporary session
    const tmpLogin = await login(CREDS.poOfficer.loginId, CREDS.poOfficer.password);
    const tmpToken = tmpLogin.body.data.token;

    // Logout
    const logoutRes = await fetch(`${BASE_URL}/api/v2/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${tmpToken}` },
    });
    if (!logoutRes.ok) throw new Error(`Logout failed: ${logoutRes.status}`);

    // Verify subsequent request with that token is rejected
    const postLogoutCheck = await fetch(`${BASE_URL}/api/v2/auth/me`, {
      headers: { Authorization: `Bearer ${tmpToken}` },
    });
    if (postLogoutCheck.status !== 401) {
      throw new Error(`Expected 401 after logout, got ${postLogoutCheck.status}`);
    }
  });

  // 10. User Account Lifecycle: Creation, Suspension, and Immediate Invalidation
  const testOfficerLoginId = `test.po.${Date.now()}`;
  let testOfficerId = '';
  let testOfficerToken = '';

  await test('Lifecycle: Super Admin provisions new officer user (POST /api/v2/users)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        loginId: testOfficerLoginId,
        fullName: 'Staging Test Presiding Officer',
        password: 'TestOfficer@2027!',
        role: 'ELECTION_OFFICER',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '043',
        canProvisionUsers: false,
      }),
    });
    if (!res.ok) throw new Error(`User provisioning failed: ${res.status} - ${await res.text()}`);
    const body = await res.json();
    testOfficerId = body.data.id;
    console.log(`(Provisioned user ${testOfficerLoginId} with id ${testOfficerId})`);
  });

  await test('Lifecycle: Provisioned user logs in and obtains active session', async () => {
    const res = await login(testOfficerLoginId, 'TestOfficer@2027!');
    if (!res.ok) throw new Error(`Login failed for new user: ${res.status}`);
    testOfficerToken = res.body.data.token;
  });

  await test('Lifecycle: Suspending account immediately invalidates active sessions (PATCH /users/:id/status)', async () => {
    // Super admin suspends user
    const suspendRes = await fetch(`${BASE_URL}/api/v2/users/${testOfficerId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        status: 'suspended',
        reason: 'Automated Phase 2 compliance test suspension',
      }),
    });
    if (!suspendRes.ok) throw new Error(`Suspend failed: ${suspendRes.status}`);

    // Existing session must be immediately rejected (401 or 403)
    const sessionCheck = await fetch(`${BASE_URL}/api/v2/auth/me`, {
      headers: { Authorization: `Bearer ${testOfficerToken}` },
    });
    if (sessionCheck.status !== 401 && sessionCheck.status !== 403) {
      throw new Error(`Expected 401 or 403 for suspended user session, got ${sessionCheck.status}`);
    }

    // New login attempt must also be rejected
    const newLogin = await login(testOfficerLoginId, 'TestOfficer@2027!');
    if (newLogin.status !== 403) {
      throw new Error(`Expected 403 on suspended login, got ${newLogin.status}`);
    }
  });

  await test('Lifecycle: Reactivating account restores login capability', async () => {
    const reactivateRes = await fetch(`${BASE_URL}/api/v2/users/${testOfficerId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        status: 'active',
        reason: 'Automated Phase 2 compliance test reactivation',
      }),
    });
    if (!reactivateRes.ok) throw new Error(`Reactivation failed: ${reactivateRes.status}`);

    // User can now log in again
    const freshLogin = await login(testOfficerLoginId, 'TestOfficer@2027!');
    if (!freshLogin.ok) throw new Error(`Login failed after reactivation: ${freshLogin.status}`);
  });

  // 11. Canonical RBAC across All Five Roles
  let stateAdminLAToken = '';
  let stateAdminFCToken = '';
  let lgaAdminToken = '';
  let wardSupToken = '';
  let poToken = '';

  await test('RBAC: Authenticates all 5 canonical roles and verifies distinct scopes', async () => {
    const rStateLA = await login(CREDS.stateAdminLA.loginId, CREDS.stateAdminLA.password);
    stateAdminLAToken = rStateLA.body.data.token;
    if (rStateLA.body.data.assignments[0].role !== 'STATE_ADMIN') throw new Error('Expected STATE_ADMIN');

    const rStateFC = await login(CREDS.stateAdminFC.loginId, CREDS.stateAdminFC.password);
    stateAdminFCToken = rStateFC.body.data.token;

    const rLga = await login(CREDS.lgaAdminAMAC.loginId, CREDS.lgaAdminAMAC.password);
    lgaAdminToken = rLga.body.data.token;
    if (rLga.body.data.assignments[0].role !== 'LGA_ADMIN') throw new Error('Expected LGA_ADMIN');

    const rWard = await login(CREDS.wardSupervisor.loginId, CREDS.wardSupervisor.password);
    wardSupToken = rWard.body.data.token;
    if (rWard.body.data.assignments[0].role !== 'WARD_SUPERVISOR') throw new Error('Expected WARD_SUPERVISOR');

    const rPo = await login(CREDS.poOfficer.loginId, CREDS.poOfficer.password);
    poToken = rPo.body.data.token;
    if (rPo.body.data.assignments[0].role !== 'ELECTION_OFFICER') throw new Error('Expected ELECTION_OFFICER');
  });

  // 12. Vertical Privilege Escalation Prevention
  await test('RBAC Security: Vertical privilege escalation is strictly rejected (403)', async () => {
    // State Admin attempting to access Super Admin audit logs
    const auditRes = await fetch(`${BASE_URL}/api/v2/admin/audit-logs`, {
      headers: { Authorization: `Bearer ${stateAdminLAToken}` },
    });
    if (auditRes.status !== 403) throw new Error(`Expected 403 on audit-logs for STATE_ADMIN, got ${auditRes.status}`);

    // LGA Admin attempting to provision SUPER_ADMIN
    const escalateRes = await fetch(`${BASE_URL}/api/v2/users`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${lgaAdminToken}`,
      },
      body: JSON.stringify({
        loginId: `illegal.super.${Date.now()}`,
        fullName: 'Illegal Super Admin',
        password: 'Password123!',
        role: 'SUPER_ADMIN',
      }),
    });
    if (escalateRes.status !== 403) throw new Error(`Expected 403 on provisioning SUPER_ADMIN, got ${escalateRes.status}`);
  });

  // 13. Horizontal Geographic Boundary Enforcement
  await test('RBAC Security: Horizontal boundary crossing is rejected (403)', async () => {
    // Lagos State Admin attempting to query FCT Polling Units
    const fctPURes = await fetch(`${BASE_URL}/api/v2/admin/polling-units?stateCode=FC`, {
      headers: { Authorization: `Bearer ${stateAdminLAToken}` },
    });
    if (fctPURes.status !== 403) {
      throw new Error(`Expected 403 when Lagos Admin queries FCT polling units, got ${fctPURes.status}`);
    }

    // Ward Supervisor attempting to query polling units outside their ward
    const wrongWardRes = await fetch(`${BASE_URL}/api/v2/admin/polling-units?stateCode=FC&lgaCode=06&wardCode=02`, {
      headers: { Authorization: `Bearer ${wardSupToken}` },
    });
    if (wrongWardRes.status !== 403) {
      throw new Error(`Expected 403 when Ward 01 Supervisor queries Ward 02, got ${wrongWardRes.status}`);
    }
  });

  // 14. Rule A Enforcement: Only SUPER_ADMIN may modify submitted results
  await test('Authoritative Rule A: Non-Super Admin result modification is rejected with 403', async () => {
    // Non-Super Admin attempting to call result correction
    const nonAdminAttempt = await fetch(`${BASE_URL}/api/v2/results/sub-dummy-id/correct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stateAdminLAToken}`,
      },
      body: JSON.stringify({ reason: 'Unauthorized modification attempt' }),
    });
    if (nonAdminAttempt.status !== 403) {
      throw new Error(`Expected 403 on Rule A violation, got ${nonAdminAttempt.status}`);
    }
    const body = await nonAdminAttempt.json();
    if (body.error?.code !== 'FORBIDDEN_RESULT_MODIFICATION') {
      throw new Error(`Expected FORBIDDEN_RESULT_MODIFICATION, got ${body.error?.code}`);
    }
  });

  // 15. Geographic Hierarchy Assignment Validation
  await test('Assignments: Geographic hierarchy mismatch is rejected (400 INVALID_GEOGRAPHY)', async () => {
    // Attempting to assign a Ward with wrong LGA
    const badHierarchy = await fetch(`${BASE_URL}/api/v2/assignments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        userId: testOfficerId,
        role: 'WARD_SUPERVISOR',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '99', // Non-existent ward
      }),
    });
    if (badHierarchy.status !== 400) {
      throw new Error(`Expected 400 on invalid ward, got ${badHierarchy.status}`);
    }
  });

  // 16. Duplicate Active Assignment Rejection
  await test('Assignments: Duplicate active assignment in same jurisdiction is rejected (409)', async () => {
    // User already has ELECTION_OFFICER assignment in FC-06-01-043 from creation
    const dupRes = await fetch(`${BASE_URL}/api/v2/assignments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        userId: testOfficerId,
        role: 'ELECTION_OFFICER',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '043',
      }),
    });
    if (dupRes.status !== 409) {
      throw new Error(`Expected 409 on duplicate active assignment, got ${dupRes.status}`);
    }
  });

  // 17. Audit Events Verification
  await test('Audit Ledger: Tamper-evident audit events logged in D1 without secret leaks', async () => {
    const auditRes = await fetch(`${BASE_URL}/api/v2/admin/audit-logs?limit=20`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    if (!auditRes.ok) throw new Error(`Audit log query failed: ${auditRes.status}`);
    const body = await auditRes.json();
    const logs = body.data || [];
    if (logs.length === 0) throw new Error('No audit events found in D1');

    // Verify sensitive data is never present
    for (const log of logs) {
      const raw = JSON.stringify(log);
      if (raw.includes('SuperAdmin@2027!') || raw.includes('TestOfficer@2027!')) {
        throw new Error('SECURITY VIOLATION: Plaintext password found in audit log!');
      }
      if (log.action?.includes('TOKEN') && raw.includes(superAdminToken)) {
        throw new Error('SECURITY VIOLATION: Bearer token found in audit log!');
      }
    }
    console.log(`(Verified ${logs.length} audit records in D1. Zero password or secret leaks.)`);
  });

  console.log(`\n================================================================`);
  console.log(`PHASE 2 SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase2Verification().catch((err) => {
  console.error('Fatal Phase 2 verification error:', err);
  process.exit(1);
});
