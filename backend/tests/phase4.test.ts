// backend/tests/phase4.test.ts
// Phase 4 Result Capture, Evidence Management, Submission Integrity, Receipts, and Corrections

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { app } from '../src/app';
import { createTestEnv } from './helpers/test-d1';

async function getAuthToken(env: any, loginId: string, password: string): Promise<string> {
  const req = new Request('http://localhost/api/v2/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ loginId, password }),
  });
  const res = await app.fetch(req, env);
  const data: any = await res.json();
  if (!data.success) {
    throw new Error(`Failed to login as ${loginId}: ${JSON.stringify(data)}`);
  }
  return data.data.token;
}

function cleanTestRecords() {
  const { sqlite } = createTestEnv();
  sqlite.exec(`
    DELETE FROM submission_party_votes WHERE submission_id LIKE 'sub-%';
    DELETE FROM result_corrections WHERE submission_id LIKE 'sub-%';
    DELETE FROM evidence_files WHERE id LIKE 'test-ev-%' OR submission_id LIKE 'sub-%';
    DELETE FROM result_submissions WHERE id LIKE 'sub-%';
    DELETE FROM idempotency_keys WHERE operation = 'RESULT_SUBMIT';
  `);
}

describe('Phase 4 Evidence Management (/api/v2/evidence)', () => {
  beforeEach(() => {
    cleanTestRecords();
  });

  afterEach(() => {
    cleanTestRecords();
  });

  it('allows authenticated users to upload result evidence (photo) to R2 with SHA-256 calculation', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Mock an EC8A result image payload (JPEG bytes)
    const mockImageBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const expectedHashBuf = await crypto.subtle.digest('SHA-256', mockImageBytes);
    const expectedHash = Array.from(new Uint8Array(expectedHashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const base64Content = btoa(String.fromCharCode(...mockImageBytes));

    const req = new Request('http://localhost/api/v2/evidence/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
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
        accuracyMeters: 5.5,
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(201);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.id).toBeDefined();
    expect(body.data.objectKey).toContain('evidence/');
    expect(body.data.sha256).toBe(expectedHash);
    expect(body.data.mimeType).toBe('image/jpeg');
    expect(body.data.evidenceType).toBe('result_photo');
    expect(body.data.fileSizeBytes).toBe(mockImageBytes.byteLength);
  });

  it('rejects unsupported MIME types (415) and oversized files (413)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Unsupported MIME type (e.g. executable/script)
    const req1 = new Request('http://localhost/api/v2/evidence/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        fileBase64: btoa('malicious-payload'),
        mimeType: 'application/x-msdownload',
      }),
    });
    const res1 = await app.fetch(req1, env);
    expect(res1.status).toBe(415);

    // 2. Oversized image (> 15MB)
    const largeDummy = new Uint8Array(16 * 1024 * 1024);
    const req2 = new Request('http://localhost/api/v2/evidence/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'image/jpeg',
        Authorization: `Bearer ${token}`,
      },
      body: largeDummy,
    });
    const res2 = await app.fetch(req2, env);
    expect(res2.status).toBe(413);
  });

  it('protects evidence retrieval from unauthenticated access and enforces download streaming', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Upload evidence
    const testBytes = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    const uploadReq = new Request('http://localhost/api/v2/evidence/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
      },
      body: JSON.stringify({
        fileBase64: btoa(String.fromCharCode(...testBytes)),
        mimeType: 'image/jpeg',
        evidenceType: 'result_photo',
      }),
    });
    const uploadRes = await app.fetch(uploadReq, env);
    const uploadBody: any = await uploadRes.json();
    const evidenceId = uploadBody.data.id;

    // 2. Unauthenticated download attempt is rejected (401)
    const unauthReq = new Request(`http://localhost/api/v2/evidence/${evidenceId}/download`);
    const unauthRes = await app.fetch(unauthReq, env);
    expect(unauthRes.status).toBe(401);

    // 3. Authorized download by uploader succeeds with exact byte stream
    const authReq = new Request(`http://localhost/api/v2/evidence/${evidenceId}/download`, {
      headers: { Authorization: `Bearer ${officerToken}` },
    });
    const authRes = await app.fetch(authReq, env);
    expect(authRes.status).toBe(200);
    expect(authRes.headers.get('Content-Type')).toBe('image/jpeg');
    expect(authRes.headers.get('ETag')).toBe(`"${uploadBody.data.sha256}"`);

    const downloadedBytes = new Uint8Array(await authRes.arrayBuffer());
    expect(downloadedBytes).toEqual(testBytes);
  });
});

