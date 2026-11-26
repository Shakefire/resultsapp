// backend/scripts/verify-phase6-staging.mjs
// Comprehensive Phase 6 Result Collation and Aggregation Verification
// Remote Cloudflare Staging: https://electoral-results-v2-staging.hassankabeer8935.workers.dev
// Target Cloudflare Account 1: 47716e9c26df83f7d7669ff79d09608e (hassankabeer8935@gmail.com)

const BASE_URL =
  process.env.STAGING_BASE_URL ||
  'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';

async function runPhase6Verification() {
  console.log(`\n================================================================`);
  console.log(`PHASE 6 REMOTE STAGING VERIFICATION ON CLOUDFLARE`);
  console.log(`Target: ${BASE_URL}`);
  console.log(`Cloudflare Account 1: 47716e9c26df83f7d7669ff79d09608e`);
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

  const CREDS = {
    superAdmin: { loginId: 'admin.super', password: 'SuperAdmin@2027!' },
    stateAdmin: { loginId: 'admin.state.fct', password: 'StateAdminFC@2027!' },
    stateAdminLA: { loginId: 'admin.state.lagos', password: 'StateAdminLA@2027!' },
    lgaAdmin: { loginId: 'admin.lga.amac', password: 'LgaAdminAMAC@2027!' },
    wardSupervisor: { loginId: 'supervisor.ward.01', password: 'WardSupervisor01@2027!' },
    electionOfficer: { loginId: 'po.amac.pu001', password: 'ElectionOfficer001@2027!' },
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

  let tokens = {
    superAdmin: '',
    stateAdmin: '',
    stateAdminLA: '',
    lgaAdmin: '',
    wardSupervisor: '',
    electionOfficer: '',
  };

  // ─── 1. Authenticate All 5 Canonical Roles ─────────────────────────────────
  await test('Auth: Authenticate SUPER_ADMIN', async () => {
    const res = await login(CREDS.superAdmin.loginId, CREDS.superAdmin.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.superAdmin = res.body.data.token;
  });

  await test('Auth: Authenticate STATE_ADMIN (FCT)', async () => {
    const res = await login(CREDS.stateAdmin.loginId, CREDS.stateAdmin.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.stateAdmin = res.body.data.token;
  });

  await test('Auth: Authenticate STATE_ADMIN (Lagos)', async () => {
    const res = await login(CREDS.stateAdminLA.loginId, CREDS.stateAdminLA.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.stateAdminLA = res.body.data.token;
  });

  await test('Auth: Authenticate LGA_ADMIN (AMAC)', async () => {
    const res = await login(CREDS.lgaAdmin.loginId, CREDS.lgaAdmin.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.lgaAdmin = res.body.data.token;
  });

  await test('Auth: Authenticate WARD_SUPERVISOR (Ward 01)', async () => {
    const res = await login(CREDS.wardSupervisor.loginId, CREDS.wardSupervisor.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.wardSupervisor = res.body.data.token;
  });

  await test('Auth: Authenticate ELECTION_OFFICER (AMAC PU 001)', async () => {
    const res = await login(CREDS.electionOfficer.loginId, CREDS.electionOfficer.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.electionOfficer = res.body.data.token;
  });

  // ─── 2. Staging Health & Version Validation ─────────────────────────────────
  await test('Infrastructure: Health check and environment verification', async () => {
    const res = await fetch(`${BASE_URL}/health`);
    const json = await res.json();
    if (!res.ok || json.status !== 'healthy') {
      throw new Error(`Unhealthy staging worker: ${JSON.stringify(json)}`);
    }
    if (json.environment !== 'staging') {
      throw new Error(`Expected environment 'staging', received '${json.environment}'`);
    }
  });

  // ─── 3. Recalculation Trigger ──────────────────────────────────────────────
  await test('Recalculation: Authorized trigger by SUPER_ADMIN updates aggregates (200)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/recalculate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.superAdmin}`,
      },
      body: JSON.stringify({ contestId: 'CONT-PRES-2027' }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.message || !json.message.includes('successfully recalculated')) {
      throw new Error('Unexpected recalculation message');
    }
  });

  // ─── 3. Role-Scoped Collation Overview ───────────────────────────────────────
  await test('Collation Overview: Scoped overview for SUPER_ADMIN (National level)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/overview`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.scope.level !== 'national') {
      throw new Error(`Expected national level scope, got '${json.data.scope.level}'`);
    }
    if (!Array.isArray(json.data.contests)) {
      throw new Error('Expected contests array in overview');
    }
  });

  await test('Collation Overview: Scoped overview for STATE_ADMIN (State level)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/overview`, {
      headers: { Authorization: `Bearer ${tokens.stateAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.scope.level !== 'state' || json.data.scope.entityCode !== 'FC') {
      throw new Error(`Expected state level FC, got '${json.data.scope.level}:${json.data.scope.entityCode}'`);
    }
  });

  // ─── 4. Completeness Tracking ───────────────────────────────────────────────
  await test('Completeness: Contest-level completeness tracking', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/contests/CONT-PRES-2027/completeness`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (typeof json.data.totalPollingUnits !== 'number' || json.data.totalPollingUnits <= 0) {
      throw new Error(`Invalid totalPollingUnits: ${json.data.totalPollingUnits}`);
    }
    if (typeof json.data.coveragePercentage !== 'number') {
      throw new Error('Missing coveragePercentage');
    }
  });

  await test('Completeness: Election-level completeness tracking', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/elections/ELEC-GEN-2027/completeness`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.electionId !== 'ELEC-GEN-2027') {
      throw new Error(`Wrong electionId: ${json.data.electionId}`);
    }
    if (!Array.isArray(json.data.contests) || json.data.totalContests <= 0) {
      throw new Error('Expected populated contests in election completeness');
    }
  });

  // ─── 5. Hierarchical Collation Endpoints ─────────────────────────────────────
  await test('Hierarchy: GET /api/v2/collation/national returns federation rollup', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/national?contestId=CONT-PRES-2027`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!Array.isArray(json.data) || json.data.length === 0) {
      throw new Error('Expected at least one national aggregate record');
    }
    const nat = json.data[0];
    if (nat.level !== 'national' || nat.entityCode !== 'NATIONAL') {
      throw new Error(`Invalid national aggregate entity: ${nat.level}/${nat.entityCode}`);
    }
  });

  await test('Hierarchy: GET /api/v2/collation/states/FC returns state aggregate', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/states/FC?contestId=CONT-PRES-2027`, {
      headers: { Authorization: `Bearer ${tokens.stateAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!Array.isArray(json.data) || json.data.length === 0) {
      throw new Error('Expected state aggregate record for FC');
    }
    if (json.data[0].level !== 'state' || json.data[0].stateCode !== 'FC') {
      throw new Error(`Invalid state record: ${JSON.stringify(json.data[0])}`);
    }
  });

  await test('Hierarchy: GET /api/v2/collation/lgas/FC-06 returns LGA aggregate', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/lgas/FC-06?contestId=CONT-PRES-2027`, {
      headers: { Authorization: `Bearer ${tokens.lgaAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!Array.isArray(json.data) || json.data.length === 0) {
      throw new Error('Expected LGA aggregate record for FC-06');
    }
    if (json.data[0].level !== 'lga') {
      throw new Error(`Invalid LGA record level: ${json.data[0].level}`);
    }
  });

  await test('Hierarchy: GET /api/v2/collation/wards/FC-06-01 returns Ward aggregate', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/wards/FC-06-01?contestId=CONT-PRES-2027`, {
      headers: { Authorization: `Bearer ${tokens.wardSupervisor}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!Array.isArray(json.data) || json.data.length === 0) {
      throw new Error('Expected Ward aggregate record for FC-06-01');
    }
    if (json.data[0].level !== 'ward') {
      throw new Error(`Invalid ward record level: ${json.data[0].level}`);
    }
  });

  // ─── 6. Zero-Vote Participants Preservation ─────────────────────────────────
  await test('Party Tallies: All registered parties preserved, including zero-vote participants', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/national?contestId=CONT-PRES-2027`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    const partyVotes = json.data[0].partyVotes;
    if (!Array.isArray(partyVotes) || partyVotes.length < 3) {
      throw new Error(`Expected at least 3 party tallies, received ${partyVotes?.length}`);
    }

    // Check zero-vote participants preservation
    const zeroVoteParties = partyVotes.filter((p) => p.voteCount === 0);
    if (zeroVoteParties.length === 0 && partyVotes.length < 18) {
      throw new Error('Expected zero-vote participants to be preserved in partyVotes');
    }
  });

  // ─── 7. Strict Geographic RBAC Enforcement ──────────────────────────────────
  await test('RBAC: STATE_ADMIN for FCT is denied access to Lagos state (403)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/states/LA?contestId=CONT-PRES-2027`, {
      headers: { Authorization: `Bearer ${tokens.stateAdmin}` },
    });
    if (res.status !== 403) {
      throw new Error(`Expected 403 Forbidden, received HTTP ${res.status}`);
    }
    const json = await res.json();
    if (json.error?.code !== 'FORBIDDEN_GEOGRAPHIC_SCOPE') {
      throw new Error(`Expected error code FORBIDDEN_GEOGRAPHIC_SCOPE, got ${json.error?.code}`);
    }
  });

  await test('RBAC: LGA_ADMIN for AMAC is denied access to Bwari LGA (403)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/lgas/FC-01?contestId=CONT-PRES-2027`, {
      headers: { Authorization: `Bearer ${tokens.lgaAdmin}` },
    });
    if (res.status !== 403) {
      throw new Error(`Expected 403 Forbidden, received HTTP ${res.status}`);
    }
  });

  await test('RBAC: Non-admin (ELECTION_OFFICER) denied access to national collation (403)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/national?contestId=CONT-PRES-2027`, {
      headers: { Authorization: `Bearer ${tokens.electionOfficer}` },
    });
    if (res.status !== 403) {
      throw new Error(`Expected 403 Forbidden, received HTTP ${res.status}`);
    }
  });

  // ─── 8. Rule A Result Modification Restrictions ─────────────────────────────
  await test('Rule A: STATE_ADMIN is denied permission to edit submitted results (403)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/results/sub-test-any/edit`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.stateAdmin}`,
      },
      body: JSON.stringify({ reason: 'Unauthorized edit attempt' }),
    });
    if (res.status !== 403) {
      throw new Error(`Expected 403 Forbidden, received HTTP ${res.status}`);
    }
    const json = await res.json();
    if (json.error?.code !== 'FORBIDDEN_RESULT_MODIFICATION') {
      throw new Error(`Expected FORBIDDEN_RESULT_MODIFICATION, received ${json.error?.code}`);
    }
  });

  // ─── 9. Manual Collation Recalculation Trigger ──────────────────────────────
  await test('Recalculation: Authorized trigger by SUPER_ADMIN succeeds (200)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/recalculate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.superAdmin}`,
      },
      body: JSON.stringify({ contestId: 'CONT-PRES-2027' }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.message || !json.message.includes('successfully recalculated')) {
      throw new Error('Unexpected recalculation message');
    }
  });

  await test('Recalculation: Unauthorized trigger by ELECTION_OFFICER is rejected (403)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/recalculate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.electionOfficer}`,
      },
      body: JSON.stringify({ contestId: 'CONT-PRES-2027' }),
    });
    if (res.status !== 403) {
      throw new Error(`Expected 403 Forbidden, received HTTP ${res.status}`);
    }
  });

  // ─── 10. Collation Anomalies Ledger ─────────────────────────────────────────
  await test('Anomalies: Queries active anomalies ledger within assigned jurisdiction', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/anomalies?contestId=CONT-PRES-2027`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!Array.isArray(json.data)) throw new Error('Expected anomalies array');
  });

  // ─── 11. Collation Background Jobs & DLQ Monitoring ─────────────────────────
  await test('Admin Jobs: SUPER_ADMIN queries background collation jobs ledger', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/collation/jobs?limit=5`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!Array.isArray(json.data) || json.count === undefined) {
      throw new Error('Expected array of collation jobs');
    }
  });

  await test('Admin DLQ: SUPER_ADMIN inspects dead-letter queue and system health', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/collation/dlq`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.dlqQueueName !== 'electoral-collation-dlq-v2-staging') {
      throw new Error(`Wrong DLQ name: ${json.data.dlqQueueName}`);
    }
    if (!json.data.status) throw new Error('Missing DLQ status');
  });

  // ─── 12. Election Aggregate Endpoint ─────────────────────────────────────────
  await test('Election Collation: GET /api/v2/collation/elections/ELEC-GEN-2027 returns contests', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/elections/ELEC-GEN-2027`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.electionId !== 'ELEC-GEN-2027') {
      throw new Error(`Wrong electionId: ${json.data.electionId}`);
    }
  });

  console.log(`\n================================================================`);
  console.log(`PHASE 6 VERIFICATION COMPLETE`);
  console.log(`Total tests: ${passed + failed}`);
  console.log(`Passed:      ${passed} ✅`);
  console.log(`Failed:      ${failed} ${failed > 0 ? '❌' : ''}`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase6Verification().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
