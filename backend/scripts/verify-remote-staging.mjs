// backend/scripts/verify-remote-staging.mjs
// Verification of Remote Staging Worker on Cloudflare Account 1
// Target: https://electoral-results-v2-staging.hassankabeer8935.workers.dev

const BASE_URL = process.env.STAGING_BASE_URL || 'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';

async function runVerification() {
  console.log(`\n======================================================`);
  console.log(`VERIFYING REMOTE STAGING DEPLOYMENT ON CLOUDFLARE`);
  console.log(`Base URL: ${BASE_URL}`);
  console.log(`======================================================\n`);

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

  // 1. Health Check
  await test('Health check endpoint (/health)', async () => {
    const res = await fetch(`${BASE_URL}/health`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const data = await res.json();
    if (data.status !== 'healthy') throw new Error(`Unexpected status: ${data.status}`);
    if (data.services?.d1_database?.status !== 'healthy') throw new Error('D1 database not healthy');
    if (data.services?.kv_sessions?.status !== 'healthy') throw new Error('KV storage not healthy');
    console.log(`(Latency D1: ${data.services.d1_database.latency_ms}ms, KV: ${data.services.kv_sessions.status})`);
  });

  // 2. States Listing
  await test('Geography: 37 States listing (/api/v2/geography/states)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/geography/states`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const body = await res.json();
    const states = body.data || body;
    if (!Array.isArray(states) || states.length !== 37) {
      throw new Error(`Expected 37 states, got ${states?.length}`);
    }
  });

  // 3. State Detail
  await test('Geography: State detail (/api/v2/geography/states/FC)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/geography/states/FC`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const body = await res.json();
    const state = body.data || body;
    if (state.code !== 'FC' || !state.name.includes('Federal Capital Territory')) {
      throw new Error(`Unexpected state data: ${JSON.stringify(state)}`);
    }
  });

  // 4. LGAs in State
  await test('Geography: LGAs in FCT (/api/v2/geography/states/FC/lgas)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/geography/states/FC/lgas`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const body = await res.json();
    const lgas = body.data || body;
    if (!Array.isArray(lgas) || lgas.length !== 6) {
      throw new Error(`Expected 6 LGAs in FCT, got ${lgas?.length}`);
    }
  });

  // 5. Wards in LGA
  await test('Geography: Wards in AMAC (/api/v2/geography/states/FC/lgas/06/wards)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/geography/states/FC/lgas/06/wards`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const body = await res.json();
    const wards = body.data || body;
    if (!Array.isArray(wards) || wards.length === 0) {
      throw new Error(`Expected wards in AMAC, got ${wards?.length}`);
    }
    console.log(`(Found ${wards.length} wards)`);
  });

  // 6. Polling Units in Ward
  await test('Geography: Polling units in Ward 01 (/api/v2/geography/states/FC/lgas/06/wards/01/polling-units)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/geography/states/FC/lgas/06/wards/01/polling-units`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const body = await res.json();
    const pus = body.data || body;
    if (!Array.isArray(pus) || pus.length === 0) {
      throw new Error(`Expected polling units in Ward 01, got ${pus?.length}`);
    }
    console.log(`(Found ${pus.length} polling units)`);
  });

  // 7. Polling Units Search
  await test('Geography: Search Polling Units (/api/v2/geography/polling-units/search?q=Garki)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/geography/polling-units/search?q=Garki&limit=5`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const body = await res.json();
    const pus = body.data || body;
    if (!Array.isArray(pus) || pus.length === 0) {
      throw new Error(`Expected search results for 'Garki', got ${pus?.length}`);
    }
    console.log(`(Found ${pus.length} matches, e.g. ${pus[0].name} [${pus[0].delimitationCode}])`);
  });

  // 8. Polling Unit Delimitation Code Lookup
  await test('Geography: Lookup by delimitation code (/api/v2/geography/polling-units/FC-06-01-043)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/geography/polling-units/FC-06-01-043`);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    const body = await res.json();
    const pu = body.data || body;
    if (pu.delimitationCode !== 'FC-06-01-043') {
      throw new Error(`Unexpected delimitationCode: ${pu.delimitationCode}`);
    }
    const hierarchy = pu.hierarchy || pu;
    if (!hierarchy.state || !hierarchy.lga || !hierarchy.ward) {
      throw new Error('Missing hierarchy rollup (state/lga/ward)');
    }
    console.log(`(Resolved ${pu.name} -> State: ${hierarchy.state.name}, LGA: ${hierarchy.lga.name}, Ward: ${hierarchy.ward.name})`);
  });

  // 9. Authentication: Super Admin Login
  let adminToken = '';
  await test('Auth: Login as Super Admin (admin.super)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'admin.super',
        password: 'SuperAdmin@2027!',
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`HTTP ${res.status}: ${err}`);
    }
    const body = await res.json();
    const payload = body.data || body;
    adminToken = payload.token || payload.sessionToken;
    if (!adminToken) {
      throw new Error(`No session token returned: ${JSON.stringify(body)}`);
    }
    const role = payload.assignments?.[0]?.role || payload.user?.role;
    if (role !== 'SUPER_ADMIN') {
      throw new Error(`Expected SUPER_ADMIN role, got ${role}`);
    }
    console.log(`(Session issued for ${payload.user.fullName}, role=${role})`);
  });

  // 10. Authentication: Presiding Officer Login
  await test('Auth: Login as Presiding Officer (po.amac.pu001)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        loginId: 'po.amac.pu001',
        password: 'ElectionOfficer001@2027!',
      }),
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`HTTP ${res.status}: ${err}`);
    }
    const body = await res.json();
    const payload = body.data || body;
    const poToken = payload.token || payload.sessionToken;
    if (!poToken) {
      throw new Error(`No session token returned: ${JSON.stringify(body)}`);
    }
    const role = payload.assignments?.[0]?.role || payload.user?.role;
    if (role !== 'ELECTION_OFFICER') {
      throw new Error(`Expected ELECTION_OFFICER role, got ${role}`);
    }
    console.log(`(Session issued for ${payload.user.fullName}, role=${role})`);
  });

  // 11. Protected Endpoint using Bearer Token
  await test('Auth: Access protected endpoint (/api/v2/auth/me) with session token', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/auth/me`, {
      headers: {
        'Authorization': `Bearer ${adminToken}`,
      },
    });
    if (!res.ok) {
      const err = await res.text();
      throw new Error(`HTTP ${res.status}: ${err}`);
    }
    const body = await res.json();
    const user = body.data?.user || body.user || body.data || body;
    if (user.loginId !== 'admin.super') {
      throw new Error(`Unexpected user: ${JSON.stringify(user)}`);
    }
    console.log(`(Verified active session for ${user.fullName} [${user.loginId}])`);
  });

  console.log(`\n======================================================`);
  console.log(`SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log(`======================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runVerification().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