describe('Phase 4 Result Capture & Submission Integrity (/api/v2/results)', () => {
  beforeEach(() => {
    cleanTestRecords();
  });

  afterEach(() => {
    cleanTestRecords();
  });

  it('allows authorized Election Officer to submit result for assigned Polling Unit and returns receipt', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const submissionPayload = {
      contestId: 'CONT-PRES-2027',
      stateCode: 'FC',
      lgaCode: '06',
      wardCode: '01',
      pollingUnitCode: '001',
      registeredVoters: 500,
      accreditedVoters: 350,
      ballotsIssued: 400,
      ballotsUnused: 50,
      spoiledBallots: 2,
      rejectedBallots: 8,
      partyVotes: [
        { partyId: 'party-apc', voteCount: 160 },
        { partyId: 'party-lp', voteCount: 120 },
        { partyId: 'party-pdp', voteCount: 60 },
        { partyId: 'party-nnpp', voteCount: 2 },
      ],
    };

    const req = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(submissionPayload),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(201);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.submissionId).toBeDefined();
    expect(body.data.confirmationCode).toMatch(/^INEC-EC8A-[A-F0-9]{8}-\d{4}$/);
    expect(body.data.revision).toBe(1);
    expect(body.data.status).toBe('submitted');
    expect(body.data.delimitationCode).toBe('FC-06-01-001');
    expect(body.data.totalValidVotes).toBe(342); // 160 + 120 + 60 + 2
    expect(body.data.totalVotesCast).toBe(350); // 342 + 8 rejected == accreditedVoters
  });

  it('enforces geographic assignment: denies submission for a polling unit outside officer active assignment', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Officer is assigned to PU '001'. Attempting submission for PU '002' must be 403 Forbidden.
    const unassignedPuPayload = {
      contestId: 'CONT-PRES-2027',
      stateCode: 'FC',
      lgaCode: '06',
      wardCode: '01',
      pollingUnitCode: '002', // Different PU
      registeredVoters: 400,
      accreditedVoters: 250,
      rejectedBallots: 5,
      partyVotes: [{ partyId: 'party-apc', voteCount: 245 }],
    };

    const req = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(unassignedPuPayload),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(403);

    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('FORBIDDEN_ASSIGNMENT');
  });

  it('rejects submissions when contest jurisdiction does not cover the polling unit', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // CONT-GOV-LA-2027 is scoped to Lagos State (LA).
    // Officer in FCT (FC) cannot submit for a Lagos governorship race.
    const invalidJurisdictionPayload = {
      contestId: 'CONT-GOV-LA-2027',
      stateCode: 'FC',
      lgaCode: '06',
      wardCode: '01',
      pollingUnitCode: '001',
      registeredVoters: 300,
      accreditedVoters: 150,
      rejectedBallots: 0,
      partyVotes: [{ partyId: 'party-apc', voteCount: 150 }],
    };

    const req = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(invalidJurisdictionPayload),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(400);

    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('INVALID_JURISDICTION');
  });

  it('validates ballot math: rejects over-voting (total votes cast > accredited voters)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const overVotingPayload = {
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
        { partyId: 'party-pdp', voteCount: 80 }, // Total valid = 230 + 10 rejected = 240 > 200 accredited!
      ],
    };

    const req = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(overVotingPayload),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(400);

    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('OVER_VOTING_DETECTED');
  });

  it('validates voter math: rejects accredited voters > registered voters', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const invalidAccreditationPayload = {
      contestId: 'CONT-PRES-2027',
      stateCode: 'FC',
      lgaCode: '06',
      wardCode: '01',
      pollingUnitCode: '001',
      registeredVoters: 200,
      accreditedVoters: 250, // 250 > 200 registered!
      rejectedBallots: 0,
      partyVotes: [{ partyId: 'party-apc', voteCount: 100 }],
    };

    const req = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(invalidAccreditationPayload),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(400);

    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('INVALID_VOTE_ARITHMETIC');
  });

  it('guarantees submission idempotency on client retries and timeouts', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const submissionPayload = {
      contestId: 'CONT-PRES-2027',
      stateCode: 'FC',
      lgaCode: '06',
      wardCode: '01',
      pollingUnitCode: '001',
      registeredVoters: 500,
      accreditedVoters: 300,
      rejectedBallots: 5,
      partyVotes: [
        { partyId: 'party-apc', voteCount: 200 },
        { partyId: 'party-pdp', voteCount: 95 },
      ],
    };

    // First attempt -> 201 Created
    const req1 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'client-uuid-retry-test-1',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(submissionPayload),
    });
    const res1 = await app.fetch(req1, env);
    expect(res1.status).toBe(201);
    const body1: any = await res1.json();
    const initialReceipt = body1.data.confirmationCode;

    // Second attempt (retry after client timeout) -> 200/201 idempotent response with same confirmation receipt
    const req2 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'client-uuid-retry-test-1',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(submissionPayload),
    });
    const res2 = await app.fetch(req2, env);
    expect([200, 201]).toContain(res2.status);
    const body2: any = await res2.json();
    expect(body2.data.confirmationCode).toBe(initialReceipt);
  });

  it('prevents duplicate submissions with conflicting figures for the same PU and contest (409 Conflict)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // First submission succeeds
    const req1 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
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
        partyVotes: [{ partyId: 'party-apc', voteCount: 295 }],
      }),
    });
    const res1 = await app.fetch(req1, env);
    expect(res1.status).toBe(201);

    // Second submission with DIFFERENT figures for the same station & race must be rejected (409)
    const req2 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 500,
        accreditedVoters: 350, // Different accredited count
        rejectedBallots: 10,
        partyVotes: [{ partyId: 'party-apc', voteCount: 340 }],
      }),
    });
    const res2 = await app.fetch(req2, env);
    expect(res2.status).toBe(409);

    const body2: any = await res2.json();
    expect(body2.success).toBe(false);
    expect(body2.error.code).toBe('CONFLICT_SUBMISSION_EXISTS');
  });

  it('handles concurrent submission attempts gracefully without corrupting database or creating duplicate rows', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const payload = {
      contestId: 'CONT-PRES-2027',
      stateCode: 'FC',
      lgaCode: '06',
      wardCode: '01',
      pollingUnitCode: '001',
      registeredVoters: 500,
      accreditedVoters: 300,
      rejectedBallots: 5,
      partyVotes: [{ partyId: 'party-apc', voteCount: 295 }],
    };

    // Fire 2 concurrent requests simultaneously
    const req1 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const req2 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });

    const [res1, res2] = await Promise.all([app.fetch(req1, env), app.fetch(req2, env)]);

    // One succeeds with 201 (Created); the concurrent one receives 200 (idempotent acknowledgment) or 409
    expect([200, 201]).toContain(res1.status);
    expect([200, 201]).toContain(res2.status);
    expect(new Set([res1.status, res2.status])).toEqual(new Set([200, 201]));

    // Database verification: EXACTLY 1 row in result_submissions
    const { sqlite } = createTestEnv();
    const rows = sqlite
      .prepare(
        "SELECT count(*) as c FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND state_code = 'FC' AND lga_code = '06' AND ward_code = '01' AND polling_unit_code = '001'"
      )
      .get() as any;
    expect(rows.c).toBe(1);
  });

  it('resilient notification: queue failure does NOT roll back or invalidate the committed result', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Simulate an unexpected queue failure (e.g. queue broker unavailable)
    env.COLLATION_ALERTS_QUEUE = {
      send: async () => {
        throw new Error('Simulated Cloudflare Queue timeout');
      },
      sendBatch: async () => {
        throw new Error('Simulated Queue timeout');
      },
    } as unknown as Queue<any>;

    const req = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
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
        partyVotes: [{ partyId: 'party-apc', voteCount: 295 }],
      }),
    });

    const res = await app.fetch(req, env);
    // Crucial requirement: Result MUST be committed successfully despite queue failure!
    expect(res.status).toBe(201);
    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.confirmationCode).toBeDefined();

    // Verify record exists in database
    const { sqlite } = createTestEnv();
    const row = sqlite.prepare('SELECT * FROM result_submissions WHERE id = ?').get(body.data.submissionId) as any;
    expect(row).toBeDefined();
    expect(row.status).toBe('submitted');
  });
});

