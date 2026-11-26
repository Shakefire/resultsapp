// backend/scripts/verify-phase3-staging.mjs
// Comprehensive Phase 3 Election & Administrative Management Verification
// Targets remote Cloudflare staging: https://electoral-results-v2-staging.hassankabeer8935.workers.dev

const BASE_URL = process.env.STAGING_BASE_URL || 'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';

async function runPhase3Verification() {
  console.log(`\n================================================================`);
  console.log(`PHASE 3 REMOTE STAGING VERIFICATION ON CLOUDFLARE`);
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
  let eoToken = '';

  // 1. Authenticate Super Admin
  await test('Auth: Authenticate Super Admin', async () => {
    const res = await login(CREDS.superAdmin.loginId, CREDS.superAdmin.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    superAdminToken = res.body.data.token;
    if (!superAdminToken) throw new Error('Missing Super Admin token');
  });

  // 2. Authenticate Election Officer
  await test('Auth: Authenticate Election Officer', async () => {
    const res = await login(CREDS.poOfficer.loginId, CREDS.poOfficer.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    eoToken = res.body.data.token;
    if (!eoToken) throw new Error('Missing Election Officer token');
  });

  const testElectionCode = `ELEC-STAGE-${Date.now()}`;
  let createdElectionId = '';

  // 3. Election: Super Admin creates election
  await test('Election: Super Admin creates election', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        code: testElectionCode,
        name: '2027 Staging Administrative Election',
        electionType: 'general',
        opensAt: '2027-02-20T08:00:00Z',
        closesAt: '2027-02-20T18:00:00Z',
        status: 'draft',
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.success || !json.data.id) throw new Error('Invalid election response');
    createdElectionId = json.data.id;
  });

  // 4. Election: Prevent duplicate election code
  await test('Election: Prevent duplicate election code (409 Conflict)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        code: testElectionCode,
        name: 'Duplicate Election Code',
        electionType: 'general',
      }),
    });
    if (res.status !== 409) throw new Error(`Expected 409 Conflict, got ${res.status}`);
  });

  // 5. Election: List elections includes newly created election
  await test('Election: List elections includes newly created election', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    const found = json.data.find((e) => e.code === testElectionCode);
    if (!found) throw new Error(`Election with code ${testElectionCode} not found in listing`);
  });

  // 6. Election: Retrieve election by ID
  await test('Election: Retrieve election by ID', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.code !== testElectionCode) throw new Error(`Expected ${testElectionCode}, got ${json.data.code}`);
  });

  // 7. Election: Update election metadata
  await test('Election: Update election metadata (PATCH /api/v2/elections/:id)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        name: '2027 Staging Administrative Election (Updated)',
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
  });

  // 8. Election: Update election status to 'open'
  await test('Election: Update election status to "open" (PATCH /api/v2/elections/:id/status)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        status: 'open',
        reason: 'Polls officially open for voting',
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.status !== 'open') throw new Error(`Status not updated to open`);
  });

  // 9. Election: Retrieve election assignments
  await test('Election: Retrieve election assignments', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}/assignments`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!Array.isArray(json.data)) throw new Error('Expected data array');
  });

  const testContestCode = `CONT-SEN-${Date.now()}`;
  let createdContestId = '';

  // 10. Contest: Super Admin creates contest with valid jurisdiction
  await test('Contest: Super Admin creates contest under election', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}/contests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        code: testContestCode,
        name: 'FCT Senatorial District Contest',
        contestType: 'senatorial',
        geographicScope: 'state',
        stateCode: 'FC',
        status: 'open',
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.success || !json.data.id) throw new Error('Invalid contest response');
    createdContestId = json.data.id;
  });

  // 11. Contest: Reject contest with invalid jurisdiction (state ZZ)
  await test('Contest: Reject contest with invalid state jurisdiction (state ZZ)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}/contests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        code: `CONT-INV-${Date.now()}`,
        name: 'Invalid State Contest',
        contestType: 'gubernatorial',
        geographicScope: 'state',
        stateCode: 'ZZ',
      }),
    });
    if (res.status !== 400 && res.status !== 404) {
      throw new Error(`Expected 400 or 404 for invalid jurisdiction, got ${res.status}`);
    }
  });

  // 12. Contest: Prevent duplicate contest code
  await test('Contest: Prevent duplicate contest code (409 Conflict)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}/contests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        code: testContestCode,
        name: 'Duplicate Contest',
        contestType: 'senatorial',
        geographicScope: 'state',
        stateCode: 'FC',
      }),
    });
    if (res.status !== 409) throw new Error(`Expected 409 Conflict, got ${res.status}`);
  });

  // 13. Contest: List contests for election returns created contest
  await test('Contest: List contests for election returns created contest', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}/contests`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    const found = json.data.find((c) => c.code === testContestCode);
    if (!found) throw new Error(`Contest ${testContestCode} not found in election contests`);
  });

  // 14. Contest: Retrieve contest details by ID
  await test('Contest: Retrieve contest details by ID', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/contests/${createdContestId}`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.code !== testContestCode) throw new Error(`Expected contest code ${testContestCode}`);
  });

  // 15. Contest: Query eligible polling units for contest jurisdiction
  await test('Contest: Query eligible polling units for contest jurisdiction', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/contests/${createdContestId}/eligible-polling-units`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (typeof json.totalEligible !== 'number' || json.totalEligible < 1) {
      throw new Error(`Expected eligible polling units in FCT (state FC), got ${json.totalEligible}`);
    }
  });

  const testPartyCode = `STG${Math.floor(Math.random() * 899 + 100)}`;
  let createdPartyId = '';

  // 16. Party: List registered parties
  await test('Party: List registered political parties', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/parties`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!Array.isArray(json.data) || json.data.length < 1) throw new Error('Expected non-empty parties array');
  });

  // 17. Party: Super Admin creates new party
  await test('Party: Super Admin creates new party', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/parties`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        code: testPartyCode,
        name: 'Staging Progressive Movement',
        registrationCode: `INEC/PP/${testPartyCode}`,
        displayOrder: 25,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.success || !json.data.id) throw new Error('Invalid party creation response');
    createdPartyId = json.data.id;
  });

  // 18. Party: Reject duplicate party code
  await test('Party: Reject duplicate party code (409 Conflict)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/parties`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        code: testPartyCode,
        name: 'Duplicate Party',
      }),
    });
    if (res.status !== 409) throw new Error(`Expected 409 Conflict, got ${res.status}`);
  });

  // 19. Party: Retrieve party by code
  await test('Party: Retrieve party by code', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/parties/${testPartyCode}`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.code !== testPartyCode) throw new Error(`Expected ${testPartyCode}, got ${json.data.code}`);
  });

  // 20. Party: Update party details
  await test('Party: Update party details (name and displayOrder)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/parties/${testPartyCode}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        name: 'Staging Progressive Movement (Updated)',
        displayOrder: 26,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.displayOrder !== 26) throw new Error('Display order update not reflected');
  });

  let createdCandidateId = '';

  // 21. Candidate: Register candidate
  await test('Candidate: Register candidate for party in contest', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/candidates`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        contestId: createdContestId,
        partyId: createdPartyId,
        firstName: 'Aminu',
        lastName: 'Bello',
        runningMateName: 'Ngozi Okafor',
        ballotOrder: 1,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.success || !json.data.id) throw new Error('Invalid candidate creation response');
    createdCandidateId = json.data.id;
  });

  // 22. Candidate: Prevent duplicate candidate for same party in contest
  await test('Candidate: Prevent duplicate candidate for same party in contest (409 Conflict)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/candidates`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        contestId: createdContestId,
        partyId: createdPartyId,
        firstName: 'Chidi',
        lastName: 'Eze',
      }),
    });
    if (res.status !== 409) throw new Error(`Expected 409 Conflict, got ${res.status}`);
  });

  // 23. Candidate: List candidates filtered by contest
  await test('Candidate: List candidates for contest', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/candidates?contestId=${createdContestId}`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    const found = json.data.find((c) => c.id === createdCandidateId);
    if (!found) throw new Error('Registered candidate not found in contest listing');
    if (found.firstName !== 'Aminu' || found.lastName !== 'Bello') throw new Error('Candidate details mismatch');
  });

  // 24. Candidate: Retrieve candidate details
  await test('Candidate: Retrieve candidate details by ID', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/candidates/${createdCandidateId}`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.id !== createdCandidateId) throw new Error(`Expected ${createdCandidateId}`);
  });

  // 25. Candidate: Update candidate details
  await test('Candidate: Update candidate details (PATCH /api/v2/candidates/:id)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/candidates/${createdCandidateId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        runningMateName: 'Ngozi Okafor-Sanni',
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.runningMateName !== 'Ngozi Okafor-Sanni') throw new Error('Running mate update not reflected');
  });

  // 26. Contest Participation: List participants
  await test('Contest Participation: List participants in contest', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/contests/${createdContestId}/participants`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    const found = json.data.find((p) => p.partyCode === testPartyCode);
    if (!found) throw new Error(`Party ${testPartyCode} not found in contest participants`);
    if (found.candidateFirstName !== 'Aminu') throw new Error('Candidate details not joined in participants');
  });

  // 27. Contest Participation: Update participant status
  await test('Contest Participation: Update participant status', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/contests/${createdContestId}/participants/${createdPartyId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        isActive: false,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
  });

  // 28. Contest Participation: Reactivate participant
  await test('Contest Participation: Reactivate participant (POST /participants)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/contests/${createdContestId}/participants`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        partyId: createdPartyId,
        candidateId: createdCandidateId,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
  });

  // 29. Admin Polling Units: Query with state/LGA filtering
  await test('Admin Polling Units: Query with state/LGA filtering', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/polling-units?stateCode=FC&lgaCode=06`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!Array.isArray(json.data) || json.data.length < 1) throw new Error('Expected polling units in FC/06');
    for (const pu of json.data) {
      if (pu.stateCode !== 'FC' || pu.lgaCode !== '06') {
        throw new Error(`Data leak: found PU outside FC/06: ${pu.delimitationCode}`);
      }
    }
  });

  // 30. Admin Polling Units: Search by query
  await test('Admin Polling Units: Search by name query', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/polling-units?search=School&limit=10`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!Array.isArray(json.data) || json.data.length < 1) throw new Error('Expected search results for "School"');
  });

  // 31. RBAC: Election Officer cannot create election (403)
  await test('RBAC: Election Officer cannot create election (403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        code: `ELEC-UNAUTH-${Date.now()}`,
        name: 'Unauthorized Election',
        electionType: 'general',
      }),
    });
    if (res.status !== 403) throw new Error(`Expected 403 Forbidden, got ${res.status}`);
  });

  // 32. RBAC: Election Officer cannot update election status (403)
  await test('RBAC: Election Officer cannot update election status (403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({ status: 'closed' }),
    });
    if (res.status !== 403) throw new Error(`Expected 403 Forbidden, got ${res.status}`);
  });

  // 33. RBAC: Election Officer cannot create contest (403)
  await test('RBAC: Election Officer cannot create contest (403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}/contests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        code: `CONT-UNAUTH-${Date.now()}`,
        name: 'Unauthorized Contest',
        contestType: 'senatorial',
        geographicScope: 'state',
        stateCode: 'FC',
      }),
    });
    if (res.status !== 403) throw new Error(`Expected 403 Forbidden, got ${res.status}`);
  });

  // 34. RBAC: Election Officer cannot create political party (403)
  await test('RBAC: Election Officer cannot create party (403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/parties`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        code: 'UNAUTH',
        name: 'Unauthorized Party',
      }),
    });
    if (res.status !== 403) throw new Error(`Expected 403 Forbidden, got ${res.status}`);
  });

  // 35. RBAC: Election Officer cannot create candidate (403)
  await test('RBAC: Election Officer cannot create candidate (403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/candidates`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        contestId: createdContestId,
        partyId: createdPartyId,
        firstName: 'Unauthorized',
        lastName: 'Person',
      }),
    });
    if (res.status !== 403) throw new Error(`Expected 403 Forbidden, got ${res.status}`);
  });

  // 36. Audit: Super Admin queries audit log and verifies administrative events
  await test('Audit: Super Admin queries audit logs and verifies Phase 3 events', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/audit-logs?limit=50`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    const actions = json.data.map((l) => l.action);
    if (!actions.includes('ELECTION_CREATED')) throw new Error('Missing ELECTION_CREATED in audit log');
    if (!actions.includes('CONTEST_CREATED')) throw new Error('Missing CONTEST_CREATED in audit log');
    if (!actions.includes('PARTY_REGISTERED')) throw new Error('Missing PARTY_REGISTERED in audit log');
    if (!actions.includes('CANDIDATE_REGISTERED')) throw new Error('Missing CANDIDATE_REGISTERED in audit log');
  });

  // 37. Cleanup: Delete created candidate
  await test('Cleanup: Delete created candidate', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/candidates/${createdCandidateId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
  });

  // 38. Cleanup: Delete test election
  await test('Cleanup: Delete test election', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/elections/${createdElectionId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
  });

  console.log(`\n================================================================`);
  console.log(`PHASE 3 VERIFICATION COMPLETE`);
  console.log(`Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase3Verification().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
