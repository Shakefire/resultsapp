// backend/tests/security-hardening.test.ts
// Phase 8 Comprehensive Security Hardening & Penetration Defense Verification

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

function cleanSecurityRecords() {
  const { sqlite } = createTestEnv();
  sqlite.exec(`
    DELETE FROM published_result_history;
    DELETE FROM published_contests;
    DELETE FROM aggregated_results;
    DELETE FROM collation_anomalies;
    DELETE FROM submission_party_votes WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'sec-%';
    DELETE FROM result_corrections WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'sec-%';
    DELETE FROM evidence_files WHERE id LIKE 'sec-ev-%' OR submission_id LIKE 'sub-%' OR submission_id LIKE 'sec-%';
    DELETE FROM result_submissions WHERE id LIKE 'sub-%' OR id LIKE 'sec-%';
  `);
}

describe('Phase 8 Comprehensive Security Hardening & Defense Testing', () => {
  beforeEach(() => {
    cleanSecurityRecords();
    const { sqlite } = createTestEnv();
    sqlite.exec(`
      UPDATE users SET account_status = 'active' WHERE login_id IN ('po.amac.pu001', 'admin.state.fct', 'admin.super');
      UPDATE user_assignments SET is_active = 1 WHERE user_id IN (
        SELECT id FROM users WHERE login_id IN ('po.amac.pu001', 'admin.state.fct', 'admin.super')
      );
      UPDATE elections SET status = 'open' WHERE id = 'ELEC-GEN-2027';
    `);
  });

  afterEach(() => {
    cleanSecurityRecords();
  });

  // ── 1. Authentication & Session Hardening ──────────────────────────────────
  it('1. Rejects unauthenticated requests, malformed tokens, and revoked sessions', async () => {
    const { env, kvMap } = createTestEnv();

    // Missing token
    const noTokenReq = new Request('http://localhost/api/v2/auth/me');
    const noTokenRes = await app.fetch(noTokenReq, env);
    expect(noTokenRes.status).toBe(401);

    // Malformed / forged token
    const badTokenReq = new Request('http://localhost/api/v2/auth/me', {
      headers: { Authorization: 'Bearer invalid.token.payload' },
    });
    const badTokenRes = await app.fetch(badTokenReq, env);
    expect(badTokenRes.status).toBe(401);

    // Valid login
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const validReq = new Request('http://localhost/api/v2/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const validRes = await app.fetch(validReq, env);
    expect(validRes.status).toBe(200);

    // Logout / session revocation
    const logoutReq = new Request('http://localhost/api/v2/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    const logoutRes = await app.fetch(logoutReq, env);
    expect(logoutRes.status).toBe(200);

    // Replay revoked token -> 401 Unauthorized
    const replayReq = new Request('http://localhost/api/v2/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const replayRes = await app.fetch(replayReq, env);
    expect(replayRes.status).toBe(401);
  });

  // ── 2. Horizontal Privilege Escalation Prevention ──────────────────────────
  it('2. Prevents horizontal privilege escalation: state admin cannot access other states', async () => {
    const { env } = createTestEnv();
    const fctAdminToken = await getAuthToken(env, 'admin.state.fct', 'StateAdminFC@2027!');

    // FCT Admin querying FCT results -> Allowed (200)
    const fctQuery = new Request('http://localhost/api/v2/results?stateCode=FC', {
      headers: { Authorization: `Bearer ${fctAdminToken}` },
    });
    const fctRes = await app.fetch(fctQuery, env);
    expect(fctRes.status).toBe(200);

    // FCT Admin attempting to query Lagos (LA) results -> Strictly Forbidden (403)
    const lagosQuery = new Request('http://localhost/api/v2/results?stateCode=LA', {
      headers: { Authorization: `Bearer ${fctAdminToken}` },
    });
    const lagosRes = await app.fetch(lagosQuery, env);
    expect(lagosRes.status).toBe(403);
    const lagosData: any = await lagosRes.json();
    expect(lagosData.error.code).toBe('FORBIDDEN');

    // FCT Admin attempting to query Kano (KN) breakdown -> Strictly Forbidden (403)
    const kanoBreakdown = new Request(
      'http://localhost/api/v2/collation/contests/CONT-PRES-2027/breakdown?parentLevel=state&stateCode=KN',
      {
        headers: { Authorization: `Bearer ${fctAdminToken}` },
      }
    );
    const kanoRes = await app.fetch(kanoBreakdown, env);
    expect(kanoRes.status).toBe(403);
  });

  // ── 3. Vertical Privilege Escalation Prevention ────────────────────────────
  it('3. Prevents vertical privilege escalation: lower roles cannot perform admin functions', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const fctAdminToken = await getAuthToken(env, 'admin.state.fct', 'StateAdminFC@2027!');

    // 3.1 Polling Unit Staff attempts to access Super Admin security audit logs -> 403
    const officerAuditReq = new Request('http://localhost/api/v2/admin/audit-logs', {
      headers: { Authorization: `Bearer ${officerToken}` },
    });
    const officerAuditRes = await app.fetch(officerAuditReq, env);
    expect(officerAuditRes.status).toBe(403);

    // 3.2 State Admin attempts to access nationwide Super Admin security audit logs -> 403
    const stateAuditReq = new Request('http://localhost/api/v2/admin/audit-logs', {
      headers: { Authorization: `Bearer ${fctAdminToken}` },
    });
    const stateAuditRes = await app.fetch(stateAuditReq, env);
    expect(stateAuditRes.status).toBe(403);

    // 3.3 Polling Unit Staff attempts to trigger manual collation recalculation -> 403
    const recalcReq = new Request('http://localhost/api/v2/collation/recalculate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
      },
      body: JSON.stringify({ contestId: 'CONT-PRES-2027' }),
    });
    const recalcRes = await app.fetch(recalcReq, env);
    expect(recalcRes.status).toBe(403);

    // 3.4 Polling Unit Staff attempts to create user duty assignments -> 403
    const assignReq = new Request('http://localhost/api/v2/assignments', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
      },
      body: JSON.stringify({
        userId: 'any-user-id',
        role: 'SUPER_ADMIN',
        electionId: 'ELEC-GEN-2027',
      }),
    });
    const assignRes = await app.fetch(assignReq, env);
    expect(assignRes.status).toBe(403);
  });

  // ── 4. Authoritative Business Rule A Enforcement ───────────────────────────
  it('4. Strictly restricts result modification to SUPER_ADMIN only (Rule A)', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const stateAdminToken = await getAuthToken(env, 'admin.state.fct', 'StateAdminFC@2027!');
    const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // Submit initial result
    const submitReq = new Request('http://localhost/api/v2/results', {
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
        partyVotes: [
          { partyId: 'party-apc', voteCount: 150 },
          { partyId: 'party-pdp', voteCount: 145 },
        ],
      }),
    });
    const submitRes = await app.fetch(submitReq, env);
    expect(submitRes.status).toBe(201);
    const { data: { submissionId } } = (await submitRes.json()) as any;

    // Attempt 1: The submitting Election Officer attempts to modify their own submission -> 403
    const officerEdit = await app.fetch(
      new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`,
        },
        body: JSON.stringify({ reason: 'Officer recount', figures: {} }),
      }),
      env
    );
    expect(officerEdit.status).toBe(403);
    const err1: any = await officerEdit.json();
    expect(err1.error.code).toBe('FORBIDDEN_RESULT_MODIFICATION');

    // Attempt 2: The State Admin of FCT attempts to modify the submission -> 403
    const stateEdit = await app.fetch(
      new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateAdminToken}`,
        },
        body: JSON.stringify({ reason: 'State Admin override', figures: {} }),
      }),
      env
    );
    expect(stateEdit.status).toBe(403);
    const err2: any = await stateEdit.json();
    expect(err2.error.code).toBe('FORBIDDEN_RESULT_MODIFICATION');

    // Attempt 3: SUPER_ADMIN performs authorized modification -> 200
    const superEdit = await app.fetch(
      new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({
          reason: 'Official recount authorized under Electoral Act',
          figures: {
            registeredVoters: 500,
            accreditedVoters: 300,
            rejectedBallots: 5,
            partyVotes: [
              { partyId: 'party-apc', voteCount: 155 },
              { partyId: 'party-pdp', voteCount: 140 },
            ],
          },
        }),
      }),
      env
    );
    expect(superEdit.status).toBe(200);
    const successBody: any = await superEdit.json();
    expect(successBody.success).toBe(true);
    expect(successBody.data.newRevision).toBe(2);
  });

  // ── 5. SQL Injection Resilience ───────────────────────────────────────────
  it('5. Resists SQL injection payloads across all query parameters and JSON inputs', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const sqliPayloads = [
      "' OR '1'='1",
      "'; DROP TABLE users; --",
      "1; SELECT * FROM users;",
      "' UNION SELECT NULL, NULL, NULL, NULL --",
      "admin'--",
    ];

    for (const payload of sqliPayloads) {
      // Test in stateCode query parameter
      const req1 = new Request(
        `http://localhost/api/v2/geography/states/${encodeURIComponent(payload)}/lgas`
      );
      const res1 = await app.fetch(req1, env);
      expect(res1.status).toBe(200); // Handled safely via parameterized query, returns 0 rows
      const data1: any = await res1.json();
      expect(data1.data).toEqual([]);

      // Test in public search query
      const req2 = new Request(
        `http://localhost/api/v2/public/results/CONT-PRES-2027/polling-units?search=${encodeURIComponent(payload)}`
      );
      const res2 = await app.fetch(req2, env);
      expect([200, 404]).toContain(res2.status); // Clean response, no unhandled 500 SQL crash
    }
  });

  // ── 6. Public Portal Zero PII Exposure Invariant ───────────────────────────
  it('6. Enforces strict zero-PII exposure across all unauthenticated public endpoints', async () => {
    const { env } = createTestEnv();
    const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Submit and publish a result
    await app.fetch(
      new Request('http://localhost/api/v2/results', {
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
          partyVotes: [
            { partyId: 'party-apc', voteCount: 150 },
            { partyId: 'party-pdp', voteCount: 145 },
          ],
        }),
      }),
      env
    );

    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    // 2. Query public endpoints and assert zero private fields
    const endpoints = [
      'http://localhost/api/v2/public/results/elections',
      'http://localhost/api/v2/public/results/contests',
      'http://localhost/api/v2/public/results/summary',
      'http://localhost/api/v2/public/results/CONT-PRES-2027',
      'http://localhost/api/v2/public/results/CONT-PRES-2027/breakdown',
      'http://localhost/api/v2/public/results/CONT-PRES-2027/polling-units',
    ];

    for (const url of endpoints) {
      const res = await app.fetch(new Request(url), env);
      expect(res.status).toBe(200);
      const rawText = await res.text();

      // Prohibited private leaks
      expect(rawText).not.toContain('passwordHash');
      expect(rawText).not.toContain('phoneNumber');
      expect(rawText).not.toContain('ElectionOfficer001');
      expect(rawText).not.toContain('po.amac.pu001');
      expect(rawText).not.toContain('audit_events');
    }
  });
});