describe('Phase 4 Super Admin Result Corrections (Authoritative Rule A)', () => {
  beforeEach(() => {
    cleanTestRecords();
  });

  afterEach(() => {
    cleanTestRecords();
  });

  it('strictly forbids non-SUPER_ADMIN users from correcting submitted results (403)', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const stateAdminToken = await getAuthToken(env, 'admin.state.fct', 'StateAdminFC@2027!');

    // 1. Submit initial result
    const subReq = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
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
        partyVotes: [{ partyId: 'party-apc', voteCount: 295 }],
      }),
    });
    const subRes = await app.fetch(subReq, env);
    const subBody: any = await subRes.json();
    const submissionId = subBody.data.submissionId;

    // 2. State Admin attempts correction -> Must receive 403 Forbidden
    const stateReq = new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${stateAdminToken}`,
      },
      body: JSON.stringify({
        reason: 'Attempted State Admin adjustment',
        figures: {
          accreditedVoters: 310,
          rejectedBallots: 5,
          partyVotes: [{ partyId: 'party-apc', voteCount: 305 }],
        },
      }),
    });
    const stateRes = await app.fetch(stateReq, env);
    expect(stateRes.status).toBe(403);
    const stateBody: any = await stateRes.json();
    expect(stateBody.error.code).toBe('FORBIDDEN_RESULT_MODIFICATION');

    // 3. Election Officer attempts correction -> Must receive 403 Forbidden
    const officerReq = new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
      },
      body: JSON.stringify({
        reason: 'Attempted Officer self-correction',
        figures: { accreditedVoters: 310, rejectedBallots: 5 },
      }),
    });
    const officerRes = await app.fetch(officerReq, env);
    expect(officerRes.status).toBe(403);
    const officerBody: any = await officerRes.json();
    expect(officerBody.error.code).toBe('FORBIDDEN_RESULT_MODIFICATION');
  });

  it('allows SUPER_ADMIN to correct results, records correction history and preserves original audit trail', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // 1. Submit initial result
    const subReq = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
      },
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
          { partyId: 'party-lp', voteCount: 140 },
        ],
      }),
    });
    const subRes = await app.fetch(subReq, env);
    const subBody: any = await subRes.json();
    const submissionId = subBody.data.submissionId;

    // 2. Super Admin applies correction
    const correctReq = new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        reason: 'Recount audit ordered under Electoral Tribunal Directive #882',
        incidentReference: 'TRIB-2027-FC-001',
        figures: {
          registeredVoters: 500,
          accreditedVoters: 300,
          rejectedBallots: 5, // 5 ballots deemed valid upon recount
          partyVotes: [
            { partyId: 'party-apc', voteCount: 152 },
            { partyId: 'party-lp', voteCount: 143 },
          ],
        },
      }),
    });
    const correctRes = await app.fetch(correctReq, env);
    expect(correctRes.status).toBe(200);

    const correctBody: any = await correctRes.json();
    expect(correctBody.success).toBe(true);
    expect(correctBody.data.previousRevision).toBe(1);
    expect(correctBody.data.newRevision).toBe(2);
    expect(correctBody.data.correctedBy).toBe('admin.super');

    // 3. Verify submission details show updated revision and corrections list
    const detailReq = new Request(`http://localhost/api/v2/results/${submissionId}`, {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const detailRes = await app.fetch(detailReq, env);
    const detailBody: any = await detailRes.json();

    expect(detailBody.data.revision).toBe(2);
    expect(detailBody.data.totalValidVotes).toBe(295); // 152 + 143
    expect(detailBody.data.rejectedBallots).toBe(5);
    expect(detailBody.data.corrections.length).toBe(1);
    expect(detailBody.data.corrections[0].reason).toContain('Electoral Tribunal Directive #882');
    expect(detailBody.data.corrections[0].originalFiguresJson).toBeDefined();
    expect(detailBody.data.corrections[0].modifiedFiguresJson).toBeDefined();

    // 4. Verify audit_events record
    const { sqlite } = createTestEnv();
    const auditRow = sqlite
      .prepare("SELECT * FROM audit_events WHERE action = 'RESULT_CORRECTED' AND entity_id = ?")
      .get(submissionId) as any;
    expect(auditRow).toBeDefined();
    expect(auditRow.reason).toContain('Super Admin correction');
  });
});

