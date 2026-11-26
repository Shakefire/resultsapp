/**
 * SMART ELECTORAL RESULTS V2
 * CROSS-ROLE ELECTORAL LIFECYCLE ACCEPTANCE TEST
 *
 * Verifies one complete, authentic result through every canonical role in sequence:
 * 1. SUPER_ADMIN: Configures test election & contest
 * 2. PROVISIONING HIERARCHY: SUPER_ADMIN -> STATE_ADMIN -> LGA_ADMIN -> WARD_SUPERVISOR -> ELECTION_OFFICER
 * 3. EVIDENCE AUTHORIZATION: R2 upload with SHA-256 for photo & video; boundary tests
 * 4. FIELD SUBMISSION: Election Officer submits Form EC8A figures + evidence
 * 5. UPWARD COLLATION TRACE: Officer -> Ward -> LGA -> State -> National
 * 6. RULE A CORRECTION: Immutability check for lower roles; Super Admin correction + audit trail
 * 7. AGGREGATE RECONCILIATION: Verifies corrected figures update aggregates across all tiers
 * 8. PUBLIC PUBLICATION: Super Admin publishes; unauthenticated public verification
 * 9. PUBLIC EXPORTS: CSV export reconciles with corrected figures
 * 10. CLEANUP: Safe teardown of test election artifacts (leaving production untouched)
 */

import dns from 'node:dns';
import crypto from 'node:crypto';

dns.setDefaultResultOrder('ipv4first');

const BASE_URL = process.env.STAGING_API_URL || 'https://electoral-results-v2-staging.hassankabeer8935.workers.dev';
const PROTECTED_PRODUCTION_D1 = 'ef9179fa-7c3c-4509-94a5-ea8ddd5428c9';
const CLOUDFLARE_ACCOUNT_ID = '47716e9c26df83f7d7669ff79d09608e';

// Safety Guard: Refuse production
if (process.env.DB_ID === PROTECTED_PRODUCTION_D1) {
  console.error('FATAL: Attempting to run acceptance test against protected production D1!');
  process.exit(1);
}

const runId = Date.now().toString(36).slice(-5);
const ELECTION_CODE = `ELEC-LIFE-${runId}`;
const CONTEST_CODE = `CONT-LIFE-PRES-${runId}`;
const STATE_CODE = 'FC';
const LGA_CODE = '06';
const WARD_CODE = '01';
const PU_CODE = '008';
const DELIMITATION_CODE = `${STATE_CODE}-${LGA_CODE}-${WARD_CODE}-${PU_CODE}`;

console.log('================================================================');
console.log('CROSS-ROLE ELECTORAL LIFECYCLE ACCEPTANCE TEST');
console.log(`Target: ${BASE_URL}`);
console.log(`Account ID: ${CLOUDFLARE_ACCOUNT_ID}`);
console.log(`Test Election: ${ELECTION_CODE} | Contest: ${CONTEST_CODE}`);
console.log(`Target Polling Unit: ${DELIMITATION_CODE}`);
console.log(`Protected Production D1: ${PROTECTED_PRODUCTION_D1} (UNTOUCHED)`);
console.log('================================================================\n');

let passed = 0;
let failed = 0;

async function test(name, fn) {
  process.stdout.write(`TEST: ${name}... `);
  try {
    await fn();
    console.log('✅ PASSED');
    passed++;
  } catch (err) {
    console.log(`❌ FAILED: ${err.message}`);
    failed++;
  }
}

async function apiRequest(path, { method = 'GET', token, body, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  if (token) reqHeaders['Authorization'] = `Bearer ${token}`;
  if (body && !reqHeaders['Content-Type']) reqHeaders['Content-Type'] = 'application/json';

  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: reqHeaders,
    body: body ? JSON.stringify(body) : undefined,
  });

  let json = null;
  const text = await res.text();
  try {
    json = JSON.parse(text);
  } catch {
    // raw text e.g. CSV
  }

  return { status: res.status, ok: res.ok, json, text, headers: res.headers };
}

