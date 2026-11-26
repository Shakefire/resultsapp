// backend/scripts/verify-phase5-staging.mjs
// Comprehensive Phase 5 Offline Functionality & Synchronization Verification
// Targets remote Cloudflare staging: https://electoral-results-v2-staging.hassankabeer8935.workers.dev

import crypto from 'node:crypto';

const BASE_URL = process.env.STAGING_BASE_URL || 'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';

async function runPhase5Verification() {
  console.log(`\n================================================================`);
  console.log(`PHASE 5 REMOTE STAGING VERIFICATION ON CLOUDFLARE`);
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

  // ─── 1. Authenticate Roles ──────────────────────────────────────────────────
  await test('Auth: Authenticate Super Admin', async () => {
    const res = await login(CREDS.superAdmin.loginId, CREDS.superAdmin.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    superAdminToken = res.body.data.token;
  });

  await test('Auth: Authenticate Election Officer', async () => {
    const res = await login(CREDS.poOfficer.loginId, CREDS.poOfficer.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    eoToken = res.body.data.token;
  });

  // ─── 2. Offline Data Pre-Population (/api/v2/sync/pull) ──────────────────────
  let cachedAssignments = [];
  let cachedElections = [];
  let cachedContests = [];
  let cachedParties = [];

  await test('Sync Pull: Pre-populates duty assignments, elections, contests & parties', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/sync/pull`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${eoToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.success || !json.data) throw new Error('Invalid pull response format');

    cachedAssignments = json.data.assignments;
    cachedElections = json.data.elections;
    cachedContests = json.data.contests;
    cachedParties = json.data.parties;

    if (cachedAssignments.length === 0) throw new Error('Expected at least one active assignment');
    if (cachedElections.length === 0) throw new Error('Expected at least one open election');
    if (cachedContests.length === 0) throw new Error('Expected at least one contest');
    if (cachedParties.length < 3) throw new Error('Expected at least 3 political parties');

    // Confirm assigned delimitation code
    const pu001Assignment = cachedAssignments.find((a) => a.delimitationCode === 'FC-06-01-001');
    if (!pu001Assignment) throw new Error('Expected duty assignment for FC-06-01-001');
  });

  // ─── 3. Revalidation Endpoint (/api/v2/sync/revalidate) ───────────────────────
  await test('Sync Revalidate: Confirms valid officer assignment and contest status', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/sync/revalidate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.success || !json.valid) throw new Error(`Revalidation expected valid: true, got ${JSON.stringify(json)}`);
  });

  await test('Sync Revalidate: Rejects unassigned polling unit for election officer', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/sync/revalidate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '999', // Not assigned to this officer
      }),
    });
    const json = await res.json();
    if (json.valid !== false) {
      throw new Error(`Expected valid: false for unassigned PU, got HTTP ${res.status}: ${JSON.stringify(json)}`);
    }
  });

  // ─── 4. Scenario A: Offline Draft Math Validation ────────────────────────────
  await test('Scenario A: Mathematical validation rejects over-voting (totalVotesCast > accredited)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 500,
        accreditedVoters: 250,
        rejectedBallots: 10,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 160 },
          { partyId: 'party-lp', voteCount: 100 },
        ], // 160 + 100 + 10 = 270 > 250
      }),
    });
    const json = await res.json();
    if (json.valid !== false) {
      throw new Error(`Expected valid: false for over-voting, got HTTP ${res.status}: ${JSON.stringify(json)}`);
    }
    const hasErrorCode = json.error?.code === 'OVER_VOTING_DETECTED' || (json.errors && json.errors.some((e) => e.code === 'OVER_VOTING_DETECTED'));
    if (!hasErrorCode) {
      throw new Error(`Expected OVER_VOTING_DETECTED error code, got ${JSON.stringify(json)}`);
    }
  });

  // ─── 5. Scenario B: Conflict Detection on Authoritative Server ───────────────
  await test('Scenario B: Staging rejects duplicate result submission with 409 CONFLICT', async () => {
    // PU 001 is already submitted; attempting duplicate submission must return 409
    const res = await fetch(`${BASE_URL}/api/v2/results`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 500,
        accreditedVoters: 300,
        rejectedBallots: 5,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 180 },
          { partyId: 'party-lp', voteCount: 115 },
        ],
      }),
    });
    const json = await res.json();
    if (res.status !== 409) {
      throw new Error(`Expected HTTP 409 for conflict, got HTTP ${res.status}: ${JSON.stringify(json)}`);
    }
    if (json.error?.code !== 'CONFLICT_SUBMISSION_EXISTS') {
      throw new Error(`Expected CONFLICT_SUBMISSION_EXISTS error code, got ${JSON.stringify(json)}`);
    }
  });

  // ─── 6. Scenario C: Idempotent Retries & Payload Mismatch Protection ─────────
  // We use Super Admin to submit for a distinct PU in CONT-PRES-2027 to verify full idempotent cycle
  const uniqueKey = `IDEM-P5-STAGING-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const puNum = 200 + (Math.floor(Date.now() / 1000) % 700);
  const distinctPuCode = String(puNum).padStart(3, '0');
  let originalConfirmationCode = '';

  const initialPayload = {
    contestId: 'CONT-PRES-2027',
    stateCode: 'FC',
    lgaCode: '06',
    wardCode: '01',
    pollingUnitCode: distinctPuCode,
    registeredVoters: 500,
    accreditedVoters: 240,
    rejectedBallots: 5,
    partyVotes: [
      { partyId: 'party-apc', voteCount: 135 },
      { partyId: 'party-lp', voteCount: 100 },
    ],
  };

  await test('Scenario C: Initial submission with Idempotency-Key returns 201 Created or 200 OK', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': uniqueKey,
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify(initialPayload),
    });
    const json = await res.json();
    if (res.status === 201 || res.status === 200) {
      if (!json.data.confirmationCode.startsWith('INEC-EC8A-')) {
        throw new Error(`Invalid confirmation code format: ${json.data.confirmationCode}`);
      }
      originalConfirmationCode = json.data.confirmationCode;
    } else {
      throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    }
  });

  if (originalConfirmationCode) {
    await test('Scenario C: Re-transmitting identical payload returns identical receipt without duplicate', async () => {
      const res = await fetch(`${BASE_URL}/api/v2/results`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': uniqueKey,
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify(initialPayload),
      });
      const json = await res.json();
      if (res.status !== 201 && res.status !== 200) {
        throw new Error(`Expected HTTP 200/201, got ${res.status}: ${JSON.stringify(json)}`);
      }
      if (json.data.confirmationCode !== originalConfirmationCode) {
        throw new Error(`Confirmation code mismatch on idempotent retry! Original: ${originalConfirmationCode}, Returned: ${json.data.confirmationCode}`);
      }
    });

    await test('Scenario C: Re-transmitting same key with modified figures returns 409 IDEMPOTENCY_KEY_PAYLOAD_MISMATCH', async () => {
      const conflictingPayload = {
        ...initialPayload,
        accreditedVoters: 250, // Modified from 240
        partyVotes: [
          { partyId: 'party-apc', voteCount: 145 },
          { partyId: 'party-lp', voteCount: 100 },
        ],
      };
      const res = await fetch(`${BASE_URL}/api/v2/results`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': uniqueKey,
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify(conflictingPayload),
      });
      const json = await res.json();
      if (res.status !== 409) {
        throw new Error(`Expected HTTP 409 for payload mismatch, got ${res.status}: ${JSON.stringify(json)}`);
      }
      if (json.error?.code !== 'IDEMPOTENCY_KEY_PAYLOAD_MISMATCH') {
        throw new Error(`Expected IDEMPOTENCY_KEY_PAYLOAD_MISMATCH, got ${JSON.stringify(json)}`);
      }
    });
  }

  // ─── 7. Scenario D: Evidence Upload & Server-side SHA-256 Verification in R2 ─
  let uploadedEvidenceId = '';
  let calculatedSha256 = '';

  await test('Scenario D: Upload offline evidence image to staging R2 with SHA-256 calculation', async () => {
    const mockImageBytes = Buffer.from('INEC-OFFICIAL-EC8A-RESULT-SHEET-IMAGE-BYTES-PHASE5-STAGING');
    calculatedSha256 = crypto.createHash('sha256').update(mockImageBytes).digest('hex');
    const base64Content = mockImageBytes.toString('base64');

    const res = await fetch(`${BASE_URL}/api/v2/evidence/upload`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        fileBase64: base64Content,
        mimeType: 'image/jpeg',
        evidenceType: 'result_photo',
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        latitude: 9.05785,
        longitude: 7.49508,
        accuracyMeters: 4.8,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    uploadedEvidenceId = json.data.id || json.data.evidenceId;
    if (!uploadedEvidenceId) throw new Error('No evidence ID returned');
    if (json.data.sha256 !== calculatedSha256) {
      throw new Error(`SHA-256 mismatch! Expected: ${calculatedSha256}, Got: ${json.data.sha256}`);
    }
  });

  await test('Scenario D: Authoritative server-side SHA-256 verification against R2 binary', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/evidence/${uploadedEvidenceId}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data?.verificationStatus !== 'verified') {
      throw new Error(`Expected verificationStatus: verified, got ${JSON.stringify(json)}`);
    }
    if (json.data?.sha256 !== calculatedSha256) {
      throw new Error(`Checksum discrepancy! Expected ${calculatedSha256}, got ${json.data?.sha256}`);
    }
  });

  // ─── 8. Scenario E: Territorial Access Control Enforcement (403) ──────────────
  await test('Scenario E: Officer submission for unassigned polling unit is rejected with 403', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '099', // Not assigned to this officer
        registeredVoters: 500,
        accreditedVoters: 200,
        rejectedBallots: 5,
        partyVotes: [{ partyId: 'party-apc', voteCount: 195 }],
      }),
    });
    const json = await res.json();
    if (res.status !== 403) {
      throw new Error(`Expected HTTP 403 for unassigned PU, got HTTP ${res.status}: ${JSON.stringify(json)}`);
    }
    if (json.error?.code !== 'FORBIDDEN_ASSIGNMENT') {
      throw new Error(`Expected FORBIDDEN_ASSIGNMENT code, got ${JSON.stringify(json)}`);
    }
  });

  // ─── 9. Scenario F: Session Expiry (401 Handling) ────────────────────────────
  await test('Scenario F: Request with invalid or expired token is rejected with 401 UNAUTHORIZED', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/sync/pull`, {
      method: 'GET',
      headers: { Authorization: 'Bearer invalid-expired-token-xyz' },
    });
    if (res.status !== 401) {
      throw new Error(`Expected HTTP 401 for expired token, got ${res.status}`);
    }
  });

  // ─── 10. Batch Status Sync Query (/api/v2/sync/status) ───────────────────────
  await test('Batch Sync Status: Accurately reports submitted vs not_submitted across polling units', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/sync/status`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        items: [
          { contestId: 'CONT-PRES-2027', stateCode: 'FC', lgaCode: '06', wardCode: '01', pollingUnitCode: '001' },
          { contestId: 'CONT-PRES-2027', stateCode: 'FC', lgaCode: '06', wardCode: '01', pollingUnitCode: '999' },
        ],
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.data.items || json.data.items.length !== 2) throw new Error('Expected 2 status items');

    const pu001Status = json.data.items.find((i) => i.delimitationCode === 'FC-06-01-001');
    const pu999Status = json.data.items.find((i) => i.delimitationCode === 'FC-06-01-999');

    if (!pu001Status || pu001Status.status !== 'submitted') {
      throw new Error(`Expected PU 001 to be submitted, got ${JSON.stringify(pu001Status)}`);
    }
    if (!pu999Status || pu999Status.status !== 'not_submitted') {
      throw new Error(`Expected PU 999 to be not_submitted, got ${JSON.stringify(pu999Status)}`);
    }
  });

  console.log(`\n================================================================`);
  console.log(`PHASE 5 REMOTE STAGING VERIFICATION SUMMARY`);
  console.log(`Total Tests: ${passed + failed}`);
  console.log(`Passed:      ${passed}`);
  console.log(`Failed:      ${failed}`);
  console.log(`Status:      ${failed === 0 ? 'ALL VERIFICATIONS PASSED ✅' : 'FAILURES DETECTED ❌'}`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase5Verification().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