describe('Phase 4 Scoped Visibility & Officer History (/api/v2/results/my-submissions)', () => {
  beforeEach(() => {
    cleanTestRecords();
  });

  afterEach(() => {
    cleanTestRecords();
  });

  it('allows Election Officer to query their own submission history and receipts', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Submit a result
    const subReq = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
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
    await app.fetch(subReq, env);

    // Query my submissions
    const myReq = new Request('http://localhost/api/v2/results/my-submissions', {
      headers: { Authorization: `Bearer ${officerToken}` },
    });
    const myRes = await app.fetch(myReq, env);
    expect(myRes.status).toBe(200);

    const myBody: any = await myRes.json();
    expect(myBody.success).toBe(true);
    expect(myBody.count).toBe(1);
    expect(myBody.data[0].delimitationCode).toBe('FC-06-01-001');
    expect(myBody.data[0].confirmationCode).toMatch(/^INEC-EC8A-/);
  });

  it('enforces geographic scope on result listing: STATE_ADMIN only sees results in their state', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const lagosAdminToken = await getAuthToken(env, 'admin.state.lagos', 'StateAdminLA@2027!');
    const fctAdminToken = await getAuthToken(env, 'admin.state.fct', 'StateAdminFC@2027!');

    // Submit result in FCT (FC)
    const subReq = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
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
    await app.fetch(subReq, env);

    // FCT Admin sees the result
    const fctReq = new Request('http://localhost/api/v2/results', {
      headers: { Authorization: `Bearer ${fctAdminToken}` },
    });
    const fctRes = await app.fetch(fctReq, env);
    const fctBody: any = await fctRes.json();
    expect(fctBody.count).toBe(1);

    // Lagos Admin cannot query FCT results (403 or 0 results in LA)
    const laQueryReq = new Request('http://localhost/api/v2/results?stateCode=FC', {
      headers: { Authorization: `Bearer ${lagosAdminToken}` },
    });
    const laQueryRes = await app.fetch(laQueryReq, env);
    expect(laQueryRes.status).toBe(403);

    // Lagos Admin query default scope returns 0 results
    const laReq = new Request('http://localhost/api/v2/results', {
      headers: { Authorization: `Bearer ${lagosAdminToken}` },
    });
    const laRes = await app.fetch(laReq, env);
    const laBody: any = await laRes.json();
    expect(laBody.count).toBe(0);
  });
});

