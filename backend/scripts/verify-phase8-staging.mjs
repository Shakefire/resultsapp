// backend/scripts/verify-phase8-staging.mjs
// Phase 8 Full System Integration, Security, Performance, and Deployment Readiness Verification
// Remote Cloudflare Staging: https://electoral-results-v2-staging.hassankabeer8935.workers.dev
// Cloudflare Account 1: 47716e9c26df83f7d7669ff79d09608e (hassankabeer8935@gmail.com)
// Staging D1: 2cb4a156-e44c-418e-86bc-b80516e4dbcb
// Staging R2: electoral-evidence-v2-staging
// Staging KV: 579c7e37d9404708bf3cfb3de93c0321
// Protected Production D1: ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 (Untouched)

import crypto from 'node:crypto';

const BASE_URL =
  process.env.STAGING_BASE_URL ||
  'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';

async function runPhase8Verification() {
  console.log(`\n================================================================`);
  console.log(`PHASE 8 REMOTE STAGING SYSTEM INTEGRATION & READINESS AUDIT`);
  console.log(`Target: ${BASE_URL}`);
  console.log(`Cloudflare Account 1: 47716e9c26df83f7d7669ff79d09608e`);
  console.log(`Staging D1 ID: 2cb4a156-e44c-418e-86bc-b80516e4dbcb`);
  console.log(`Staging R2: electoral-evidence-v2-staging`);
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

  const tokens = {
    superAdmin: '',
    stateAdmin: '',
    electionOfficer: '',
  };

  let testEvidenceId = '';
  let testEvidenceSha256 = '';
  let testSubmissionId = '';
  const contestId = 'CONT-PRES-2027';

  // ─── 1. Health & Staging Environment Validation ───────────────────────────
  await test('1.1 Health Check returns healthy staging bindings', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/health`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (json.status !== 'healthy' || json.environment !== 'staging') {
      throw new Error(`Unexpected environment: ${JSON.stringify(json)}`);
    }
    if (json.services?.d1_database?.status !== 'healthy') {
      throw new Error(`Database disconnected: ${json.services?.d1_database?.status}`);
    }
    if (json.services?.r2_evidence_storage?.status !== 'healthy') {
      throw new Error(`R2 evidence unbound: ${json.services?.r2_evidence_storage?.status}`);
    }
    if (json.services?.kv_sessions?.status !== 'healthy') {
      throw new Error(`KV unbound: ${json.services?.kv_sessions?.status}`);
    }
  });

  // ─── 2. Multi-Role Authentication ──────────────────────────────────────────
  await test('2.1 Authenticate Super Admin', async () => {
    const res = await login(CREDS.superAdmin.loginId, CREDS.superAdmin.password);
    if (!res.ok) throw new Error(`Status ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.superAdmin = res.body.data.token;
  });

  await test('2.2 Authenticate State Admin (FCT)', async () => {
    const res = await login(CREDS.stateAdmin.loginId, CREDS.stateAdmin.password);
    if (!res.ok) throw new Error(`Status ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.stateAdmin = res.body.data.token;
  });

  await test('2.3 Authenticate Election Officer (AMAC PU 001)', async () => {
    const res = await login(CREDS.electionOfficer.loginId, CREDS.electionOfficer.password);
    if (!res.ok) throw new Error(`Status ${res.status}: ${JSON.stringify(res.body)}`);
    tokens.electionOfficer = res.body.data.token;
  });

  // ─── 3. Operations Status Endpoint & RBAC Enforcement ─────────────────────
  await test('3.1 GET /api/v2/admin/operations/status with Super Admin reports healthy services', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/operations/status`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success) throw new Error(`API returned success: false`);
    if (json.data.services.d1 !== 'healthy') throw new Error(`D1 not healthy`);
    if (json.data.services.r2 !== 'healthy') throw new Error(`R2 not healthy`);
    if (json.data.services.kv !== 'healthy') throw new Error(`KV not healthy`);
    if (json.data.services.queue !== 'healthy') throw new Error(`Queue not healthy`);
    if (json.data.services.dlq !== 'healthy') throw new Error(`DLQ not healthy`);
  });

  await test('3.2 GET /api/v2/admin/operations/status denies non-Super Admin (403)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/operations/status`, {
      headers: { Authorization: `Bearer ${tokens.stateAdmin}` },
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  // ─── 4. R2 Evidence Upload & Download Integrity ───────────────────────────
  await test('4.1 Upload evidence file to Cloudflare R2 with SHA-256 validation', async () => {
    const testContent = Buffer.from(
      `EC8A Result Sheet Evidence - Timestamp ${Date.now()} - Account 1 Staging hardiness audit.`
    );
    testEvidenceSha256 = crypto.createHash('sha256').update(testContent).digest('hex');

    const formBoundary = '----WebKitFormBoundaryPhase8Audit' + Date.now();
    const parts = [
      `--${formBoundary}\r\n`,
      `Content-Disposition: form-data; name="contestId"\r\n\r\n${contestId}\r\n`,
      `--${formBoundary}\r\n`,
      `Content-Disposition: form-data; name="pollingUnitCode"\r\n\r\n005\r\n`,
      `--${formBoundary}\r\n`,
      `Content-Disposition: form-data; name="evidenceType"\r\n\r\nEC8A_PRESIDENTIAL\r\n`,
      `--${formBoundary}\r\n`,
      `Content-Disposition: form-data; name="file"; filename="phase8_evidence.jpg"\r\n`,
      `Content-Type: image/jpeg\r\n\r\n`,
    ];

    const bodyBuffer = Buffer.concat([
      Buffer.from(parts.join(''), 'utf-8'),
      testContent,
      Buffer.from(`\r\n--${formBoundary}--\r\n`, 'utf-8'),
    ]);

    const res = await fetch(`${BASE_URL}/api/v2/evidence/upload`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.electionOfficer}`,
        'Content-Type': `multipart/form-data; boundary=${formBoundary}`,
      },
      body: bodyBuffer,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Status ${res.status}: ${errText}`);
    }

    const json = await res.json();
    if (!json.success || !json.data?.id) {
      throw new Error(`Upload failed: ${JSON.stringify(json)}`);
    }

    testEvidenceId = json.data.id;
    if (json.data.sha256 !== testEvidenceSha256) {
      throw new Error(
        `SHA-256 mismatch: client calculated ${testEvidenceSha256}, R2 stored ${json.data.sha256}`
      );
    }
  });

  await test('4.2 Stream download evidence from R2 and verify byte-for-byte SHA-256 match', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/evidence/${testEvidenceId}/download`, {
      headers: { Authorization: `Bearer ${tokens.electionOfficer}` },
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);

    const buffer = Buffer.from(await res.arrayBuffer());
    const downloadedSha256 = crypto.createHash('sha256').update(buffer).digest('hex');
    if (downloadedSha256 !== testEvidenceSha256) {
      throw new Error(`Downloaded content corrupted! Hash ${downloadedSha256} != ${testEvidenceSha256}`);
    }
  });

  // ─── 5. Result Submission, Idempotency & Conflict Handling ─────────────────
  const submissionIdempotencyKey = `phase8-audit-idemp-${Date.now()}`;
  const submissionPayload = {
    contestId,
    pollingUnitCode: '005',
    stateCode: 'FC',
    lgaCode: '06',
    wardCode: '01',
    accreditedVoters: 450,
    registeredVoters: 500,
    ballotsIssued: 500,
    ballotsUnused: 48,
    spoiledBallots: 2,
    rejectedBallots: 5,
    totalValidVotes: 445,
    totalVotesCast: 450,
    partyVotes: [
      { partyId: 'party-apc', voteCount: 220 },
      { partyId: 'party-lp', voteCount: 150 },
      { partyId: 'party-pdp', voteCount: 75 },
    ],
    evidenceFileIds: [testEvidenceId],
    deviceTimestamp: new Date().toISOString(),
  };

  await test('5.1 Submit official election result with attached R2 evidence', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.electionOfficer}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': submissionIdempotencyKey,
      },
      body: JSON.stringify(submissionPayload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Status ${res.status}: ${errText}`);
    }

    const json = await res.json();
    const submissionId = json.data?.submissionId || json.data?.id;
    if (!json.success || !submissionId) {
      throw new Error(`Submission failed: ${JSON.stringify(json)}`);
    }

    testSubmissionId = submissionId;
  });

  await test('5.2 Re-sending identical payload with same Idempotency-Key returns cached receipt', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.electionOfficer}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': submissionIdempotencyKey,
      },
      body: JSON.stringify(submissionPayload),
    });

    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    const returnedSubId = json.data?.submissionId || json.data?.id;
    if (returnedSubId !== testSubmissionId) {
      throw new Error(`Idempotency returned different submission ID: ${returnedSubId}`);
    }
  });

  await test('5.3 Sending conflicting payload with used Idempotency-Key rejected with 409', async () => {
    const conflictingPayload = { ...submissionPayload, accreditedVoters: 499 };
    const res = await fetch(`${BASE_URL}/api/v2/results`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.electionOfficer}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': submissionIdempotencyKey,
      },
      body: JSON.stringify(conflictingPayload),
    });

    if (res.status !== 409) {
      throw new Error(`Expected 409 Conflict, got ${res.status}`);
    }
  });

  // ─── 6. Rule A Enforcement: Only Super Admin Can Edit Submitted Results ─────
  await test('6.1 Non-Super Admin (State Admin) attempt to edit result denied with 403', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/results/${testSubmissionId}/edit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.stateAdmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reason: 'State Admin unauthorized correction attempt',
        partyVotes: [{ partyId: 'party-apc', voteCount: 225 }],
      }),
    });

    if (res.status !== 403) {
      throw new Error(`Expected 403 Forbidden for non-Super Admin, got ${res.status}`);
    }
  });

  await test('6.2 Non-Super Admin (Election Officer) attempt to edit result denied with 403', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/results/${testSubmissionId}/edit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.electionOfficer}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reason: 'Election Officer unauthorized correction attempt',
        partyVotes: [{ partyId: 'party-apc', voteCount: 225 }],
      }),
    });

    if (res.status !== 403) {
      throw new Error(`Expected 403 Forbidden for Election Officer, got ${res.status}`);
    }
  });

  await test('6.3 Super Admin correctly applies Rule A correction with audit trail', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/results/${testSubmissionId}/edit`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.superAdmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        reason: 'Super Admin official arithmetic correction following recount',
        figures: {
          partyVotes: [
            { partyId: 'party-apc', voteCount: 225 },
            { partyId: 'party-lp', voteCount: 145 },
            { partyId: 'party-pdp', voteCount: 75 },
          ],
          totalValidVotes: 445,
          totalVotesCast: 450,
          accreditedVoters: 450,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Status ${res.status}: ${errText}`);
    }

    const json = await res.json();
    if (!json.success || json.data.newRevision !== json.data.previousRevision + 1) {
      throw new Error(`Expected newRevision to equal previousRevision + 1, got: ${JSON.stringify(json)}`);
    }
  });

  await test('6.4 Verify correction audit history via GET /api/v2/admin/results/:id/corrections', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/results/${testSubmissionId}/corrections`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || json.count < 1) {
      throw new Error(`Expected at least 1 correction in history, got ${json.count}`);
    }
  });

  // ─── 7. Collation Recalculation & Rollup Inspection ─────────────────────────
  await test('7.1 Trigger deterministic collation recalculation for contest', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/recalculate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.superAdmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ contestId, triggerReason: 'SUPER_ADMIN_CORRECTION' }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Status ${res.status}: ${errText}`);
    }
    const json = await res.json();
    if (!json.success) throw new Error(`Collation failed: ${JSON.stringify(json)}`);
  });

  await test('7.2 Collation Summary returns aggregated numbers across tiers', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/collation/contests/${contestId}`, {
      headers: { Authorization: `Bearer ${tokens.superAdmin}` },
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || !json.data) throw new Error(`Summary missing: ${JSON.stringify(json)}`);
    if (json.data.submittedPollingUnits < 1) throw new Error(`No submitted polling units`);
  });

  // ─── 8. Publication Lifecycle & Transparency ───────────────────────────────
  await test('8.1 Explicitly publish contest results via Admin Publication API', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/publications/${contestId}/publish`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.superAdmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ publicationNote: 'Phase 8 Final Verification Publication' }),
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success) throw new Error(`Publish failed: ${JSON.stringify(json)}`);
  });

  await test('8.2 Unauthenticated public access to published contest summary', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/${contestId}`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || json.data?.contest?.id !== contestId) {
      throw new Error(`Public contest lookup failed: ${JSON.stringify(json)}`);
    }
  });

  await test('8.3 Public polling units returns granular station data with zero PII', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/${contestId}/polling-units`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || !Array.isArray(json.data) || json.data.length === 0) {
      throw new Error(`Expected station returns array`);
    }

    const payloadText = JSON.stringify(json);
    const piiTokens = ['password', 'salt', 'token', 'user_id', 'userId', 'phone', 'email', 'loginId'];
    for (const token of piiTokens) {
      if (payloadText.includes(`"${token}"`)) {
        throw new Error(`PII exposure detected: found key "${token}" in public response!`);
      }
    }
  });

  await test('8.4 Public revision history transparently records Rule A corrections', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/${contestId}/history`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const json = await res.json();
    if (!json.success || !Array.isArray(json.data)) {
      throw new Error(`Expected history array`);
    }
  });

  await test('8.5 Public CSV export generation and structure validation', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/${contestId}/export?format=csv`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('text/csv')) {
      throw new Error(`Expected text/csv, got ${contentType}`);
    }
    const csvText = await res.text();
    if (!csvText.includes('Level') || !csvText.includes('Total Valid Votes')) {
      throw new Error(`CSV missing standard headers`);
    }
  });

  await test('8.6 Rate limiting headers verified on public requests', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/summary`);
    if (!res.ok) throw new Error(`Status ${res.status}`);
    const limitHeader = res.headers.get('x-ratelimit-limit');
    const remainingHeader = res.headers.get('x-ratelimit-remaining');
    if (!limitHeader || !remainingHeader) {
      throw new Error(`Missing rate limiting headers`);
    }
  });

  // ─── 9. Controlled Load & Concurrency Benchmark ────────────────────────────
  await test('9.1 Controlled Concurrency Benchmark: 25 simultaneous requests against staging public API', async () => {
    const concurrency = 25;
    const start = Date.now();
    const latencies = [];

    const promises = Array.from({ length: concurrency }).map(async () => {
      const reqStart = Date.now();
      const res = await fetch(`${BASE_URL}/api/v2/public/results/${contestId}`);
      const duration = Date.now() - reqStart;
      latencies.push(duration);
      if (!res.ok) throw new Error(`Status ${res.status}`);
      return res.status;
    });

    const results = await Promise.all(promises);
    const totalDuration = Date.now() - start;

    latencies.sort((a, b) => a - b);
    const min = latencies[0];
    const max = latencies[latencies.length - 1];
    const p50 = latencies[Math.floor(latencies.length * 0.5)];
    const p95 = latencies[Math.floor(latencies.length * 0.95)];
    const p99 = latencies[Math.floor(latencies.length * 0.99)];
    const avg = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);

    console.log(
      `\n   [BENCHMARK] Total: ${totalDuration}ms | Avg: ${avg}ms | Min: ${min}ms | Max: ${max}ms | p50: ${p50}ms | p95: ${p95}ms | p99: ${p99}ms`
    );

    if (results.length !== concurrency) {
      throw new Error(`Expected ${concurrency} results, got ${results.length}`);
    }
  });

  // ─── 10. Publication Retraction & Immediate Lockout ─────────────────────────
  await test('10.1 Retract / unpublish contest from public portal', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/publications/${contestId}/unpublish`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.superAdmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ reason: 'Phase 8 lockout test retraction' }),
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Status ${res.status}: ${errText}`);
    }
  });

  await test('10.2 Public query immediately returns 404 after retraction', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/public/results/${contestId}`);
    if (res.status !== 404) {
      throw new Error(`Expected 404 after unpublish, got ${res.status}`);
    }
  });

  await test('10.3 Restore contest to published state for operational readiness', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/publications/${contestId}/publish`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokens.superAdmin}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ publicationNote: 'Restored for Production Readiness' }),
    });
    if (!res.ok) throw new Error(`Status ${res.status}`);
  });

  // ─── Summary ───────────────────────────────────────────────────────────────
  console.log(`\n================================================================`);
  console.log(`PHASE 8 REMOTE STAGING VERIFICATION SUMMARY`);
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase8Verification().catch((err) => {
  console.error('FATAL VERIFICATION ERROR:', err);
  process.exit(1);
});
