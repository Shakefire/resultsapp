// backend/tests/concurrency-hardening.test.ts
// Phase 8 Advanced Concurrency, Atomicity, Multi-Device Sessions, and High-Scale Load Testing

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as crypto from 'node:crypto';
import { app } from '../src/app';
import { createTestEnv } from './helpers/test-d1';
import { resetRateLimitStore } from '../src/middleware/rate-limit';
import { hashPassword } from '../src/auth/crypto';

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

function cleanHardeningRecords() {
  resetRateLimitStore();
  const { sqlite } = createTestEnv();
  sqlite.exec(`
    DELETE FROM published_result_history;
    DELETE FROM published_contests;
    DELETE FROM aggregated_results;
    DELETE FROM collation_anomalies;
    DELETE FROM collation_jobs;
    DELETE FROM admin_notifications;
    DELETE FROM submission_party_votes WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'race-%' OR submission_id LIKE 'load-%';
    DELETE FROM result_corrections WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'race-%' OR submission_id LIKE 'load-%';
    DELETE FROM evidence_files WHERE id LIKE 'race-%' OR id LIKE 'load-%' OR submission_id LIKE 'sub-%' OR submission_id LIKE 'race-%';
    DELETE FROM result_submissions WHERE id LIKE 'sub-%' OR id LIKE 'race-%' OR id LIKE 'load-%';
    DELETE FROM idempotency_keys WHERE operation = 'RESULT_SUBMIT';
    DELETE FROM user_sessions WHERE user_id = 'user-po-officer-02';
    DELETE FROM user_assignments WHERE user_id = 'user-po-officer-02' OR id LIKE 'test-hard-%';
    DELETE FROM user_credentials WHERE user_id = 'user-po-officer-02';
  `);
  try {
    sqlite.exec("DELETE FROM users WHERE id = 'user-po-officer-02';");
  } catch {
    // Expected: Users referenced by immutable audit logs are preserved by SQLite foreign keys
  }
  try {
    sqlite.exec("DELETE FROM audit_events WHERE actor_id = 'user-po-officer-02';");
  } catch {
    // Expected: audit_events are strictly immutable and protected by SQLite engine triggers
  }
}