describe('Phase 4 Extended Result Capture, Receipts, Upload Sessions & Validation APIs', () => {
  beforeEach(() => {
    cleanTestRecords();
  });

  afterEach(() => {
    cleanTestRecords();
  });

  it('validates result figures via POST /api/v2/results/validate without persisting to D1', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Valid payload
    const validReq = new Request('http://localhost/api/v2/results/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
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
          { partyId: 'party-apc', voteCount: 200 },
          { partyId: 'party-pdp', voteCount: 95 },
        ],
      }),
    });
    const validRes = await app.fetch(validReq, env);
    expect(validRes.status).toBe(200);
    const validBody: any = await validRes.json();
    expect(validBody.success).toBe(true);
    expect(validBody.valid).toBe(true);
    expect(validBody.summary.totalValidVotes).toBe(295);
    expect(validBody.summary.totalVotesCast).toBe(300);

    // 2. Duplicate party entries rejected
    const dupReq = new Request('http://localhost/api/v2/results/validate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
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
          { partyId: 'party-apc', voteCount: 150 },
          { partyId: 'party-apc', voteCount: 50 },
        ],
      }),
    });
    const dupRes = await app.fetch(dupReq, env);
    expect(dupRes.status).toBe(400);
    const dupBody: any = await dupRes.json();
    expect(dupBody.error.code).toBe('DUPLICATE_PARTY_ENTRY');
  });

  it('submits via POST /api/v2/results/submit and retrieves official receipt via GET /api/v2/results/:id/receipt', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Submit via /submit route
    const subReq = new Request('http://localhost/api/v2/results/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 600,
        accreditedVoters: 400,
        rejectedBallots: 10,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 250 },
          { partyId: 'party-lp', voteCount: 140 },
        ],
      }),
    });
    const subRes = await app.fetch(subReq, env);
    expect(subRes.status).toBe(201);
    const subBody: any = await subRes.json();
    const submissionId = subBody.data.submissionId;
    expect(submissionId).toBeDefined();

    // Query official receipt
    const rcptReq = new Request(`http://localhost/api/v2/results/${submissionId}/receipt`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const rcptRes = await app.fetch(rcptReq, env);
    expect(rcptRes.status).toBe(200);
    const rcptBody: any = await rcptRes.json();
    expect(rcptBody.success).toBe(true);
    expect(rcptBody.data.submissionId).toBe(submissionId);
    expect(rcptBody.data.confirmationCode).toBe(subBody.data.confirmationCode);
    expect(rcptBody.data.delimitationCode).toBe('FC-06-01-001');
    expect(rcptBody.data.totalValidVotes).toBe(390);
    expect(rcptBody.data.totalVotesCast).toBe(400);
  });

  it('rejects reuse of the same idempotency key with a conflicting payload (409)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const key = `idem-conflict-${Date.now()}`;

    // First submission with initial figures
    const req1 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
        Authorization: `Bearer ${token}`,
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
    const res1 = await app.fetch(req1, env);
    expect(res1.status).toBe(201);

    // Second submission with DIFFERENT figures using the SAME idempotency key -> 409
    const req2 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
        registeredVoters: 500,
        accreditedVoters: 300, // Different accredited count
        rejectedBallots: 10,
        partyVotes: [{ partyId: 'party-apc', voteCount: 290 }],
      }),
    });
    const res2 = await app.fetch(req2, env);
    expect(res2.status).toBe(409);
    const body2: any = await res2.json();
    expect(body2.error.code).toBe('IDEMPOTENCY_KEY_PAYLOAD_MISMATCH');
  });

  it('creates evidence upload sessions and verifies uploaded evidence integrity', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Create upload session
    const sessReq = new Request('http://localhost/api/v2/evidence/upload-sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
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
    const sessRes = await app.fetch(sessReq, env);
    expect(sessRes.status).toBe(201);
    const sessBody: any = await sessRes.json();
    expect(sessBody.data.sessionId).toBeDefined();
    expect(sessBody.data.objectKey).toContain('evidence/');

    // 2. Upload file
    const mockBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const uploadReq = new Request('http://localhost/api/v2/evidence/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        fileBase64: btoa(String.fromCharCode(...mockBytes)),
        mimeType: 'image/png',
        evidenceType: 'result_photo',
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
      }),
    });
    const uploadRes = await app.fetch(uploadReq, env);
    expect(uploadRes.status).toBe(201);
    const uploadBody: any = await uploadRes.json();
    const evidenceId = uploadBody.data.id;

    // 3. Verify evidence checksum against R2
    const verifyReq = new Request(`http://localhost/api/v2/evidence/${evidenceId}/verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const verifyRes = await app.fetch(verifyReq, env);
    expect(verifyRes.status).toBe(200);
    const verifyBody: any = await verifyRes.json();
    expect(verifyBody.success).toBe(true);
    expect(verifyBody.data.verificationStatus).toBe('verified');
  });

  it('manages result drafts and applies Rule A corrections via PATCH /api/v2/admin/results/:id/edit', async () => {
    const { env } = createTestEnv();
    const eoToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const saToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // 1. Save draft
    const draftReq = new Request('http://localhost/api/v2/results/drafts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
      body: JSON.stringify({
        contestId: 'CONT-PRES-2027',
        pollingUnitId: 'FC-06-01-001',
        accreditedVoters: 250,
      }),
    });
    const draftRes = await app.fetch(draftReq, env);
    expect(draftRes.status).toBe(201);
    const draftBody: any = await draftRes.json();
    const draftId = draftBody.data.id;
    expect(draftId).toBeDefined();

    // 2. Submit initial result
    const subReq = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${eoToken}` },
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
    const subRes = await app.fetch(subReq, env);
    const subBody: any = await subRes.json();
    const submissionId = subBody.data.submissionId;

    // 3. Super Admin applies correction via PATCH /api/v2/admin/results/:id/edit
    const editReq = new Request(`http://localhost/api/v2/admin/results/${submissionId}/edit`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${saToken}` },
      body: JSON.stringify({
        reason: 'Tribunal adjustment of arithmetic error in party APC tally',
        figures: {
          registeredVoters: 500,
          accreditedVoters: 250,
          rejectedBallots: 5,
          partyVotes: [{ partyId: 'party-apc', voteCount: 240 }],
        },
      }),
    });
    const editRes = await app.fetch(editReq, env);
    expect(editRes.status).toBe(200);
    const editBody: any = await editRes.json();
    expect(editBody.data.newRevision).toBe(2);

    // 4. Query corrections history
    const corrReq = new Request(`http://localhost/api/v2/results/${submissionId}/corrections`, {
      headers: { Authorization: `Bearer ${saToken}` },
    });
    const corrRes = await app.fetch(corrReq, env);
    expect(corrRes.status).toBe(200);
    const corrBody: any = await corrRes.json();
    expect(corrBody.count).toBe(1);
    expect(corrBody.data[0].newRevision).toBe(2);
  });
});
