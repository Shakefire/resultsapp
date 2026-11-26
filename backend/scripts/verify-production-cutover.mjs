// backend/scripts/verify-production-cutover.mjs
// Production Cutover Smoke Verification Script for Smart Electoral Results V2
// Target: https://electoral-results-v2.hassankabeer8935.workers.dev

import { execSync } from 'node:child_process';

const BASE_URL = 'https://electoral-results-v2.hassankabeer8935.workers.dev';
const PROD_D1_ID = 'ef9179fa-7c3c-4509-94a5-ea8ddd5428c9';
const PROD_D1_NAME = 'electoral-results-v2';

let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

function report(name, passed, detail = '') {
  totalTests++;
  if (passed) {
    passedTests++;
    console.log(`✅ [PASS] ${name}${detail ? ` (${detail})` : ''}`);
  } else {
    failedTests++;
    console.error(`❌ [FAIL] ${name}${detail ? ` — Error: ${detail}` : ''}`);
  }
}

async function runSmokeTests() {
  console.log('================================================================');
  console.log('SMART ELECTORAL RESULTS V2 — PRODUCTION CUTOVER SMOKE VERIFICATION');
  console.log(`Target: ${BASE_URL}`);
  console.log(`Production D1 ID: ${PROD_D1_ID} (${PROD_D1_NAME})`);
  console.log(`Timestamp: ${new Date().toISOString()}`);
  console.log('================================================================\n');

  // ── TEST 1: Service Health & Bindings ──────────────────────────────────────────
  try {
    const res = await fetch(`${BASE_URL}/health`);
    const data = await res.json();
    const isHealthy =
      res.status === 200 &&
      data.status === 'healthy' &&
      data.environment === 'production' &&
      data.services?.d1_database?.status === 'healthy' &&
      data.services?.r2_evidence_storage?.status === 'healthy' &&
      data.services?.kv_sessions?.status === 'healthy' &&
      data.services?.queues?.collation_alerts === 'healthy' &&
      data.services?.queues?.collation_dlq === 'healthy';

    report(
      'Production Health & Service Bindings Check',
      isHealthy,
      `Env: ${data.environment}, D1: ${data.services?.d1_database?.status}, R2: ${data.services?.r2_evidence_storage?.status}, KV: ${data.services?.kv_sessions?.status}`
    );
  } catch (err) {
    report('Production Health & Service Bindings Check', false, err.message);
  }

  // ── TEST 2: Public Results Access Domain & Rate Limiting ─────────────────────
  try {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/summary`);
    const rateLimit = res.headers.get('x-ratelimit-limit');
    const rateRemaining = res.headers.get('x-ratelimit-remaining');
    const data = await res.json();

    const isSuccess = res.status === 200 && data.success === true && rateLimit !== null;
    report(
      'Public Results Portal Access (Unauthenticated) & Rate Limiting',
      isSuccess,
      `RateLimit: ${rateLimit}, Remaining: ${rateRemaining}`
    );
  } catch (err) {
    report('Public Results Portal Access', false, err.message);
  }

  // ── TEST 3: Domain Separation — Anonymous Rejection on Internal Routes ───────
  const internalEndpoints = [
    { name: 'Results Collection API', path: '/api/v2/results', method: 'GET' },
    { name: 'Admin Notifications API', path: '/api/v2/admin/notifications', method: 'GET' },
    { name: 'Audit Logs API', path: '/api/v2/admin/audit-logs', method: 'GET' },
    { name: 'Operations Status API', path: '/api/v2/admin/operations/status', method: 'GET' },
  ];

  for (const ep of internalEndpoints) {
    try {
      const res = await fetch(`${BASE_URL}${ep.path}`, { method: ep.method });
      report(
        `Domain Separation: Anonymous request to ${ep.name} rejected with 401`,
        res.status === 401,
        `Status: ${res.status}`
      );
    } catch (err) {
      report(`Domain Separation: Anonymous request to ${ep.name}`, false, err.message);
    }
  }

  // ── TEST 4: Public Self-Service Lockdown ──────────────────────────────────────
  try {
    const regRes = await fetch(`${BASE_URL}/api/v2/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: 'anon_hacker', password: 'Password123!' }),
    });
    const regData = await regRes.json();
    report(
      'Public Registration Endpoint Strictly Disabled (403)',
      regRes.status === 403 && regData.error?.code === 'PUBLIC_REGISTRATION_FORBIDDEN',
      `Code: ${regData.error?.code}`
    );

    const forgotRes = await fetch(`${BASE_URL}/api/v2/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: 'admin.super' }),
    });
    const forgotData = await forgotRes.json();
    report(
      'Public Password Reset Self-Service Strictly Disabled (403)',
      forgotRes.status === 403 && forgotData.error?.code === 'PUBLIC_PASSWORD_RESET_FORBIDDEN',
      `Code: ${forgotData.error?.code}`
    );
  } catch (err) {
    report('Public Self-Service Lockdown', false, err.message);
  }

  // ── TEST 5: Public Serializer Zero-PII Guarantee ──────────────────────────────
  try {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/summary`);
    const rawText = await res.text();
    const hasPii =
      rawText.includes('passwordHash') ||
      rawText.includes('passwordSalt') ||
      rawText.includes('phoneNumber') ||
      rawText.includes('objectKey') ||
      rawText.includes('sessionToken');

    report('Public Response Serializer Zero-PII Leakage Verification', !hasPii);
  } catch (err) {
    report('Public Response Serializer Zero-PII Leakage', false, err.message);
  }

  // ── TEST 6: Super Admin Authentication & Gate Verification ────────────────────
  let superAdminToken = null;
  try {
    const loginRes = await fetch(`${BASE_URL}/api/v2/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ loginId: 'admin.super', password: 'SuperAdmin@2027!' }),
    });
    const loginData = await loginRes.json();
    if (loginRes.status === 200 && loginData.success) {
      superAdminToken = loginData.data?.token;
      report('Super Admin Authentication', true, `User: ${loginData.data?.user?.loginId}`);
    } else {
      report('Super Admin Authentication', false, JSON.stringify(loginData));
    }
  } catch (err) {
    report('Super Admin Authentication', false, err.message);
  }

  if (superAdminToken) {
    // ── TEST 7: Super Admin Production Submission Lockdown (Gate 1) ────────────
    try {
      const subRes1 = await fetch(`${BASE_URL}/api/v2/results`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({
          contestId: 'CONT-PRES-2027',
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
          pollingUnitCode: '001',
          registeredVoters: 500,
          accreditedVoters: 250,
          rejectedBallots: 5,
          partyVotes: [{ partyId: 'party-apc', voteCount: 245 }],
        }),
      });
      const subData1 = await subRes1.json();
      report(
        'Gate 1: Super Admin Forbidden from Submitting Results on /api/v2/results (403)',
        subRes1.status === 403 && subData1.error?.code === 'FORBIDDEN_ROLE',
        `Status: ${subRes1.status}, Code: ${subData1.error?.code}`
      );

      const subRes2 = await fetch(`${BASE_URL}/api/v2/results/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({
          contestId: 'CONT-PRES-2027',
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
          pollingUnitCode: '001',
          registeredVoters: 500,
          accreditedVoters: 250,
          rejectedBallots: 5,
          partyVotes: [{ partyId: 'party-apc', voteCount: 245 }],
        }),
      });
      const subData2 = await subRes2.json();
      report(
        'Gate 1: Super Admin Forbidden from Submitting on /api/v2/results/submit Alias (403)',
        subRes2.status === 403 && subData2.error?.code === 'FORBIDDEN_ROLE',
        `Status: ${subRes2.status}, Code: ${subData2.error?.code}`
      );
    } catch (err) {
      report('Gate 1: Super Admin Submission Lockdown', false, err.message);
    }

    // ── TEST 8: Super Admin Operational Visibility & DLQ Inspection ────────────
    try {
      const opsRes = await fetch(`${BASE_URL}/api/v2/admin/operations/status`, {
        headers: { Authorization: `Bearer ${superAdminToken}` },
      });
      const opsData = await opsRes.json();
      report(
        'Operational Visibility: GET /api/v2/admin/operations/status (200)',
        opsRes.status === 200 && opsData.success === true,
        `D1: ${opsData.data?.services?.d1}, Open Anomalies: ${opsData.data?.operations?.openAnomaliesCount}`
      );

      const dlqRes = await fetch(`${BASE_URL}/api/v2/admin/collation/dlq`, {
        headers: { Authorization: `Bearer ${superAdminToken}` },
      });
      const dlqData = await dlqRes.json();
      report(
        'Operational Visibility: GET /api/v2/admin/collation/dlq (200)',
        dlqRes.status === 200 && dlqData.success === true,
        `DLQ Status: ${dlqData.data?.status}, Failed Jobs: ${dlqData.data?.failedJobsCount}`
      );
    } catch (err) {
      report('Operational Visibility & DLQ Inspection', false, err.message);
    }

    // ── TEST 9: In-Platform Notifications Query ────────────────────────────────
    try {
      const notifRes = await fetch(`${BASE_URL}/api/v2/admin/notifications`, {
        headers: { Authorization: `Bearer ${superAdminToken}` },
      });
      const notifData = await notifRes.json();
      report(
        'In-Platform Notification Feed Query (200)',
        notifRes.status === 200 && notifData.success === true,
        `Notifications count: ${notifData.count}`
      );
    } catch (err) {
      report('In-Platform Notification Feed Query', false, err.message);
    }

    // ── TEST 10: Anti-Escalation: Super Admin Cannot be Created via API ────────
    try {
      const escRes = await fetch(`${BASE_URL}/api/v2/admin/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({
          loginId: `super.rogue.${Date.now()}`,
          fullName: 'Rogue Admin',
          role: 'SUPER_ADMIN',
        }),
      });
      const escData = await escRes.json();
      report(
        'Anti-Escalation: SUPER_ADMIN Account Creation via API Forbidden (403)',
        escRes.status === 403,
        `Status: ${escRes.status}, Message: ${escData.error?.message?.slice(0, 50)}...`
      );
    } catch (err) {
      report('Anti-Escalation Check', false, err.message);
    }
  }

  // ── TEST 11: Production Database Audit Immutability Triggers ────────────────
  try {
    const rawOut = execSync(
      `npx --prefix backend wrangler d1 execute ${PROD_D1_NAME} --remote --json --command="SELECT name FROM sqlite_master WHERE type='trigger' AND name LIKE 'prevent_audit_events_%' ORDER BY name;"`,
      { encoding: 'utf8' }
    );
    const parsed = JSON.parse(rawOut);
    const triggers = parsed[0]?.results?.map((r) => r.name) || [];
    const hasTriggers =
      triggers.includes('prevent_audit_events_update') &&
      triggers.includes('prevent_audit_events_delete');

    report(
      'Database Security: Migration 0002 Audit Immutability SQLite Triggers Active',
      hasTriggers,
      triggers.join(', ')
    );
  } catch (err) {
    report('Database Security: Audit Immutability Triggers', false, err.message);
  }

  // ── SUMMARY ──────────────────────────────────────────────────────────────────
  console.log('\n================================================================');
  console.log('PRODUCTION CUTOVER SMOKE VERIFICATION SUMMARY');
  console.log(`Total Checks: ${totalTests}`);
  console.log(`Passed:       ${passedTests}`);
  console.log(`Failed:       ${failedTests}`);
  console.log('================================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runSmokeTests().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
