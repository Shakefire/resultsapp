// backend/scripts/verify-phase4-staging.mjs
// Comprehensive Phase 4 Result Capture, Evidence Management & Rule A Verification
// Targets remote Cloudflare staging: https://electoral-results-v2-staging.hassankabeer8935.workers.dev

const BASE_URL = process.env.STAGING_BASE_URL || 'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';

async function runPhase4Verification() {
  console.log(`\n================================================================`);
  console.log(`PHASE 4 REMOTE STAGING VERIFICATION ON CLOUDFLARE`);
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
    stateAdminLA: { loginId: 'admin.state.lagos', password: 'StateAdminLA@2027!' },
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
  let lagosAdminToken = '';

  // 1. Authenticate Roles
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

  await test('Auth: Authenticate Lagos State Admin', async () => {
    const res = await login(CREDS.stateAdminLA.loginId, CREDS.stateAdminLA.password);
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(res.body)}`);
    lagosAdminToken = res.body.data.token;
  });

  // 2. Result Validation Tests (/api/v2/results/validate)
  await test('Validation: Valid result figures pass validation (POST /results/validate)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 500,
        accreditedVoters: 300,
        rejectedBallots: 10,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 160 },
          { partyId: 'party-pdp', voteCount: 130 },
        ],
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.valid || json.summary.totalValidVotes !== 290 || json.summary.totalVotesCast !== 300) {
      throw new Error(`Unexpected validation response: ${JSON.stringify(json)}`);
    }
  });

  await test('Validation: Rejects over-voting (total votes cast > accredited voters)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 500,
        accreditedVoters: 200,
        rejectedBallots: 10,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 150 },
          { partyId: 'party-pdp', voteCount: 80 },
        ],
      }),
    });
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
    const json = await res.json();
    if (json.error.code !== 'OVER_VOTING_DETECTED') throw new Error(`Expected OVER_VOTING_DETECTED, got ${json.error.code}`);
  });

  await test('Validation: Rejects negative vote figures', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 500,
        accreditedVoters: 300,
        rejectedBallots: 10,
        partyVotes: [{ partyId: 'party-apc', voteCount: -5 }],
      }),
    });
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
  });

  await test('Validation: Rejects duplicate party entries (DUPLICATE_PARTY_ENTRY)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 500,
        accreditedVoters: 300,
        rejectedBallots: 10,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 150 },
          { partyId: 'party-apc', voteCount: 50 },
        ],
      }),
    });
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
    const json = await res.json();
    if (json.error.code !== 'DUPLICATE_PARTY_ENTRY') throw new Error(`Expected DUPLICATE_PARTY_ENTRY, got ${json.error.code}`);
  });

  await test('Validation: Ordinary PU requires registeredVoters > 0, while provisional allows 0', async () => {
    // 1. Ordinary with 0 registered voters -> rejected 400
    const res1 = await fetch(`${BASE_URL}/api/v2/results/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 0,
        accreditedVoters: 0,
        rejectedBallots: 0,
        partyVotes: [{ partyId: 'party-apc', voteCount: 0 }],
        isProvisional: false,
      }),
    });
    if (res1.status !== 400) throw new Error(`Expected 400, got ${res1.status}`);

    // 2. Explicitly provisional record with 0 registered voters -> permitted 200
    const res2 = await fetch(`${BASE_URL}/api/v2/results/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 0,
        accreditedVoters: 0,
        rejectedBallots: 0,
        partyVotes: [{ partyId: 'party-apc', voteCount: 0 }],
        isProvisional: true,
      }),
    });
    if (res2.status !== 200) throw new Error(`Expected 200 for provisional, got ${res2.status}`);
  });

  // 3. Evidence Upload Session & R2 Integration
  let sessionId = '';
  await test('Evidence: Officer creates upload session (POST /api/v2/evidence/upload-sessions)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/evidence/upload-sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        purpose: 'result_photo',
        contentType: 'image/jpeg',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        contestId: 'CONT-PRES-2027',
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    sessionId = json.data.sessionId;
    if (!sessionId || !json.data.objectKey) throw new Error('Missing session ID or objectKey');
  });

  let uploadedPhotoId = '';
  let uploadedPhotoSha256 = '';
  const mockPhotoBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x12, 0x34]);

  await test('Evidence: Upload photo to Cloudflare R2 staging bucket (POST /api/v2/evidence/upload)', async () => {
    const base64Content = Buffer.from(mockPhotoBytes).toString('base64');
    const res = await fetch(`${BASE_URL}/api/v2/evidence/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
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
        accuracyMeters: 4.2,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    uploadedPhotoId = json.data.id;
    uploadedPhotoSha256 = json.data.sha256;
    if (!uploadedPhotoId || !uploadedPhotoSha256) throw new Error('Missing photo ID or SHA-256');
  });

  await test('Evidence: Retrieve evidence metadata (GET /api/v2/evidence/:id)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/evidence/${uploadedPhotoId}`, {
      headers: { Authorization: `Bearer ${eoToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.id !== uploadedPhotoId || json.data.sha256 !== uploadedPhotoSha256) {
      throw new Error('Evidence metadata mismatch');
    }
  });

  await test('Evidence: Stream/download evidence binary from R2 (GET /api/v2/evidence/:id/download)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/evidence/${uploadedPhotoId}/download`, {
      headers: { Authorization: `Bearer ${eoToken}` },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get('Content-Type');
    if (contentType !== 'image/jpeg') throw new Error(`Expected image/jpeg, got ${contentType}`);
    const downloadedBuf = await res.arrayBuffer();
    if (downloadedBuf.byteLength !== mockPhotoBytes.byteLength) {
      throw new Error(`Size mismatch: expected ${mockPhotoBytes.byteLength}, got ${downloadedBuf.byteLength}`);
    }
  });

  await test('Evidence: Server-side SHA-256 recalculation and verification (POST /api/v2/evidence/:id/verify)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/evidence/${uploadedPhotoId}/verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${eoToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (!json.success || json.data.verificationStatus !== 'verified') {
      throw new Error(`Failed verification status: ${JSON.stringify(json)}`);
    }
  });

  // 4. Result Submission Integrity & Uniqueness
  await test('Submission: Reject submission for unassigned polling unit (403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '002', // Officer is assigned to 001
        registeredVoters: 500,
        accreditedVoters: 300,
        rejectedBallots: 10,
        partyVotes: [{ partyId: 'party-apc', voteCount: 290 }],
      }),
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  await test('Submission: Reject submission when contest jurisdiction does not cover PU (400)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/submit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        contestId: 'CONT-GOV-LA-2027', // Lagos state race
        stateCode: 'FC', // FCT PU
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 500,
        accreditedVoters: 300,
        rejectedBallots: 10,
        partyVotes: [{ partyId: 'party-apc', voteCount: 290 }],
      }),
    });
    if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
  });

  let createdSubmissionId = '';
  let confirmationCode = '';
  let initialRevision = 1;
  const testIdempotencyKey = `idem-staging-${Date.now()}`;

  const validSubmissionPayload = {
    contestId: 'CONT-PRES-2027',
    stateCode: 'FC',
    lgaCode: '06',
    wardCode: '01',
    pollingUnitCode: '001',
    registeredVoters: 500,
    accreditedVoters: 300,
    rejectedBallots: 10,
    partyVotes: [
      { partyId: 'party-apc', voteCount: 150 },
      { partyId: 'party-lp', voteCount: 100 },
      { partyId: 'party-pdp', voteCount: 40 },
    ],
    evidenceFileIds: [uploadedPhotoId],
  };

  await test('Submission: Authorized officer submits result (POST /api/v2/results/submit)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': testIdempotencyKey,
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify(validSubmissionPayload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    createdSubmissionId = json.data.submissionId;
    confirmationCode = json.data.confirmationCode;
    initialRevision = json.data.revision || 1;
    if (!createdSubmissionId || !confirmationCode) throw new Error('Missing submissionId or confirmationCode');
    if (json.data.totalValidVotes !== 290 || json.data.totalVotesCast !== 300) {
      throw new Error(`Total math mismatch: ${JSON.stringify(json)}`);
    }
  });

  await test('Submission: Idempotent retry returns existing receipt without duplication', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': testIdempotencyKey,
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify(validSubmissionPayload),
    });
    const json = await res.json();
    if (res.status !== 200 && res.status !== 201) throw new Error(`Expected 200/201, got ${res.status}`);
    if (json.data.confirmationCode !== confirmationCode) {
      throw new Error(`Confirmation code changed on idempotent retry: ${json.data.confirmationCode}`);
    }
  });

  await test('Submission: Reject reuse of idempotency key with conflicting payload (409 Conflict)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': testIdempotencyKey,
        Authorization: `Bearer ${eoToken}`,
      },
      body: JSON.stringify({
        ...validSubmissionPayload,
        accreditedVoters: 350, // Different payload
      }),
    });
    if (res.status !== 409) throw new Error(`Expected 409 Conflict, got ${res.status}`);
  });

  await test('Submission: Reject duplicate original submission for same PU and contest (409 Conflict)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/submit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': `new-key-${Date.now()}`,
        Authorization: `Bearer ${superAdminToken}`, // Super admin attempting new submission on same station
      },
      body: JSON.stringify({
        ...validSubmissionPayload,
        accreditedVoters: 320,
      }),
    });
    if (res.status !== 409) throw new Error(`Expected 409 Conflict, got ${res.status}`);
  });

  // 5. Submission Receipt & Visibility
  await test('Receipt: Retrieve official Form EC8A submission receipt (GET /results/:id/receipt)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/${createdSubmissionId}/receipt`, {
      headers: { Authorization: `Bearer ${eoToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.confirmationCode !== confirmationCode) throw new Error('Receipt confirmationCode mismatch');
    if (json.data.delimitationCode !== 'FC-06-01-001') throw new Error(`Delimitation code mismatch: ${json.data.delimitationCode}`);
    if (json.data.evidenceCount < 1) throw new Error('Expected at least 1 attached evidence file');
  });

  await test('Visibility: Officer queries own submission history (GET /results/my-submissions)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/my-submissions`, {
      headers: { Authorization: `Bearer ${eoToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    const found = json.data.find((s) => s.id === createdSubmissionId);
    if (!found) throw new Error('Submitted result not found in officer submission history');
  });

  await test('Visibility: Super Admin nationwide visibility loads submission', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/${createdSubmissionId}`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.id !== createdSubmissionId) throw new Error('Submission ID mismatch');
  });

  await test('Visibility: Cross-jurisdiction boundary rejection (Lagos State Admin cannot access FCT submission)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/${createdSubmissionId}`, {
      headers: { Authorization: `Bearer ${lagosAdminToken}` },
    });
    if (res.status !== 403) throw new Error(`Expected 403 Forbidden, got ${res.status}`);
  });

  // 6. Super Admin Corrections (Rule A)
  await test('Rule A: Election Officer cannot edit submitted result (403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/results/${createdSubmissionId}/edit`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        reason: 'Officer unauthorized modification attempt',
        figures: { registeredVoters: 500, accreditedVoters: 300, rejectedBallots: 10, partyVotes: [] },
      }),
    });
    if (res.status !== 403) throw new Error(`Expected 403 Forbidden, got ${res.status}`);
  });

  await test('Rule A: Lagos State Admin cannot edit submitted result (403 Forbidden)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/results/${createdSubmissionId}/edit`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${lagosAdminToken}` },
      body: JSON.stringify({
        reason: 'State Admin unauthorized modification attempt',
        figures: { registeredVoters: 500, accreditedVoters: 300, rejectedBallots: 10, partyVotes: [] },
      }),
    });
    if (res.status !== 403) throw new Error(`Expected 403 Forbidden, got ${res.status}`);
  });

  await test('Rule A: Super Admin applies correction with reason and revision increment (PATCH /admin/results/:id/edit)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/results/${createdSubmissionId}/edit`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
      body: JSON.stringify({
        reason: 'Election Tribunal reconciliation of party PDP tally',
        figures: {
          registeredVoters: 500,
          accreditedVoters: 300,
          rejectedBallots: 10,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 150 },
            { partyId: 'party-lp', voteCount: 100 },
            { partyId: 'party-pdp', voteCount: 40 },
          ],
        },
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.newRevision !== initialRevision + 1) {
      throw new Error(`Expected revision ${initialRevision + 1}, got ${json.data.newRevision}`);
    }
  });

  await test('Rule A: Optimistic concurrency rejects stale revision update (409 Conflict)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/results/${createdSubmissionId}/edit`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
      body: JSON.stringify({
        expectedRevision: initialRevision, // Stale! Revision is already initialRevision + 1
        reason: 'Concurrent stale update',
        figures: { registeredVoters: 500, accreditedVoters: 300, rejectedBallots: 10, partyVotes: [] },
      }),
    });
    if (res.status !== 409) throw new Error(`Expected 409 Conflict, got ${res.status}`);
  });

  await test('Rule A: Retrieve correction history verifies revision audit record (GET /results/:id/corrections)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/${createdSubmissionId}/corrections`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.count < 1 || json.data[0].newRevision !== initialRevision + 1) {
      throw new Error(`Correction audit trail missing: ${JSON.stringify(json)}`);
    }
  });

  // 7. Server-side Drafts
  let draftId = '';
  await test('Drafts: Save draft (POST /api/v2/results/drafts)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/drafts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        pollingUnitId: 'FC-06-01-001',
        accreditedVoters: 280,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    draftId = json.data.id;
    if (!draftId) throw new Error('Missing draft ID');
  });

  await test('Drafts: Retrieve draft (GET /api/v2/results/drafts/:id)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/drafts/${draftId}`, {
      headers: { Authorization: `Bearer ${eoToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.accreditedVoters !== 280) throw new Error('Draft data mismatch');
  });

  await test('Drafts: Update draft (PATCH /api/v2/results/drafts/:id)', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/results/drafts/${draftId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        accreditedVoters: 295,
      }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    if (json.data.accreditedVoters !== 295) throw new Error('Draft update mismatch');
  });

  // 8. Audit Events Verification in D1
  await test('Audit: Super Admin queries audit log and verifies RESULT_SUBMITTED and RESULT_CORRECTED', async () => {
    const res = await fetch(`${BASE_URL}/api/v2/admin/audit-logs?limit=50`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const json = await res.json();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${JSON.stringify(json)}`);
    const actions = json.data.map((l) => l.action);
    if (!actions.includes('RESULT_SUBMITTED')) throw new Error('Missing RESULT_SUBMITTED in audit log');
    if (!actions.includes('RESULT_CORRECTED')) throw new Error('Missing RESULT_CORRECTED in audit log');
  });

  console.log(`\n================================================================`);
  console.log(`PHASE 4 VERIFICATION COMPLETE`);
  console.log(`Total: ${passed + failed} | Passed: ${passed} | Failed: ${failed}`);
  console.log(`================================================================\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

runPhase4Verification().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
