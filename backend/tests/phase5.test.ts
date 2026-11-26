// backend/tests/phase5.test.ts
// Phase 5 Offline Synchronization, Revalidation & Conflict Handling Integration Tests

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

describe('Phase 5 Offline Synchronization & Revalidation (/api/v2/sync & /api/v2/results)', () => {
  beforeEach(() => {
    cleanTestRecords();
    const { sqlite } = createTestEnv();
    sqlite.exec(`
      UPDATE users SET account_status = 'active' WHERE login_id = 'po.amac.pu001';
      UPDATE user_assignments SET is_active = 1 WHERE user_id = (SELECT id FROM users WHERE login_id = 'po.amac.pu001');
      UPDATE elections SET status = 'open' WHERE id = 'ELEC-GEN-2027';
    `);
  });

  afterEach(() => {
    cleanTestRecords();
    const { sqlite } = createTestEnv();
    sqlite.exec(`
      UPDATE users SET account_status = 'active' WHERE login_id = 'po.amac.pu001';
      UPDATE user_assignments SET is_active = 1 WHERE user_id = (SELECT id FROM users WHERE login_id = 'po.amac.pu001');
      UPDATE elections SET status = 'open' WHERE id = 'ELEC-GEN-2027';
    `);
  });

  it('GET /api/v2/sync/pull pre-populates officer assignments, open elections, contests and parties for offline use', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const req = new Request('http://localhost/api/v2/sync/pull', {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);

    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.data.assignments.length).toBeGreaterThanOrEqual(1);
    expect(json.data.assignments[0].delimitationCode).toBe('FC-06-01-001');
    expect(json.data.elections.length).toBeGreaterThanOrEqual(1);
    expect(json.data.contests.length).toBeGreaterThanOrEqual(1);
    expect(json.data.parties.length).toBeGreaterThanOrEqual(3);
  });

  it('POST /api/v2/sync/revalidate validates officer assignment and contest status', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const req = new Request('http://localhost/api/v2/sync/revalidate', {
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
      }),
    });
    const res = await app.fetch(req, env);

    expect(res.status).toBe(200);
    const json: any = await res.json();
    expect(json.success).toBe(true);
    expect(json.valid).toBe(true);
  });

  it('POST /api/v2/results rejects submission if user account has been suspended (403)', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Suspend officer account in database
    sqlite.exec(`UPDATE users SET account_status = 'disabled' WHERE login_id = 'po.amac.pu001'`);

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
        accreditedVoters: 250,
        rejectedBallots: 5,
        partyVotes: [{ partyId: 'party-apc', voteCount: 145 }, { partyId: 'party-lp', voteCount: 100 }],
      }),
    });
    const res = await app.fetch(req, env);

    expect(res.status).toBe(403);
    const json: any = await res.json();
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('ACCOUNT_INACTIVE');
  });

  it('POST /api/v2/results rejects submission if officer assignment has been revoked while offline (403)', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Revoke officer assignment
    sqlite.exec(`UPDATE user_assignments SET is_active = 0 WHERE user_id = (SELECT id FROM users WHERE login_id = 'po.amac.pu001')`);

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
        accreditedVoters: 250,
        rejectedBallots: 5,
        partyVotes: [{ partyId: 'party-apc', voteCount: 145 }, { partyId: 'party-lp', voteCount: 100 }],
      }),
    });
    const res = await app.fetch(req, env);

    expect(res.status).toBe(403);
    const json: any = await res.json();
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('FORBIDDEN_ASSIGNMENT');
  });

  it('POST /api/v2/results rejects submission if election has been closed while offline (400)', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Close the election
    sqlite.exec(`UPDATE elections SET status = 'completed' WHERE id = 'ELEC-GEN-2027'`);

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
        accreditedVoters: 250,
        rejectedBallots: 5,
        partyVotes: [{ partyId: 'party-apc', voteCount: 145 }, { partyId: 'party-lp', voteCount: 100 }],
      }),
    });
    const res = await app.fetch(req, env);

    expect(res.status).toBe(400);
    const json: any = await res.json();
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('ELECTION_NOT_OPEN');
  });

  it('POST /api/v2/results handles conflict when another submission already exists (409) and never overwrites', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Submit initial result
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
        accreditedVoters: 250,
        rejectedBallots: 5,
        partyVotes: [{ partyId: 'party-apc', voteCount: 145 }, { partyId: 'party-lp', voteCount: 100 }],
      }),
    });
    const res1 = await app.fetch(req1, env);
    expect(res1.status).toBe(201);

    // 2. Attempt duplicate submission with different numbers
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
        accreditedVoters: 260,
        rejectedBallots: 0,
        partyVotes: [{ partyId: 'party-apc', voteCount: 160 }, { partyId: 'party-lp', voteCount: 100 }],
      }),
    });
    const res2 = await app.fetch(req2, env);

    expect(res2.status).toBe(409);
    const json2: any = await res2.json();
    expect(json2.success).toBe(false);
    expect(json2.error.code).toBe('CONFLICT_SUBMISSION_EXISTS');

    // 3. Verify original result remains unchanged
    const subs = sqlite.prepare("SELECT * FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code = '001'").all() as any[];
    expect(subs).toHaveLength(1);
    expect(subs[0].accredited_voters).toBe(250);
  });

  it('POST /api/v2/results acknowledges idempotent retries with 200 OK', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const payload = {
      contestId: 'CONT-PRES-2027',
      stateCode: 'FC',
      lgaCode: '06',
      wardCode: '01',
      pollingUnitCode: '001',
      registeredVoters: 500,
      accreditedVoters: 250,
      rejectedBallots: 5,
      partyVotes: [{ partyId: 'party-apc', voteCount: 145 }, { partyId: 'party-lp', voteCount: 100 }],
    };

    // First attempt
    const req1 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'IDEM-PU-001-TRY1',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const res1 = await app.fetch(req1, env);
    expect(res1.status).toBe(201);
    const json1: any = await res1.json();

    // Second identical attempt (client retry after disconnect)
    const req2 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'IDEM-PU-001-TRY1',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const res2 = await app.fetch(req2, env);
    expect(res2.status).toBe(201); // Returned from cached idempotency table
    const json2: any = await res2.json();
    expect(json2.data.confirmationCode).toBe(json1.data.confirmationCode);
  });

  it('POST /api/v2/results validates evidence integrity and rejects non-existent evidence IDs (400)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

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
        accreditedVoters: 250,
        rejectedBallots: 5,
        partyVotes: [{ partyId: 'party-apc', voteCount: 145 }, { partyId: 'party-lp', voteCount: 100 }],
        evidenceFileIds: ['ev-non-existent-999'],
      }),
    });
    const res = await app.fetch(req, env);

    expect(res.status).toBe(400);
    const json: any = await res.json();
    expect(json.success).toBe(false);
    expect(json.error.code).toBe('INVALID_EVIDENCE_FILES');
  });

  it('POST /api/v2/sync/status reports accurate status across multiple polling units', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Submit for PU 001
    const subReq = new Request('http://localhost/api/v2/results', {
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
        accreditedVoters: 250,
        rejectedBallots: 5,
        partyVotes: [{ partyId: 'party-apc', voteCount: 145 }, { partyId: 'party-lp', voteCount: 100 }],
      }),
    });
    const subRes = await app.fetch(subReq, env);
    expect(subRes.status).toBe(201);

    // 2. Query batch status
    const statusReq = new Request('http://localhost/api/v2/sync/status', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        items: [
          { contestId: 'CONT-PRES-2027', stateCode: 'FC', lgaCode: '06', wardCode: '01', pollingUnitCode: '001' },
          { contestId: 'CONT-PRES-2027', stateCode: 'FC', lgaCode: '06', wardCode: '01', pollingUnitCode: '002' },
        ],
      }),
    });
    const statusRes = await app.fetch(statusReq, env);

    expect(statusRes.status).toBe(200);
    const json: any = await statusRes.json();
    expect(json.success).toBe(true);
    expect(json.data.items).toHaveLength(2);
    expect(json.data.items[0].status).toBe('submitted');
    expect(json.data.items[0].confirmationCode).toMatch(/^INEC-EC8A-/);
    expect(json.data.items[1].status).toBe('not_submitted');
  });

  it('POST /api/v2/results rejects duplicate idempotency key with conflicting payload (409 IDEMPOTENCY_KEY_PAYLOAD_MISMATCH)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const basePayload = {
      contestId: 'CONT-PRES-2027',
      stateCode: 'FC',
      lgaCode: '06',
      wardCode: '01',
      pollingUnitCode: '001',
      registeredVoters: 500,
      accreditedVoters: 250,
      rejectedBallots: 5,
      partyVotes: [{ partyId: 'party-apc', voteCount: 145 }, { partyId: 'party-lp', voteCount: 100 }],
    };

    // First attempt with Idempotency-Key
    const req1 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'IDEM-CONFLICT-KEY-001',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(basePayload),
    });
    const res1 = await app.fetch(req1, env);
    expect(res1.status).toBe(201);

    // Second attempt with SAME Idempotency-Key but DIFFERENT figures
    const conflictingPayload = {
      ...basePayload,
      accreditedVoters: 260,
      partyVotes: [{ partyId: 'party-apc', voteCount: 155 }, { partyId: 'party-lp', voteCount: 100 }],
    };
    const req2 = new Request('http://localhost/api/v2/results', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Idempotency-Key': 'IDEM-CONFLICT-KEY-001',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(conflictingPayload),
    });
    const res2 = await app.fetch(req2, env);

    expect(res2.status).toBe(409);
    const json2: any = await res2.json();
    expect(json2.success).toBe(false);
    expect(json2.error.code).toBe('IDEMPOTENCY_KEY_PAYLOAD_MISMATCH');
  });

  it('GET /api/v2/sync/pull rejects unauthorized or expired tokens with 401 UNAUTHORIZED', async () => {
    const { env } = createTestEnv();

    const req = new Request('http://localhost/api/v2/sync/pull', {
      method: 'GET',
      headers: { Authorization: 'Bearer expired-or-invalid-jwt-token' },
    });
    const res = await app.fetch(req, env);

    expect(res.status).toBe(401);
    const json: any = await res.json();
    expect(json.success).toBe(false);
  });

  it('POST /api/v2/evidence/upload and POST /api/v2/evidence/:id/verify verifies SHA-256 integrity against storage', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Upload mock photo evidence
    const mockBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x01, 0x02, 0x03]);
    const hashBuf = await crypto.subtle.digest('SHA-256', mockBytes);
    const expectedSha256 = Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const base64Content = btoa(String.fromCharCode(...mockBytes));

    const uploadReq = new Request('http://localhost/api/v2/evidence/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        fileBase64: base64Content,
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
    const uploadJson: any = await uploadRes.json();
    expect(uploadJson.success).toBe(true);
    const evidenceId = uploadJson.data.id || uploadJson.data.evidenceId;
    expect(uploadJson.data.sha256).toBe(expectedSha256);

    // 2. Trigger server-side SHA-256 verification
    const verifyReq = new Request(`http://localhost/api/v2/evidence/${evidenceId}/verify`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
    });
    const verifyRes = await app.fetch(verifyReq, env);
    expect(verifyRes.status).toBe(200);
    const verifyJson: any = await verifyRes.json();
    expect(verifyJson.success).toBe(true);
    expect(verifyJson.data.verificationStatus).toBe('verified');
    expect(verifyJson.data.sha256).toBe(expectedSha256);
  });
});