describe('Phase 8 Advanced Concurrency & Atomicity Hardening', () => {
  beforeEach(() => {
    cleanHardeningRecords();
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
    cleanHardeningRecords();
  });

  // ── 1. Simultaneous Submissions Race Condition ────────────────────────────
  it('handles two simultaneous submissions for the exact same polling unit: exactly one succeeds and one receives 409 Conflict', async () => {
    const { env, sqlite } = createTestEnv();

    const { hashHex, saltHex, iterations } = await hashPassword('DeputyOfficer@2027!');

    // Create a second test officer assigned to the same station
    sqlite.exec(`
      INSERT OR REPLACE INTO users (id, login_id, full_name, account_status)
      VALUES ('user-po-officer-02', 'po.amac.pu001.deputy', 'Deputy Presiding Officer', 'active');
      INSERT OR REPLACE INTO user_credentials (user_id, password_hash, password_salt, iterations)
      VALUES ('user-po-officer-02', '${hashHex}', '${saltHex}', ${iterations});
      INSERT OR REPLACE INTO user_assignments (id, user_id, role, election_id, state_code, lga_code, ward_code, polling_unit_code, is_active)
      VALUES ('test-hard-asn-02', 'user-po-officer-02', 'ELECTION_OFFICER', 'ELEC-GEN-2027', 'FC', '06', '01', '001', 1);
    `);

    const officer1Token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const officer2Token = await getAuthToken(env, 'po.amac.pu001.deputy', 'DeputyOfficer@2027!');

    // Both officers fire submission for the same PU concurrently with DIFFERENT figures
    const payload1 = {
      contestId: 'CONT-PRES-2027',
      stateCode: 'FC',
      lgaCode: '06',
      wardCode: '01',
      pollingUnitCode: '001',
      registeredVoters: 500,
      accreditedVoters: 300,
      rejectedBallots: 5,
      partyVotes: [
        { partyId: 'party-apc', voteCount: 160 },
        { partyId: 'party-pdp', voteCount: 135 },
      ],
      idempotencyKey: `race-pu001-${crypto.randomUUID()}`,
    };

    const payload2 = {
      contestId: 'CONT-PRES-2027',
      stateCode: 'FC',
      lgaCode: '06',
      wardCode: '01',
      pollingUnitCode: '001',
      registeredVoters: 500,
      accreditedVoters: 310,
      rejectedBallots: 10,
      partyVotes: [
        { partyId: 'party-apc', voteCount: 150 },
        { partyId: 'party-pdp', voteCount: 150 },
      ],
      idempotencyKey: `race-pu001-competing-${crypto.randomUUID()}`,
    };

    const [res1, res2] = await Promise.all([
      app.fetch(
        new Request('http://localhost/api/v2/results', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${officer1Token}` },
          body: JSON.stringify(payload1),
        }),
        env
      ),
      app.fetch(
        new Request('http://localhost/api/v2/results', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${officer2Token}` },
          body: JSON.stringify(payload2),
        }),
        env
      ),
    ]);

    const statuses = [res1.status, res2.status].sort();
    // Exactly one must succeed (201) and one must be rejected with 409 Conflict
    expect(statuses).toEqual([201, 409]);

    const jsonConflict: any = res1.status === 409 ? await res1.json() : await res2.json();
    expect(jsonConflict.success).toBe(false);
    expect(jsonConflict.error.code).toBe('CONFLICT_SUBMISSION_EXISTS');

    // Ensure database contains exactly ONE submission record
    const count: any = sqlite
      .prepare(`SELECT count(*) as count FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code = '001' AND is_active = 1`)
      .get();
    expect(count.count).toBe(1);
  });

  // ── 2. Concurrent Super Admin Corrections & Optimistic Locking ─────────────
  it('protects against concurrent Super Admin corrections via optimistic locking (rejects stale revision with 409)', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // 1. Initial submission
    const submitRes = await app.fetch(
      new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${officerToken}` },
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
            { partyId: 'party-apc', voteCount: 160 },
            { partyId: 'party-pdp', voteCount: 135 },
          ],
        }),
      }),
      env
    );
    const submitData: any = await submitRes.json();
    const submissionId = submitData.data.submissionId;

    // 2. Admin A corrects from revision 1 to revision 2
    const corrARes = await app.fetch(
      new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
        body: JSON.stringify({
          expectedRevision: 1, // Admin A expects rev 1
          figures: {
            accreditedVoters: 305,
            rejectedBallots: 5,
            partyVotes: [
              { partyId: 'party-apc', voteCount: 165 },
              { partyId: 'party-pdp', voteCount: 135 },
            ],
          },
          reason: 'Admin A adjustment of accredited count and APC tally',
        }),
      }),
      env
    );
    expect(corrARes.status).toBe(200);
    const corrAData: any = await corrARes.json();
    expect(corrAData.data.newRevision).toBe(2);

    // 3. Admin B attempts correction based on stale revision 1
    const corrBRes = await app.fetch(
      new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
        body: JSON.stringify({
          expectedRevision: 1, // Stale! Revision is now 2
          figures: {
            accreditedVoters: 300,
            rejectedBallots: 5,
            partyVotes: [
              { partyId: 'party-apc', voteCount: 160 },
              { partyId: 'party-pdp', voteCount: 135 },
            ],
          },
          reason: 'Admin B conflicting correction based on old data',
        }),
      }),
      env
    );

    // Must be rejected with 409 Conflict without modifying the record
    expect(corrBRes.status).toBe(409);
    const corrBData: any = await corrBRes.json();
    expect(corrBData.success).toBe(false);
    expect(corrBData.error.code).toBe('CONCURRENT_MODIFICATION_CONFLICT');
  });

  // ── 3. Multi-Device & Independent Session Revocation ───────────────────────
  it('supports multiple concurrent sessions per user and allows independent session revocation', async () => {
    const { env, sqlite } = createTestEnv();
    sqlite.exec(`DELETE FROM user_sessions WHERE user_id = (SELECT id FROM users WHERE login_id = 'po.amac.pu001')`);

    // 1. Login on Device 1
    const req1 = new Request('http://localhost/api/v2/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Device-1-Android' },
      body: JSON.stringify({ loginId: 'po.amac.pu001', password: 'ElectionOfficer001@2027!' }),
    });
    const res1 = await app.fetch(req1, env);
    const data1: any = await res1.json();
    const token1 = data1.data.token;

    // 2. Login on Device 2
    const req2 = new Request('http://localhost/api/v2/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'Device-2-Tablet' },
      body: JSON.stringify({ loginId: 'po.amac.pu001', password: 'ElectionOfficer001@2027!' }),
    });
    const res2 = await app.fetch(req2, env);
    const data2: any = await res2.json();
    const token2 = data2.data.token;

    // Both sessions are valid concurrently
    const me1 = await app.fetch(new Request('http://localhost/api/v2/auth/me', { headers: { Authorization: `Bearer ${token1}` } }), env);
    const me2 = await app.fetch(new Request('http://localhost/api/v2/auth/me', { headers: { Authorization: `Bearer ${token2}` } }), env);
    expect(me1.status).toBe(200);
    expect(me2.status).toBe(200);

    // 3. Query active sessions from Device 1
    const sessionsRes = await app.fetch(
      new Request('http://localhost/api/v2/auth/sessions', {
        headers: { Authorization: `Bearer ${token1}` },
      }),
      env
    );
    expect(sessionsRes.status).toBe(200);
    const sessionsData: any = await sessionsRes.json();
    expect(sessionsData.data.totalActive).toBeGreaterThanOrEqual(2);

    const device2Session = sessionsData.data.sessions.find((s: any) => s.id === data2.data.sessionId);
    expect(device2Session).toBeDefined();
    expect(device2Session.userAgent).toBe('Device-2-Tablet');

    // 4. Revoke Device 2 session specifically
    const revokeRes = await app.fetch(
      new Request(`http://localhost/api/v2/auth/sessions/${device2Session.id}/revoke`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token1}` },
      }),
      env
    );
    expect(revokeRes.status).toBe(200);

    // 5. Verify Device 2 token is revoked (401), while Device 1 token remains valid (200)
    const checkDev2 = await app.fetch(new Request('http://localhost/api/v2/auth/me', { headers: { Authorization: `Bearer ${token2}` } }), env);
    expect(checkDev2.status).toBe(401);

    const checkDev1 = await app.fetch(new Request('http://localhost/api/v2/auth/me', { headers: { Authorization: `Bearer ${token1}` } }), env);
    expect(checkDev1.status).toBe(200);
  });

  // ── 4. Account Suspension Immediate Global Session Invalidation ─────────────
  it('immediately blocks all active device sessions upon administrative account suspension', async () => {
    const { env, sqlite } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Verify token works
    const check1 = await app.fetch(new Request('http://localhost/api/v2/auth/me', { headers: { Authorization: `Bearer ${officerToken}` } }), env);
    expect(check1.status).toBe(200);

    // Super Admin suspends the officer account
    sqlite.exec(`UPDATE users SET account_status = 'disabled' WHERE login_id = 'po.amac.pu001'`);

    // Officer session token immediately receives 403 ACCOUNT_INACTIVE
    const check2 = await app.fetch(new Request('http://localhost/api/v2/auth/me', { headers: { Authorization: `Bearer ${officerToken}` } }), env);
    expect(check2.status).toBe(403);
    const check2Data: any = await check2.json();
    expect(check2Data.error.code).toBe('ACCOUNT_INACTIVE');
  });

  // ── 5. Request Correlation ID Propagation ───────────────────────────────────
  it('echoes X-Request-Id correlation headers across all endpoints and captures in error responses', async () => {
    const { env } = createTestEnv();
    const customCorrelationId = 'client-cid-9876543210';

    // Query health endpoint with custom correlation ID
    const res = await app.fetch(
      new Request('http://localhost/health', {
        headers: { 'X-Request-Id': customCorrelationId },
      }),
      env
    );
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Request-Id')).toBe(customCorrelationId);

    // Error response carries correlation ID in header and body
    const errRes = await app.fetch(
      new Request('http://localhost/api/v2/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Request-Id': customCorrelationId },
        body: JSON.stringify({}), // Missing loginId
      }),
      env
    );
    expect(errRes.headers.get('X-Request-Id')).toBe(customCorrelationId);
  });

  // ── 6. High-Volume Public Results Concurrency Benchmark (100, 500, 1000) ────
  it('measures system performance under 100, 500, and 1,000 concurrent virtual requests', async () => {
    const { env } = createTestEnv();
    const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // Publish contest so public queries hit real cached records
    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    // ── Tier A: 100 Concurrent Requests ──
    const t0 = performance.now();
    const reqs100 = Array.from({ length: 100 }).map(() =>
      app.fetch(new Request('http://localhost/api/v2/public/results/summary'), env)
    );
    const res100 = await Promise.all(reqs100);
    const duration100Ms = performance.now() - t0;
    expect(res100.every((r) => r.status === 200)).toBe(true);
    const rps100 = Math.round((100 / (duration100Ms / 1000)) * 100) / 100;

    console.log(`[LOAD - 100 Virtual Users] Total: ${duration100Ms.toFixed(1)}ms | Mean: ${(duration100Ms / 100).toFixed(2)}ms | Rate: ${rps100} req/sec`);

    // ── Tier B: 500 Concurrent Requests ──
    const t1 = performance.now();
    const reqs500 = Array.from({ length: 500 }).map(() =>
      app.fetch(new Request('http://localhost/api/v2/public/results/summary'), env)
    );
    const res500 = await Promise.all(reqs500);
    const duration500Ms = performance.now() - t1;
    expect(res500.every((r) => r.status === 200)).toBe(true);
    const rps500 = Math.round((500 / (duration500Ms / 1000)) * 100) / 100;

    console.log(`[LOAD - 500 Virtual Users] Total: ${duration500Ms.toFixed(1)}ms | Mean: ${(duration500Ms / 500).toFixed(2)}ms | Rate: ${rps500} req/sec`);

    // ── Tier C: 1,000 Concurrent Requests in 2 batches of 500 ──
    const t2 = performance.now();
    const batch1 = Array.from({ length: 500 }).map(() =>
      app.fetch(new Request('http://localhost/api/v2/public/results/summary'), env)
    );
    const batch2 = Array.from({ length: 500 }).map(() =>
      app.fetch(new Request('http://localhost/api/v2/public/results/summary'), env)
    );
    const res1000Batch1 = await Promise.all(batch1);
    const res1000Batch2 = await Promise.all(batch2);
    const duration1000Ms = performance.now() - t2;
    expect(res1000Batch1.every((r) => r.status === 200)).toBe(true);
    expect(res1000Batch2.every((r) => r.status === 200)).toBe(true);
    const rps1000 = Math.round((1000 / (duration1000Ms / 1000)) * 100) / 100;

    console.log(`[LOAD - 1,000 Virtual Users] Total: ${duration1000Ms.toFixed(1)}ms | Mean: ${(duration1000Ms / 1000).toFixed(2)}ms | Rate: ${rps1000} req/sec`);

    expect(duration100Ms).toBeLessThan(15000);
    expect(duration500Ms).toBeLessThan(15000);
    expect(duration1000Ms).toBeLessThan(25000);
  });

  // ── 7. Atomic Transaction Rollback on Partial Operation Failure ─────────────
  it('guarantees atomic transaction rollback: partial failure in D1 batch rolls back all prior statements', async () => {
    const { env, sqlite } = createTestEnv();

    let errorThrown = false;
    try {
      // Execute a D1 batch where statement 1 succeeds, but statement 2 violates PK uniqueness
      await env.DB.batch([
        env.DB.prepare(
          `INSERT INTO published_contests (id, contest_id, published_by, published_at, version, is_active) VALUES ('atom-pub-001', 'CONT-PRES-2027', 'admin.super', datetime('now'), 1, 1)`
        ),
        env.DB.prepare(
          `INSERT INTO published_contests (id, contest_id, published_by, published_at, version, is_active) VALUES ('atom-pub-001', 'CONT-PRES-2027', 'admin.super', datetime('now'), 1, 1)`
        ),
      ]);
    } catch (err: any) {
      errorThrown = true;
    }

    expect(errorThrown).toBe(true);

    // Verify: Statement 1 was rolled back completely
    const check = sqlite.prepare(`SELECT * FROM published_contests WHERE id = 'atom-pub-001'`).get();
    expect(check).toBeUndefined();
  });

  // ── 8. Rate Limiting Protection ─────────────────────────────────────────────
  it('enforces sliding-window rate limiting on sensitive authentication endpoint after burst exceeding threshold', async () => {
    const { env, sqlite } = createTestEnv();
    resetRateLimitStore();
    sqlite.exec('DELETE FROM rate_limit_coordinators;');

    // Send 50 valid requests within the allowed quota
    const requests = Array.from({ length: 50 }).map(() =>
      app.fetch(
        new Request('http://localhost/api/v2/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ loginId: 'invalid.user', password: 'bad' }),
        }),
        env
      )
    );
    const responses = await Promise.all(requests);
    // All 50 should have been evaluated by auth logic (returning 401, not 429)
    expect(responses.every((r) => r.status === 401)).toBe(true);

    // Request 51 exceeds the configured quota of 50
    const burstRes = await app.fetch(
      new Request('http://localhost/api/v2/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: 'invalid.user', password: 'bad' }),
      }),
      env
    );

    expect(burstRes.status).toBe(429);
    const burstData: any = await burstRes.json();
    expect(burstData.success).toBe(false);
    expect(burstData.error.code).toBe('RATE_LIMIT_EXCEEDED');
    expect(burstRes.headers.get('X-RateLimit-Remaining')).toBe('0');
  });
});
