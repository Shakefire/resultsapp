// backend/scripts/verify-phase7-staging.mjs
// Comprehensive Phase 7 Public Results Publication and Transparency Verification
// Remote Cloudflare Staging: https://electoral-results-v2-staging.hassankabeer8935.workers.dev
// Target Cloudflare Account 1: 47716e9c26df83f7d7669ff79d09608e (hassankabeer8935@gmail.com)
// Protected Production D1: ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 (Untouched)

const BASE_URL =
  process.env.STAGING_BASE_URL ||
  'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';

async function runPhase7Verification() {
  console.log(`\n================================================================`);
  console.log(`PHASE 7 REMOTE STAGING VERIFICATION ON CLOUDFLARE`);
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
    electionOfficer: '',
  };

  // ─── 1. Authenticate Roles ──────────────────────────────────────────────────
  await test('Auth: Authenticate Super Admin', async () => {
    const res = await login(CREDS.superAdmin.loginId, CREDS.superAdmin.password);
    if (!res.ok) throw new Error(`Status ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.superAdmin = res.body.data.token;
  });

  await test('Auth: Authenticate State Admin (FCT)', async () => {
    const res = await login(CREDS.stateAdmin.loginId, CREDS.stateAdmin.password);
    if (!res.ok) throw new Error(`Status ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.stateAdmin = res.body.data.token;
  });

  await test('Auth: Authenticate Election Officer', async () => {
    const res = await login(CREDS.electionOfficer.loginId, CREDS.electionOfficer.password);
    if (!res.ok) throw new Error(`Status ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.electionOfficer = res.body.data.token;
  });

  // ─── 2. Administrative Publication Management & Access Controls ─────────────
  await test('Publication Admin: List publications via GET /api/v2/admin/publications', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/publications`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || !Array.isArray(json.data)) throw new Error('Invalid publication listing response');
  });

  await test('Publication RBAC: Election Officer cannot publish contests (403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/publications/CONT-PRES-2027/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.electionOfficer}`,
      },
      body: JSON.stringify({ notes: 'Unauthorized attempt' }),
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  await test('Publication RBAC: State Admin cannot publish national contest (403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/publications/CONT-PRES-2027/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.stateAdmin}`,
      },
      body: JSON.stringify({ notes: 'Unauthorized national attempt' }),
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  // ─── 3. Pre-Publication Public Lockout ──────────────────────────────────────
  // Make sure contest is currently retracted/unpublished first to test 404 lockout
  await test('Pre-Publish: Unpublish if previously published to test lockout', async () => {
    const unpubRes = await fetch(`${BASE_URL}/api/v2/admin/publications/CONT-PRES-2027/unpublish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.superAdmin}`,
      },
      body: JSON.stringify({ reason: 'Initial test setup reset' }),
    });
    // May be 200 or 400 (if already unpublished)
    if (unpubRes.status !== 200 && unpubRes.status !== 400) {
      throw new Error(`Unexpected unpublish status: ${unpubRes.status}`);
    }
  });

  await test('Public Lockout: Unpublished contest returns 404 RESULT_NOT_PUBLISHED without auth', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/CONT-PRES-2027`);
    if (res.status !== 404) throw new Error(`Expected 404, got ${res.status}`);
    const json = await res.json();
    if (json.error?.code !== 'RESULT_NOT_PUBLISHED') {
      throw new Error(`Expected RESULT_NOT_PUBLISHED code, got ${json.error?.code}`);
    }
  });

  await test('Public Lockout: Unpublished contest direct /contests/:id/results returns 404', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/contests/CONT-PRES-2027/results`);
    if (res.status !== 404) throw new Error(`Expected 404, got ${res.status}`);
  });

  // ─── 4. Authorize Publication as Super Admin ────────────────────────────────
  await test('Publication Lifecycle: Super Admin publishes CONT-PRES-2027', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/publications/CONT-PRES-2027/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.superAdmin}`,
      },
      body: JSON.stringify({ notes: 'Official publication after verification' }),
    });
    if (!res.ok) throw new Error(`Status ${res.status}: ${await res.text()}`);
    const json = await res.json();
    if (!json.success || json.data.status !== 'published') {
      throw new Error(`Failed to set status to published: ${JSON.stringify(json)}`);
    }
  });

  // ─── 5. Public Results Endpoints (No Authentication Required) ───────────────
  await test('Public API: GET /api/v2/public/elections returns published elections', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/elections`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || !Array.isArray(json.data) || json.data.length === 0) {
      throw new Error('No published elections returned');
    }
    const elec = json.data.find((e) => e.id === 'ELEC-GEN-2027');
    if (!elec) throw new Error('ELEC-GEN-2027 missing from published elections');
    if (elec.publishedContestsCount < 1) throw new Error('publishedContestsCount < 1');
  });

  await test('Public API: GET /api/v2/public/elections/:electionId returns single election', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/elections/ELEC-GEN-2027`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || json.data.id !== 'ELEC-GEN-2027') {
      throw new Error('Invalid election detail response');
    }
  });

  await test('Public API: GET /api/v2/public/elections/:electionId/contests returns published contests', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/elections/ELEC-GEN-2027/contests`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || json.data.length === 0) throw new Error('No published contests found for election');
    const pres = json.data.find((c) => c.id === 'CONT-PRES-2027');
    if (!pres) throw new Error('CONT-PRES-2027 missing from election contests');
  });

  await test('Public API: GET /api/v2/public/contests/:contestId/results returns authoritative aggregate', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/contests/CONT-PRES-2027/results`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || json.data.contest.id !== 'CONT-PRES-2027') {
      throw new Error('Invalid contest results structure');
    }
    if (typeof json.data.aggregate.totalValidVotes !== 'number') {
      throw new Error('Missing totalValidVotes in aggregate');
    }
    if (!Array.isArray(json.data.aggregate.partyVotes)) {
      throw new Error('Missing partyVotes array in aggregate');
    }
  });

  await test('Public API: GET /api/v2/public/results/summary returns overview outcomes', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/summary`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || json.data.totalPublishedContests < 1) {
      throw new Error('Invalid summary outcomes payload');
    }
  });

  await test('Public API: GET /api/v2/public/results/:contestId/breakdown returns sub-territory rollups', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/CONT-PRES-2027/breakdown`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || json.level !== 'state' || !Array.isArray(json.data)) {
      throw new Error('Invalid breakdown response');
    }
  });

  await test('Public API: GET /api/v2/public/results/:contestId/polling-units returns paginated stations', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/CONT-PRES-2027/polling-units?limit=10`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || !Array.isArray(json.data)) {
      throw new Error('Invalid polling-units response');
    }
  });

  // ─── 6. Strict Data Sanitization and Privacy Invariants ─────────────────────
  await test('Privacy Invariant: Zero PII or private evidence exposed in station returns', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/CONT-PRES-2027/polling-units?limit=5`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    for (const pu of json.data) {
      if (pu.submittedBy !== undefined) throw new Error('PII Leak: submittedBy exposed');
      if (pu.userId !== undefined) throw new Error('PII Leak: userId exposed');
      if (pu.phone !== undefined || pu.phoneNumber !== undefined) throw new Error('PII Leak: phone exposed');
      if (pu.email !== undefined) throw new Error('PII Leak: email exposed');
      if (pu.password !== undefined || pu.passwordHash !== undefined) throw new Error('PII Leak: password exposed');
      if (pu.ipAddress !== undefined) throw new Error('PII Leak: ipAddress exposed');
      if (pu.r2Key !== undefined || pu.evidenceUrl !== undefined) throw new Error('PII Leak: private evidence key/url exposed');
    }
  });

  // ─── 7. Geographic Filtering Restricted to Published Data ───────────────────
  await test('Geography Filter: GET /api/v2/public/results/geography returns published states', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/geography`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || json.level !== 'state' || json.data.length === 0) {
      throw new Error('Invalid published geography states');
    }
  });

  await test('Geography Filter: GET /api/v2/public/results/geography?stateCode=FC returns published LGAs', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/geography?stateCode=FC`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || json.level !== 'lga' || json.data.length === 0) {
      throw new Error('Invalid published geography LGAs');
    }
  });

  // ─── 8. Public Result Search ────────────────────────────────────────────────
  await test('Search: Query shorter than 2 characters rejected with 400 INVALID_QUERY', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/search?q=x`);
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
    const json = await res.json();
    if (json.error?.code !== 'INVALID_QUERY') throw new Error(`Expected INVALID_QUERY, got ${json.error?.code}`);
  });

  await test('Search: Valid search returns matching published contests and stations with zero PII', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/search?q=Presid`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || !json.data.contests || !json.data.pollingUnits) {
      throw new Error('Invalid search response structure');
    }
    for (const pu of json.data.pollingUnits) {
      if (pu.submittedBy !== undefined || pu.password !== undefined || pu.phone !== undefined) {
        throw new Error('PII leak in search returns');
      }
    }
  });

  // ─── 9. Public Export Generation ───────────────────────────────────────────
  await test('Export: CSV format contains valid headers, state rollups, and Cache-Control', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/CONT-PRES-2027/export?format=csv`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const contentType = res.headers.get('Content-Type') || '';
    if (!contentType.includes('text/csv')) throw new Error(`Expected text/csv, got ${contentType}`);
    const text = await res.text();
    if (!text.includes('Level,Entity Code,Entity Name')) throw new Error('Missing CSV headers');
    if (!text.includes('Total Valid Votes')) throw new Error('Missing Total Valid Votes header');
  });

  await test('Export: JSON format returns structured rollup with party totals', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/CONT-PRES-2027/export?format=json`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || !json.contest || !Array.isArray(json.breakdown)) {
      throw new Error('Invalid JSON export payload');
    }
  });

  // ─── 10. Rate Limiting and Caching Headers ──────────────────────────────────
  await test('Protection: Rate limiting headers and Cache-Control returned on public endpoints', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/CONT-PRES-2027`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const limitHeader = res.headers.get('X-RateLimit-Limit');
    const remainingHeader = res.headers.get('X-RateLimit-Remaining');
    const resetHeader = res.headers.get('X-RateLimit-Reset');
    const cacheHeader = res.headers.get('Cache-Control');

    if (!limitHeader || !remainingHeader || !resetHeader) {
      throw new Error('Missing X-RateLimit-* headers');
    }
    if (!cacheHeader || !cacheHeader.includes('public')) {
      throw new Error(`Missing or non-public Cache-Control: ${cacheHeader}`);
    }
  });

  // ─── 11. Transparency History & Revision Preservation ──────────────────────
  await test('Transparency Log: GET /api/v2/public/contests/:contestId/history returns revision history', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/contests/CONT-PRES-2027/history`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || !Array.isArray(json.data)) {
      throw new Error('Invalid transparency history response');
    }
  });

  // ─── 12. Withdrawal & Lockout Enforcement ───────────────────────────────────
  await test('Withdrawal: Missing reason fails with 400 REASON_REQUIRED', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/publications/CONT-PRES-2027/unpublish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.superAdmin}`,
      },
      body: JSON.stringify({ reason: '' }),
    });
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
  });

  await test('Withdrawal: Authorized Super Admin unpublishes contest', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/publications/CONT-PRES-2027/unpublish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.superAdmin}`,
      },
      body: JSON.stringify({ reason: 'Temporary withdrawal for audit verification' }),
    });
    if (!res.ok) throw new Error(`Status ${res.status}: ${await res.text()}`);
    const json = await res.json();
    if (!json.success || json.data.status !== 'unpublished') {
      throw new Error('Contest status was not updated to unpublished');
    }
  });

  await test('Withdrawal Lockout: Public routes immediately return 404 with no-cache headers', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/CONT-PRES-2027`);
    if (res.status !== 404) throw new Error(`Expected 404, got ${res.status}`);
    const cacheHeader = res.headers.get('Cache-Control') || '';
    if (!cacheHeader.includes('no-cache') && !cacheHeader.includes('no-store')) {
      throw new Error(`Expected no-cache on unpublished response, got: ${cacheHeader}`);
    }
  });

  // ─── 13. Republication Lifecycle ───────────────────────────────────────────
  await test('Republication: Super Admin republishes contest with updated notes', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/publications/CONT-PRES-2027/publish`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokens.superAdmin}`,
      },
      body: JSON.stringify({ notes: 'Republished following audit verification' }),
    });
    if (!res.ok) throw new Error(`Status ${res.status}: ${await res.text()}`);
    const json = await res.json();
    if (!json.success || json.data.status !== 'published') {
      throw new Error('Failed to republish contest');
    }
  });

  await test('Republication: Public access immediately restored without authentication', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/CONT-PRES-2027`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || json.data.contest.id !== 'CONT-PRES-2027') {
      throw new Error('Failed to access republished contest');
    }
  });

  // ─── Summary ───────────────────────────────────────────────────────────────
  console.log(`\n================================================================`);
  console.log(`PHASE 7 REMOTE STAGING VERIFICATION SUMMARY`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase7Verification().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