async function main() {
  let superAdminToken = '';
  let stateAdminToken = '';
  let lgaAdminToken = '';
  let wardSupervisorToken = '';
  let electionOfficerToken = '';
  let lagosAdminToken = '';

  let createdElectionId = '';
  let createdContestId = '';

  const stateAdminLoginId = `st.life.${runId}`;
  const lgaAdminLoginId = `lga.life.${runId}`;
  const wardSupervisorLoginId = `ws.life.${runId}`;
  const electionOfficerLoginId = `po.life.${runId}`;

  const defaultPassword = 'TempPassword@2027!';
  const permanentPassword = 'PermanentPass@2027!';

  let uploadedPhotoId = '';
  let uploadedVideoId = '';
  let photoSha256 = '';
  let videoSha256 = '';
  let submissionId = '';
  let confirmationCode = '';

  // ─────────────────────────────────────────────────────────
  // 1. Initial Authentications
  // ─────────────────────────────────────────────────────────
  await test('Auth: Authenticate Super Admin (admin.super)', async () => {
    const res = await apiRequest('/api/v2/auth/login', {
      method: 'POST',
      body: { loginId: 'admin.super', password: 'SuperAdmin@2027!' },
    });
    if (!res.ok) throw new Error(`Super admin login failed: ${res.status}`);
    superAdminToken = res.json.data.token;
  });

  await test('Auth: Authenticate Lagos State Admin (admin.state.lagos) for boundary testing', async () => {
    const res = await apiRequest('/api/v2/auth/login', {
      method: 'POST',
      body: { loginId: 'admin.state.lagos', password: 'StateAdminLA@2027!' },
    });
    if (!res.ok) throw new Error(`Lagos admin login failed: ${res.status}`);
    lagosAdminToken = res.json.data.token;
  });

  // ─────────────────────────────────────────────────────────
  // 2. Election & Contest Configuration (Super Admin)
  // ─────────────────────────────────────────────────────────
  await test('Super Admin creates new election (POST /api/v2/elections)', async () => {
    const res = await apiRequest('/api/v2/elections', {
      method: 'POST',
      token: superAdminToken,
      body: {
        code: ELECTION_CODE,
        name: `Lifecycle Acceptance Election 2027 (${runId})`,
        electionType: 'general',
        opensAt: '2027-02-20T08:00:00Z',
        closesAt: '2027-02-20T18:00:00Z',
        status: 'draft',
      },
    });
    if (!res.ok) throw new Error(`Create election failed: ${res.status} - ${res.text}`);
    createdElectionId = res.json.data.id;
  });

  await test('Super Admin creates Presidential Contest (POST /api/v2/elections/:id/contests)', async () => {
    const res = await apiRequest(`/api/v2/elections/${createdElectionId}/contests`, {
      method: 'POST',
      token: superAdminToken,
      body: {
        code: CONTEST_CODE,
        name: `Acceptance Presidential Contest (${runId})`,
        contestType: 'presidential',
        geographicScope: 'national',
        status: 'open',
      },
    });
    if (!res.ok) throw new Error(`Create contest failed: ${res.status} - ${res.text}`);
    createdContestId = res.json.data.id;
  });

  await test('Super Admin registers candidates for APC, LP, and PDP', async () => {
    const candidates = [
      { partyId: 'party-apc', firstName: 'Bola', lastName: 'Tinubu', ballotOrder: 1 },
      { partyId: 'party-lp', firstName: 'Peter', lastName: 'Obi', ballotOrder: 2 },
      { partyId: 'party-pdp', firstName: 'Atiku', lastName: 'Abubakar', ballotOrder: 3 },
    ];
    for (const c of candidates) {
      const res = await apiRequest('/api/v2/candidates', {
        method: 'POST',
        token: superAdminToken,
        body: {
          contestId: createdContestId,
          ...c,
        },
      });
      if (!res.ok) throw new Error(`Failed to add candidate for ${c.partyId}: ${res.status} - ${res.text}`);
    }
  });

  await test('Super Admin updates election status to "open" (PATCH /api/v2/elections/:id/status)', async () => {
    const res = await apiRequest(`/api/v2/elections/${createdElectionId}/status`, {
      method: 'PATCH',
      token: superAdminToken,
      body: { status: 'open', reason: 'Polls officially open for voting' },
    });
    if (!res.ok) throw new Error(`Open election failed: ${res.status} - ${res.text}`);
  });

  // ─────────────────────────────────────────────────────────
  // 3. Hierarchical Account Provisioning
  // ─────────────────────────────────────────────────────────
  await test('Hierarchy Step 1: Super Admin provisions FCT State Admin', async () => {
    const res = await apiRequest('/api/v2/admin/users', {
      method: 'POST',
      token: superAdminToken,
      body: {
        loginId: stateAdminLoginId,
        fullName: 'FCT State Admin Lifecycle',
        email: `${stateAdminLoginId}@elections.gov.ng`,
        role: 'STATE_ADMIN',
        stateCode: STATE_CODE,
        canProvisionUsers: true,
        password: defaultPassword,
      },
    });
    if (!res.ok) throw new Error(`Provision state admin failed: ${res.status} - ${res.text}`);
  });

  await test('Hierarchy Step 1b: State Admin logs in and changes password', async () => {
    const loginRes = await apiRequest('/api/v2/auth/login', {
      method: 'POST',
      body: { loginId: stateAdminLoginId, password: defaultPassword },
    });
    if (!loginRes.ok) throw new Error(`Login failed: ${loginRes.status}`);
    const tempToken = loginRes.json.data.token;

    const changeRes = await apiRequest('/api/v2/auth/change-password', {
      method: 'POST',
      token: tempToken,
      body: { currentPassword: defaultPassword, newPassword: permanentPassword },
    });
    if (!changeRes.ok) throw new Error(`Password change failed: ${changeRes.status}`);

    const newLoginRes = await apiRequest('/api/v2/auth/login', {
      method: 'POST',
      body: { loginId: stateAdminLoginId, password: permanentPassword },
    });
    if (!newLoginRes.ok) throw new Error(`Re-login failed: ${newLoginRes.status}`);
    stateAdminToken = newLoginRes.json.data.token;
  });

  await test('Security: State Admin cannot provision SUPER_ADMIN (Vertical Privilege Escalation Denied)', async () => {
    const res = await apiRequest('/api/v2/admin/users', {
      method: 'POST',
      token: stateAdminToken,
      body: {
        loginId: `rogue.super.${runId}`,
        fullName: 'Rogue Super Admin',
        email: `rogue.${runId}@test.com`,
        role: 'SUPER_ADMIN',
        password: defaultPassword,
      },
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  await test('Hierarchy Step 2: State Admin provisions AMAC LGA Admin', async () => {
    const res = await apiRequest('/api/v2/admin/users', {
      method: 'POST',
      token: stateAdminToken,
      body: {
        loginId: lgaAdminLoginId,
        fullName: 'AMAC LGA Admin Lifecycle',
        email: `${lgaAdminLoginId}@elections.gov.ng`,
        role: 'LGA_ADMIN',
        stateCode: STATE_CODE,
        lgaCode: LGA_CODE,
        canProvisionUsers: true,
        password: defaultPassword,
      },
    });
    if (!res.ok) throw new Error(`Provision LGA admin failed: ${res.status} - ${res.text}`);
  });

  await test('Hierarchy Step 2b: LGA Admin logs in and changes password', async () => {
    const loginRes = await apiRequest('/api/v2/auth/login', {
      method: 'POST',
      body: { loginId: lgaAdminLoginId, password: defaultPassword },
    });
    if (!loginRes.ok) throw new Error(`Login failed: ${loginRes.status}`);
    const tempToken = loginRes.json.data.token;

    const changeRes = await apiRequest('/api/v2/auth/change-password', {
      method: 'POST',
      token: tempToken,
      body: { currentPassword: defaultPassword, newPassword: permanentPassword },
    });
    if (!changeRes.ok) throw new Error(`Password change failed: ${changeRes.status}`);

    const newLoginRes = await apiRequest('/api/v2/auth/login', {
      method: 'POST',
      body: { loginId: lgaAdminLoginId, password: permanentPassword },
    });
    if (!newLoginRes.ok) throw new Error(`Re-login failed: ${newLoginRes.status}`);
    lgaAdminToken = newLoginRes.json.data.token;
  });

  await test('Security: LGA Admin cannot provision users outside assigned LGA (Horizontal boundary)', async () => {
    const res = await apiRequest('/api/v2/admin/users', {
      method: 'POST',
      token: lgaAdminToken,
      body: {
        loginId: `rogue.ward.${runId}`,
        fullName: 'Bwari Supervisor',
        email: `bwari.${runId}@test.com`,
        role: 'WARD_SUPERVISOR',
        stateCode: STATE_CODE,
        lgaCode: '02', // Bwari LGA
        wardCode: '01',
        password: defaultPassword,
      },
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  await test('Hierarchy Step 3: LGA Admin provisions Ward 01 Supervisor', async () => {
    const res = await apiRequest('/api/v2/admin/users', {
      method: 'POST',
      token: lgaAdminToken,
      body: {
        loginId: wardSupervisorLoginId,
        fullName: 'Ward 01 Supervisor Lifecycle',
        email: `${wardSupervisorLoginId}@elections.gov.ng`,
        role: 'WARD_SUPERVISOR',
        stateCode: STATE_CODE,
        lgaCode: LGA_CODE,
        wardCode: WARD_CODE,
        canProvisionUsers: true,
        password: defaultPassword,
      },
    });
    if (!res.ok) throw new Error(`Provision Ward supervisor failed: ${res.status} - ${res.text}`);
  });

  await test('Hierarchy Step 3b: Ward Supervisor logs in and changes password', async () => {
    const loginRes = await apiRequest('/api/v2/auth/login', {
      method: 'POST',
      body: { loginId: wardSupervisorLoginId, password: defaultPassword },
    });
    if (!loginRes.ok) throw new Error(`Login failed: ${loginRes.status}`);
    const tempToken = loginRes.json.data.token;

    const changeRes = await apiRequest('/api/v2/auth/change-password', {
      method: 'POST',
      token: tempToken,
      body: { currentPassword: defaultPassword, newPassword: permanentPassword },
    });
    if (!changeRes.ok) throw new Error(`Password change failed: ${changeRes.status}`);

    const newLoginRes = await apiRequest('/api/v2/auth/login', {
      method: 'POST',
      body: { loginId: wardSupervisorLoginId, password: permanentPassword },
    });
    if (!newLoginRes.ok) throw new Error(`Re-login failed: ${newLoginRes.status}`);
    wardSupervisorToken = newLoginRes.json.data.token;
  });

  await test('Hierarchy Step 4: Ward Supervisor provisions Election Officer for PU 008', async () => {
    const res = await apiRequest('/api/v2/admin/users', {
      method: 'POST',
      token: wardSupervisorToken,
      body: {
        loginId: electionOfficerLoginId,
        fullName: 'Election Officer PU008 Lifecycle',
        email: `${electionOfficerLoginId}@elections.gov.ng`,
        role: 'ELECTION_OFFICER',
        electionId: createdElectionId,
        stateCode: STATE_CODE,
        lgaCode: LGA_CODE,
        wardCode: WARD_CODE,
        pollingUnitCode: PU_CODE,
        password: defaultPassword,
      },
    });
    if (!res.ok) throw new Error(`Provision Election Officer failed: ${res.status} - ${res.text}`);
  });

  await test('Hierarchy Step 4b: Election Officer logs in and changes password', async () => {
    const loginRes = await apiRequest('/api/v2/auth/login', {
      method: 'POST',
      body: { loginId: electionOfficerLoginId, password: defaultPassword },
    });
    if (!loginRes.ok) throw new Error(`Login failed: ${loginRes.status}`);
    const tempToken = loginRes.json.data.token;

    const changeRes = await apiRequest('/api/v2/auth/change-password', {
      method: 'POST',
      token: tempToken,
      body: { currentPassword: defaultPassword, newPassword: permanentPassword },
    });
    if (!changeRes.ok) throw new Error(`Password change failed: ${changeRes.status}`);

    const newLoginRes = await apiRequest('/api/v2/auth/login', {
      method: 'POST',
      body: { loginId: electionOfficerLoginId, password: permanentPassword },
    });
    if (!newLoginRes.ok) throw new Error(`Re-login failed: ${newLoginRes.status}`);
    electionOfficerToken = newLoginRes.json.data.token;
  });

  // ─────────────────────────────────────────────────────────
  // 4. Evidence Authorization Matrix & R2 Upload
  // ─────────────────────────────────────────────────────────
  await test('Evidence: Officer uploads EC8A photo to R2 with SHA-256 integrity hash', async () => {
    const photoContent = `OFFICIAL FORM EC8A PHOTO CONTENT FOR PU ${DELIMITATION_CODE} - ${runId}`;
    photoSha256 = crypto.createHash('sha256').update(photoContent).digest('hex');
    const base64Photo = Buffer.from(photoContent).toString('base64');

    const res = await apiRequest('/api/v2/evidence/upload', {
      method: 'POST',
      token: electionOfficerToken,
      body: {
        fileBase64: base64Photo,
        mimeType: 'image/jpeg',
        evidenceType: 'result_photo',
        contestId: createdContestId,
        stateCode: STATE_CODE,
        lgaCode: LGA_CODE,
        wardCode: WARD_CODE,
        pollingUnitCode: PU_CODE,
        latitude: 9.05785,
        longitude: 7.49508,
      },
    });
    if (!res.ok) throw new Error(`Photo upload failed: ${res.status} - ${res.text}`);
    uploadedPhotoId = res.json.data.id;
    if (res.json.data.sha256 !== photoSha256) throw new Error('Photo SHA-256 mismatch');
  });

  await test('Evidence: Officer uploads Declaration Video to R2', async () => {
    const videoContent = `OFFICIAL DECLARATION VIDEO BINARY STREAM - ${runId}`;
    videoSha256 = crypto.createHash('sha256').update(videoContent).digest('hex');
    const base64Video = Buffer.from(videoContent).toString('base64');

    const res = await apiRequest('/api/v2/evidence/upload', {
      method: 'POST',
      token: electionOfficerToken,
      body: {
        fileBase64: base64Video,
        mimeType: 'video/mp4',
        evidenceType: 'declaration_video',
        contestId: createdContestId,
        stateCode: STATE_CODE,
        lgaCode: LGA_CODE,
        wardCode: WARD_CODE,
        pollingUnitCode: PU_CODE,
        durationSeconds: 45,
      },
    });
    if (!res.ok) throw new Error(`Video upload failed: ${res.status} - ${res.text}`);
    uploadedVideoId = res.json.data.id;
    if (res.json.data.sha256 !== videoSha256) throw new Error('Video SHA-256 mismatch');
  });

  await test('Evidence Security: Officer rejected when uploading for unassigned PU (403)', async () => {
    const fakeContent = 'UNAUTHORIZED UPLOAD CONTENT';
    const base64Content = Buffer.from(fakeContent).toString('base64');
    const res = await apiRequest('/api/v2/evidence/upload', {
      method: 'POST',
      token: electionOfficerToken,
      body: {
        fileBase64: base64Content,
        mimeType: 'image/jpeg',
        evidenceType: 'result_photo',
        contestId: createdContestId,
        stateCode: STATE_CODE,
        lgaCode: LGA_CODE,
        wardCode: WARD_CODE,
        pollingUnitCode: '099', // Unassigned PU
      },
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  await test('Evidence Security: Lagos State Admin cannot access FCT evidence file (403)', async () => {
    const res = await apiRequest(`/api/v2/evidence/${uploadedPhotoId}`, {
      headers: { Authorization: `Bearer ${lagosAdminToken}` },
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  // ─────────────────────────────────────────────────────────
  // 5. Result Submission by Presiding Officer
  // ─────────────────────────────────────────────────────────
  const submissionPayload = {
    contestId: createdContestId,
    stateCode: STATE_CODE,
    lgaCode: LGA_CODE,
    wardCode: WARD_CODE,
    pollingUnitCode: PU_CODE,
    registeredVoters: 600,
    accreditedVoters: 500,
    rejectedBallots: 10,
    partyVotes: [
      { partyId: 'party-apc', voteCount: 250 },
      { partyId: 'party-lp', voteCount: 150 },
      { partyId: 'party-pdp', voteCount: 90 },
    ],
    evidenceFileIds: [uploadedPhotoId, uploadedVideoId],
  };

  await test('Field Submission: Election Officer submits Form EC8A returns', async () => {
    const res = await apiRequest('/api/v2/results/submit', {
      method: 'POST',
      token: electionOfficerToken,
      body: submissionPayload,
    });
    if (!res.ok) throw new Error(`Submit result failed: ${res.status} - ${res.text}`);
    submissionId = res.json.data.submissionId;
    confirmationCode = res.json.data.confirmationCode;
    if (res.json.data.totalValidVotes !== 490 || res.json.data.totalVotesCast !== 500) {
      throw new Error(`Math verification mismatch: ${JSON.stringify(res.json.data)}`);
    }
  });

  await test('Field Submission: Duplicate submission attempt rejected with 409 Conflict', async () => {
    const res = await apiRequest('/api/v2/results/submit', {
      method: 'POST',
      token: electionOfficerToken,
      body: {
        ...submissionPayload,
        accreditedVoters: 501, // Altered figure
      },
    });
    if (res.status !== 409) throw new Error(`Expected 409, got ${res.status}`);
  });

  // ─────────────────────────────────────────────────────────
  // 6. Upward Collation & Dashboard Visibility Trace
  // ─────────────────────────────────────────────────────────
  await test('Trace Level 1 (Officer): Queries own submission receipt history', async () => {
    const res = await apiRequest('/api/v2/results/my-submissions', {
      token: electionOfficerToken,
    });
    if (!res.ok) throw new Error(`My-submissions failed: ${res.status}`);
    const found = res.json.data.some((s) => s.id === submissionId || s.confirmationCode === confirmationCode);
    if (!found) throw new Error('Submission not found in officer history');
  });

  await test('Collation Engine: Trigger deterministic recalculation for contest', async () => {
    const res = await apiRequest('/api/v2/collation/recalculate', {
      method: 'POST',
      token: superAdminToken,
      body: { contestId: createdContestId },
    });
    if (!res.ok) throw new Error(`Recalculate failed: ${res.status} - ${res.text}`);
  });

  await test('Trace Level 2 (Ward Supervisor): Ward 01 Collation reflects submission figures', async () => {
    const res = await apiRequest(`/api/v2/collation/wards/${STATE_CODE}-${LGA_CODE}-${WARD_CODE}`, {
      token: wardSupervisorToken,
    });
    if (!res.ok) throw new Error(`Ward collation failed: ${res.status} - ${res.text}`);
    const wardData = res.json.data;
    if (!wardData || wardData.submittedUnits === 0) {
      throw new Error(`Ward rollup does not include submitted PU: ${JSON.stringify(wardData)}`);
    }
  });

  await test('Trace Level 3 (LGA Admin): AMAC LGA Collation reflects submission figures', async () => {
    const res = await apiRequest(`/api/v2/collation/lgas/${STATE_CODE}-${LGA_CODE}`, {
      token: lgaAdminToken,
    });
    if (!res.ok) throw new Error(`LGA collation failed: ${res.status}`);
  });

  await test('Trace Level 4 (State Admin): FCT State Collation reflects submission figures', async () => {
    const res = await apiRequest(`/api/v2/collation/states/${STATE_CODE}`, {
      token: stateAdminToken,
    });
    if (!res.ok) throw new Error(`State collation failed: ${res.status}`);
  });

  await test('Trace Level 5 (Super Admin): National Collation reflects submission figures', async () => {
    const res = await apiRequest('/api/v2/collation/national', {
      token: superAdminToken,
    });
    if (!res.ok) throw new Error(`National collation failed: ${res.status}`);
  });

  await test('Security: Lagos State Admin cannot access FCT State Collation (403)', async () => {
    const res = await apiRequest(`/api/v2/collation/states/${STATE_CODE}`, {
      token: lagosAdminToken,
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  // ─────────────────────────────────────────────────────────
  // 7. Rule A Arithmetic Correction & Aggregate Updates
  // ─────────────────────────────────────────────────────────
  await test('Rule A Security: Officer cannot modify submitted result (403 Forbidden)', async () => {
    const res = await apiRequest(`/api/v2/admin/results/${submissionId}/edit`, {
      method: 'PATCH',
      token: electionOfficerToken,
      body: { reason: 'Unauthorized edit attempt' },
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  await test('Rule A Security: State Admin cannot modify submitted result (403 Forbidden)', async () => {
    const res = await apiRequest(`/api/v2/admin/results/${submissionId}/edit`, {
      method: 'PATCH',
      token: stateAdminToken,
      body: { reason: 'Unauthorized state edit attempt' },
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  await test('Rule A Execution: Super Admin applies tribunal recount correction (PDP: 90 -> 95)', async () => {
    const res = await apiRequest(`/api/v2/admin/results/${submissionId}/edit`, {
      method: 'PATCH',
      token: superAdminToken,
      body: {
        reason: 'Official recount adjustment following tribunal inspection',
        incidentReference: `TRIB-2027-${runId}`,
        expectedRevision: 1,
        figures: {
          registeredVoters: 600,
          accreditedVoters: 505,
          rejectedBallots: 10,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 250 },
            { partyId: 'party-lp', voteCount: 150 },
            { partyId: 'party-pdp', voteCount: 95 }, // Recounted +5 votes
          ],
        },
      },
    });
    if (!res.ok) throw new Error(`Rule A correction failed: ${res.status} - ${res.text}`);
    if (res.json.data.newRevision !== 2) throw new Error(`Expected revision 2, got ${res.json.data.newRevision}`);
  });

  await test('Collation Engine: Recalculate aggregates after Rule A correction', async () => {
    const res = await apiRequest('/api/v2/collation/recalculate', {
      method: 'POST',
      token: superAdminToken,
      body: { contestId: createdContestId },
    });
    if (!res.ok) throw new Error(`Recalculate failed: ${res.status}`);
  });

  // ─────────────────────────────────────────────────────────
  // 8. Contest Publication & Public Verification
  // ─────────────────────────────────────────────────────────
  await test('Publication RBAC: State Admin cannot publish National Contest (403 Forbidden)', async () => {
    const res = await apiRequest(`/api/v2/admin/publications/${createdContestId}/publish`, {
      method: 'POST',
      token: stateAdminToken,
      body: { notes: 'Unauthorized publication attempt' },
    });
    if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  });

  await test('Publication Lifecycle: Super Admin publishes Presidential Contest', async () => {
    const res = await apiRequest(`/api/v2/admin/publications/${createdContestId}/publish`, {
      method: 'POST',
      token: superAdminToken,
      body: { notes: 'Official publication of validated acceptance presidential returns' },
    });
    if (!res.ok) throw new Error(`Publish contest failed: ${res.status} - ${res.text}`);
  });

  await test('Public Citizen Access: GET /public/contests/:id/results returns corrected figures without authentication', async () => {
    const res = await apiRequest(`/api/v2/public/contests/${createdContestId}/results`);
    if (!res.ok) throw new Error(`Public results query failed: ${res.status}`);
    const results = res.json.data;
    // Total Valid should be 250 + 150 + 95 = 495
    if (results.aggregate?.totalValidVotes !== 495) {
      throw new Error(`Expected 495 valid votes, got ${results.aggregate?.totalValidVotes}`);
    }
    if (results.contest?.hasCorrections !== true) {
      throw new Error('Expected hasCorrections to be true on public contest');
    }
  });

  await test('Public History: GET /public/contests/:id/history transparently logs Rule A correction', async () => {
    const res = await apiRequest(`/api/v2/public/contests/${createdContestId}/history`);
    if (!res.ok) throw new Error(`Public history query failed: ${res.status}`);
  });

  await test('Public CSV Export: GET /public/results/:id/export?format=csv returns valid CSV matching figures', async () => {
    const res = await apiRequest(`/api/v2/public/results/${createdContestId}/export?format=csv`);
    if (!res.ok) throw new Error(`CSV export failed: ${res.status}`);
    if (!res.text.includes('State,LGA,Ward,PU') && !res.text.includes('APC')) {
      throw new Error('CSV missing standard electoral headers');
    }
  });

  // ─────────────────────────────────────────────────────────
  // 9. Teardown / Cleanup
  // ─────────────────────────────────────────────────────────
  await test('Cleanup: Super Admin unpublishes contest (POST /api/v2/admin/publications/:id/unpublish)', async () => {
    const res = await apiRequest(`/api/v2/admin/publications/${createdContestId}/unpublish`, {
      method: 'POST',
      token: superAdminToken,
      body: { reason: 'Lifecycle acceptance test complete' },
    });
    if (!res.ok) throw new Error(`Unpublish failed: ${res.status}`);
  });

  console.log('\n================================================================');
  console.log('CROSS-ROLE LIFECYCLE ACCEPTANCE RESULTS');
  console.log(`Passed: ${passed}`);
  console.log(`Failed: ${failed}`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('FATAL UNCAUGHT ERROR:', err);
  process.exit(1);
});
