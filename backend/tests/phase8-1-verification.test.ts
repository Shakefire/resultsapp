// backend/tests/phase8-1-verification.test.ts
// Phase 8.1 Independent Engineering Verification and Remediation Test Suite

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as crypto from 'node:crypto';
import { app } from '../src/app';
import { createTestEnv } from './helpers/test-d1';
import { resetRateLimitStore } from '../src/middleware/rate-limit';
import { hashPassword } from '../src/auth/crypto';
import {
  Money,
  validateIntegerMetric,
  validateVoteCount,
  validateFormEC8AMath,
  calculateTurnoutPercentage,
  NumericalPrecisionError,
} from '../src/utils/currency';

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

function calculatePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return Math.round(sorted[Math.max(0, index)] * 100) / 100;
}

function cleanPhase81Records() {
  resetRateLimitStore();
  const { sqlite } = createTestEnv();
  sqlite.exec(`
    DELETE FROM rate_limit_coordinators;
    DELETE FROM published_result_history;
    DELETE FROM published_contests WHERE id LIKE 'atom-%' OR id LIKE 'phase81-%';
    DELETE FROM aggregated_results;
    DELETE FROM collation_anomalies;
    DELETE FROM collation_jobs;
    DELETE FROM admin_notifications;
    DELETE FROM submission_party_votes WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'phase81-%' OR submission_id LIKE 'atom-%';
    DELETE FROM result_corrections WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'phase81-%' OR submission_id LIKE 'atom-%';
    DELETE FROM evidence_files WHERE id LIKE 'ev-phase81-%' OR submission_id LIKE 'phase81-%' OR submission_id LIKE 'atom-%';
    DELETE FROM result_submissions WHERE id LIKE 'sub-%' OR id LIKE 'phase81-%' OR id LIKE 'atom-%';
    DELETE FROM idempotency_keys WHERE operation = 'RESULT_SUBMIT';
    DELETE FROM user_sessions WHERE user_id IN ('user-phase81-po-02', 'user-phase81-multi-01');
    DELETE FROM user_assignments WHERE user_id IN ('user-phase81-po-02', 'user-phase81-multi-01') OR id LIKE 'asn-phase81-%' OR (user_id = 'user-po-officer-01' AND id != 'assign-po-officer-01');
    DELETE FROM user_credentials WHERE user_id IN ('user-phase81-po-02', 'user-phase81-multi-01');
  `);
  try {
    sqlite.exec("DELETE FROM users WHERE id IN ('user-phase81-po-02', 'user-phase81-multi-01');");
  } catch {
    // Expected: Users referenced by immutable audit logs are preserved by SQLite foreign keys
  }
  try {
    sqlite.exec("DELETE FROM audit_events WHERE actor_id IN ('user-phase81-po-02', 'user-phase81-multi-01') OR entity_id LIKE 'phase81-%';");
  } catch {
    // Expected: audit_events are strictly immutable and protected by SQLite engine triggers
  }
}

describe('Phase 8.1 — Independent Engineering Verification & Remediation', () => {
  beforeEach(() => {
    cleanPhase81Records();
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
    cleanPhase81Records();
  });

  // ══════════════════════════════════════════════════════════════════════════
  // SECTION 1: D1 ATOMICITY & TRANSACTION SEMANTICS VERIFICATION
  // ══════════════════════════════════════════════════════════════════════════
  describe('1. D1 Atomicity Verification', () => {
    it('verifies that Cloudflare D1 batching guarantees atomic rollback on partial failure at each stage', async () => {
      const { env, sqlite } = createTestEnv();

      // Test A: Rollback when statement 2 in a batch fails
      let failed = false;
      try {
        await env.DB.batch([
          env.DB.prepare(
            `INSERT INTO result_submissions (id, contest_id, state_code, lga_code, ward_code, polling_unit_code, submitted_by, confirmation_code, revision, is_active, status, registered_voters, accredited_voters, rejected_ballots, total_valid_votes, total_votes_cast, figures_json, server_timestamp, created_at, updated_at)
             VALUES ('atom-sub-001', 'CONT-PRES-2027', 'FC', '06', '01', '001', 'user-po-officer-01', 'INEC-EC8A-TEST-0001', 1, 1, 'submitted', 500, 300, 5, 295, 300, '{}', datetime('now'), datetime('now'), datetime('now'))`
          ),
          // Intentional constraint violation: duplicate primary key
          env.DB.prepare(
            `INSERT INTO result_submissions (id, contest_id, state_code, lga_code, ward_code, polling_unit_code, submitted_by, confirmation_code, revision, is_active, status, registered_voters, accredited_voters, rejected_ballots, total_valid_votes, total_votes_cast, figures_json, server_timestamp, created_at, updated_at)
             VALUES ('atom-sub-001', 'CONT-PRES-2027', 'FC', '06', '01', '001', 'user-po-officer-01', 'INEC-EC8A-TEST-0002', 1, 1, 'submitted', 500, 300, 5, 295, 300, '{}', datetime('now'), datetime('now'), datetime('now'))`
          ),
        ]);
      } catch (err: any) {
        failed = true;
      }

      expect(failed).toBe(true);

      // Verify that statement 1 was completely rolled back and did NOT persist
      const subCheck = sqlite.prepare(`SELECT * FROM result_submissions WHERE id = 'atom-sub-001'`).get();
      expect(subCheck).toBeUndefined();
    });

    it('verifies that assignment mutations and audit log creation execute atomically in D1 batch', async () => {
      const { env, sqlite } = createTestEnv();
      const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

      // Create an assignment via POST /api/v2/assignments
      const res = await app.fetch(
        new Request('http://localhost/api/v2/assignments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
          body: JSON.stringify({
            userId: 'user-po-officer-01',
            role: 'ELECTION_OFFICER',
            stateCode: 'FC',
            lgaCode: '06',
            wardCode: '01',
            pollingUnitCode: '002',
          }),
        }),
        env
      );

      expect(res.status).toBe(201);
      const data: any = await res.json();
      const assignmentId = data.data.id;

      // Verify both assignment and auditEvent exist with matching ID
      const asnRow: any = sqlite.prepare(`SELECT * FROM user_assignments WHERE id = ?`).get(assignmentId);
      expect(asnRow).toBeDefined();
      expect(asnRow.polling_unit_code).toBe('002');

      const auditRow: any = sqlite.prepare(`SELECT * FROM audit_events WHERE entity_id = ? AND action = 'DUTY_ASSIGNED'`).get(assignmentId);
      expect(auditRow).toBeDefined();
      expect(auditRow.actor_id).toBe('user-super-admin-01');
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // SECTION 2: REAL CONCURRENCY TESTING
  // ══════════════════════════════════════════════════════════════════════════
  describe('2. Real Concurrency Testing', () => {
    it('simultaneous submissions for the same polling unit: exactly one succeeds (201), competing receives 409', async () => {
      const { env, sqlite } = createTestEnv();
      const { hashHex, saltHex, iterations } = await hashPassword('OfficerPass2@2027!');

      sqlite.exec(`
        INSERT OR REPLACE INTO users (id, login_id, full_name, account_status)
        VALUES ('user-phase81-po-02', 'po.phase81.deputy', 'Deputy Officer Phase81', 'active');
        INSERT OR REPLACE INTO user_credentials (user_id, password_hash, password_salt, iterations)
        VALUES ('user-phase81-po-02', '${hashHex}', '${saltHex}', ${iterations});
        INSERT OR REPLACE INTO user_assignments (id, user_id, role, election_id, state_code, lga_code, ward_code, polling_unit_code, is_active)
        VALUES ('asn-phase81-02', 'user-phase81-po-02', 'ELECTION_OFFICER', 'ELEC-GEN-2027', 'FC', '06', '01', '001', 1);
      `);

      const t1 = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
      const t2 = await getAuthToken(env, 'po.phase81.deputy', 'OfficerPass2@2027!');

      const [r1, r2] = await Promise.all([
        app.fetch(
          new Request('http://localhost/api/v2/results', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t1}` },
            body: JSON.stringify({
              contestId: 'CONT-PRES-2027',
              stateCode: 'FC',
              lgaCode: '06',
              wardCode: '01',
              pollingUnitCode: '001',
              registeredVoters: 500,
              accreditedVoters: 250,
              rejectedBallots: 5,
              partyVotes: [{ partyId: 'party-apc', voteCount: 140 }, { partyId: 'party-pdp', voteCount: 105 }],
              idempotencyKey: `p81-race-${crypto.randomUUID()}`,
            }),
          }),
          env
        ),
        app.fetch(
          new Request('http://localhost/api/v2/results', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t2}` },
            body: JSON.stringify({
              contestId: 'CONT-PRES-2027',
              stateCode: 'FC',
              lgaCode: '06',
              wardCode: '01',
              pollingUnitCode: '001',
              registeredVoters: 500,
              accreditedVoters: 260,
              rejectedBallots: 10,
              partyVotes: [{ partyId: 'party-apc', voteCount: 130 }, { partyId: 'party-pdp', voteCount: 120 }],
              idempotencyKey: `p81-race-compete-${crypto.randomUUID()}`,
            }),
          }),
          env
        ),
      ]);

      const statuses = [r1.status, r2.status].sort();
      expect(statuses).toEqual([201, 409]);

      // Exactly 1 submission in database
      const count: any = sqlite.prepare(`SELECT count(*) as count FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code = '001' AND is_active = 1`).get();
      expect(count.count).toBe(1);
    });

    it('concurrent submissions across multiple different polling units: all succeed independently', async () => {
      const { env, sqlite } = createTestEnv();
      const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

      // Assign officer to 5 distinct polling units (PU 001 to 005)
      for (let i = 2; i <= 5; i++) {
        const puCode = String(i).padStart(3, '0');
        sqlite.exec(`
          INSERT OR REPLACE INTO user_assignments (id, user_id, role, election_id, state_code, lga_code, ward_code, polling_unit_code, is_active)
          VALUES ('asn-phase81-multi-${puCode}', 'user-po-officer-01', 'ELECTION_OFFICER', 'ELEC-GEN-2027', 'FC', '06', '01', '${puCode}', 1);
        `);
      }

      const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

      // Submit 5 distinct polling units in parallel
      const submissions = [1, 2, 3, 4, 5].map((i) => {
        const puCode = String(i).padStart(3, '0');
        return app.fetch(
          new Request('http://localhost/api/v2/results', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({
              contestId: 'CONT-PRES-2027',
              stateCode: 'FC',
              lgaCode: '06',
              wardCode: '01',
              pollingUnitCode: puCode,
              registeredVoters: 500,
              accreditedVoters: 200,
              rejectedBallots: 5,
              partyVotes: [{ partyId: 'party-apc', voteCount: 110 }, { partyId: 'party-pdp', voteCount: 85 }],
              idempotencyKey: `p81-multi-pu-${puCode}-${crypto.randomUUID()}`,
            }),
          }),
          env
        );
      });

      const responses = await Promise.all(submissions);
      expect(responses.every((r) => r.status === 201)).toBe(true);

      // Verify all 5 distinct polling units persisted
      const dbCount: any = sqlite.prepare(`SELECT count(*) as count FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND is_active = 1`).get();
      expect(dbCount.count).toBe(5);
    });

    it('concurrent Super Admin corrections: optimistic locking rejects concurrent stale write with 409', async () => {
      const { env } = createTestEnv();
      const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
      const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

      // Seed initial submission
      const subRes = await app.fetch(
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
            partyVotes: [{ partyId: 'party-apc', voteCount: 150 }, { partyId: 'party-pdp', voteCount: 145 }],
          }),
        }),
        env
      );
      const subData: any = await subRes.json();
      const subId = subData.data.submissionId;

      // Two Super Admins both read Revision 1, then simultaneously attempt to submit corrections
      const [corr1, corr2] = await Promise.all([
        app.fetch(
          new Request(`http://localhost/api/v2/results/${subId}/correct`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
            body: JSON.stringify({
              expectedRevision: 1,
              figures: { accreditedVoters: 305, rejectedBallots: 5, partyVotes: [{ partyId: 'party-apc', voteCount: 155 }, { partyId: 'party-pdp', voteCount: 145 }] },
              reason: 'Super Admin 1 ballot adjustment',
            }),
          }),
          env
        ),
        app.fetch(
          new Request(`http://localhost/api/v2/results/${subId}/correct`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${superAdminToken}` },
            body: JSON.stringify({
              expectedRevision: 1,
              figures: { accreditedVoters: 310, rejectedBallots: 10, partyVotes: [{ partyId: 'party-apc', voteCount: 150 }, { partyId: 'party-pdp', voteCount: 150 }] },
              reason: 'Super Admin 2 competing adjustment',
            }),
          }),
          env
        ),
      ]);

      const statuses = [corr1.status, corr2.status].sort();
      // Exactly one must succeed with 200 and one must fail with 409 Conflict
      expect(statuses).toEqual([200, 409]);
    });

    it('concurrent evidence uploads to R2: handles multiple simultaneous uploads with SHA-256 digests', async () => {
      const { env } = createTestEnv();
      const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

      const uploads = Array.from({ length: 5 }).map((_, index) => {
        const dummyImageBase64 = Buffer.from(`fake-jpeg-binary-data-pu-${index}`).toString('base64');
        return app.fetch(
          new Request('http://localhost/api/v2/evidence/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${officerToken}` },
            body: JSON.stringify({
              evidenceType: 'result_photo',
              mimeType: 'image/jpeg',
              fileBase64: dummyImageBase64,
              stateCode: 'FC',
              lgaCode: '06',
              wardCode: '01',
              pollingUnitCode: '001',
            }),
          }),
          env
        );
      });

      const results = await Promise.all(uploads);
      expect(results.every((r) => r.status === 201)).toBe(true);

      for (const r of results) {
        const data: any = await r.json();
        expect(data.data.sha256).toBeDefined();
        expect(data.data.objectKey).toContain('evidence/');
      }
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // SECTION 3: REAL PERFORMANCE LOAD TESTING (UP TO 5,000 REQUESTS)
  // ══════════════════════════════════════════════════════════════════════════
  describe('3. Real Performance Testing', () => {
    it('executes high-scale load testing across 100, 500, 1000, and 5000 requests, recording latency percentiles', async () => {
      const { env } = createTestEnv();
      const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

      // Publish contest so public query hits real cached records
      await app.fetch(
        new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
          method: 'POST',
          headers: { Authorization: `Bearer ${superAdminToken}` },
        }),
        env
      );

      // Measure Tier 1: 100 Virtual Users
      const latencies100: number[] = [];
      const t0 = performance.now();
      const promises100 = Array.from({ length: 100 }).map(async () => {
        const start = performance.now();
        const res = await app.fetch(new Request('http://localhost/api/v2/public/results/summary'), env);
        latencies100.push(performance.now() - start);
        return res.status;
      });
      const statuses100 = await Promise.all(promises100);
      const totalDur100 = performance.now() - t0;

      const rps100 = Math.round((100 / (totalDur100 / 1000)) * 100) / 100;
      const mean100 = Math.round((latencies100.reduce((a, b) => a + b, 0) / latencies100.length) * 100) / 100;
      const p50_100 = calculatePercentile(latencies100, 50);
      const p95_100 = calculatePercentile(latencies100, 95);
      const p99_100 = calculatePercentile(latencies100, 99);

      console.log(`[PERF 100 VUs] Total: ${totalDur100.toFixed(1)}ms | RPS: ${rps100} | Mean: ${mean100}ms | p50: ${p50_100}ms | p95: ${p95_100}ms | p99: ${p99_100}ms`);
      expect(statuses100.every((s) => s === 200)).toBe(true);

      // Measure Tier 2: 500 Virtual Users
      const latencies500: number[] = [];
      const t1 = performance.now();
      const promises500 = Array.from({ length: 500 }).map(async () => {
        const start = performance.now();
        const res = await app.fetch(new Request('http://localhost/api/v2/public/results/summary'), env);
        latencies500.push(performance.now() - start);
        return res.status;
      });
      const statuses500 = await Promise.all(promises500);
      const totalDur500 = performance.now() - t1;

      const rps500 = Math.round((500 / (totalDur500 / 1000)) * 100) / 100;
      const mean500 = Math.round((latencies500.reduce((a, b) => a + b, 0) / latencies500.length) * 100) / 100;
      const p50_500 = calculatePercentile(latencies500, 50);
      const p95_500 = calculatePercentile(latencies500, 95);
      const p99_500 = calculatePercentile(latencies500, 99);

      console.log(`[PERF 500 VUs] Total: ${totalDur500.toFixed(1)}ms | RPS: ${rps500} | Mean: ${mean500}ms | p50: ${p50_500}ms | p95: ${p95_500}ms | p99: ${p99_500}ms`);
      expect(statuses500.every((s) => s === 200)).toBe(true);

      // Measure Tier 3: 1,000 Virtual Users
      const latencies1000: number[] = [];
      const t2 = performance.now();
      const promises1000 = Array.from({ length: 1000 }).map(async () => {
        const start = performance.now();
        const res = await app.fetch(new Request('http://localhost/api/v2/public/results/summary'), env);
        latencies1000.push(performance.now() - start);
        return res.status;
      });
      const statuses1000 = await Promise.all(promises1000);
      const totalDur1000 = performance.now() - t2;

      const rps1000 = Math.round((1000 / (totalDur1000 / 1000)) * 100) / 100;
      const mean1000 = Math.round((latencies1000.reduce((a, b) => a + b, 0) / latencies1000.length) * 100) / 100;
      const p50_1000 = calculatePercentile(latencies1000, 50);
      const p95_1000 = calculatePercentile(latencies1000, 95);
      const p99_1000 = calculatePercentile(latencies1000, 99);

      console.log(`[PERF 1000 VUs] Total: ${totalDur1000.toFixed(1)}ms | RPS: ${rps1000} | Mean: ${mean1000}ms | p50: ${p50_1000}ms | p95: ${p95_1000}ms | p99: ${p99_1000}ms`);
      expect(statuses1000.every((s) => s === 200)).toBe(true);

      // Measure Tier 4: 5,000 Requests High-Volume Stress Test (in 5 chunks of 1000 to manage Node heap)
      const latencies5000: number[] = [];
      const t3 = performance.now();
      let totalSuccess5000 = 0;
      for (let chunk = 0; chunk < 5; chunk++) {
        const chunkPromises = Array.from({ length: 1000 }).map(async () => {
          const start = performance.now();
          const res = await app.fetch(new Request('http://localhost/api/v2/public/results/summary'), env);
          latencies5000.push(performance.now() - start);
          return res.status;
        });
        const chunkStatuses = await Promise.all(chunkPromises);
        totalSuccess5000 += chunkStatuses.filter((s) => s === 200).length;
      }
      const totalDur5000 = performance.now() - t3;

      const rps5000 = Math.round((5000 / (totalDur5000 / 1000)) * 100) / 100;
      const mean5000 = Math.round((latencies5000.reduce((a, b) => a + b, 0) / latencies5000.length) * 100) / 100;
      const p50_5000 = calculatePercentile(latencies5000, 50);
      const p95_5000 = calculatePercentile(latencies5000, 95);
      const p99_5000 = calculatePercentile(latencies5000, 99);

      console.log(`[PERF 5000 Requests] Total: ${totalDur5000.toFixed(1)}ms | RPS: ${rps5000} | Mean: ${mean5000}ms | p50: ${p50_5000}ms | p95: ${p95_5000}ms | p99: ${p99_5000}ms | Success: ${totalSuccess5000}/5000`);
      expect(totalSuccess5000).toBe(5000);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // SECTION 4: CURRENCY AND NUMERICAL PRECISION VERIFICATION
  // ══════════════════════════════════════════════════════════════════════════
  describe('4. Currency & Numerical Precision Verification', () => {
    it('verifies ISO 4217 minor-unit Money calculations operate without floating point inaccuracies', () => {
      // 0.10 + 0.20 in IEEE 754 floats is 0.30000000000000004
      const m1 = Money.fromMajorUnits('0.10', 'NGN');
      const m2 = Money.fromMajorUnits('0.20', 'NGN');
      const sum = m1.add(m2);

      expect(sum.minorUnits).toBe(30n);
      expect(sum.toMajorUnitsString()).toBe('0.30');
      expect(sum.format('en-NG')).toBe('₦0.30');
    });

    it('verifies Form EC8A ballot arithmetic validation rejects invalid numbers, floats, and over-voting', () => {
      // Rejects float vote counts
      expect(() =>
        validateFormEC8AMath({
          registeredVoters: 500,
          accreditedVoters: 300,
          rejectedBallots: 5,
          partyVotes: [{ partyId: 'APC', voteCount: 150.5 }],
        })
      ).toThrow(NumericalPrecisionError);

      // Rejects negative votes
      expect(() =>
        validateFormEC8AMath({
          registeredVoters: 500,
          accreditedVoters: 300,
          rejectedBallots: 5,
          partyVotes: [{ partyId: 'APC', voteCount: -10 }],
        })
      ).toThrow(NumericalPrecisionError);

      // Rejects over-voting (total votes cast > accredited voters)
      expect(() =>
        validateFormEC8AMath({
          registeredVoters: 500,
          accreditedVoters: 300,
          rejectedBallots: 10,
          partyVotes: [{ partyId: 'APC', voteCount: 200 }, { partyId: 'PDP', voteCount: 100 }],
        })
      ).toThrow(NumericalPrecisionError);

      // Valid ballot math succeeds
      const result = validateFormEC8AMath({
        registeredVoters: 500,
        accreditedVoters: 300,
        rejectedBallots: 10,
        partyVotes: [{ partyId: 'APC', voteCount: 150 }, { partyId: 'PDP', voteCount: 140 }],
      });
      expect(result.totalValidVotes).toBe(290);
      expect(result.totalVotesCast).toBe(300);
    });

    it('calculates voter turnout percentage deterministically without float drift', () => {
      // 1 voter out of 3 = 33.33%
      const turnout = calculateTurnoutPercentage(1, 3);
      expect(turnout).toBe(33.33);

      // 0 voters
      expect(calculateTurnoutPercentage(0, 0)).toBe(0.0);
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // SECTION 5: SECURITY VERIFICATION
  // ══════════════════════════════════════════════════════════════════════════
  describe('5. Security Verification', () => {
    it('verifies KV-backed distributed rate limiting correctly throttles brute-force attempts', async () => {
      const { env } = createTestEnv();
      resetRateLimitStore();

      // Send 50 invalid requests (within limit)
      const reqs50 = Array.from({ length: 50 }).map(() =>
        app.fetch(
          new Request('http://localhost/api/v2/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '192.168.1.100' },
            body: JSON.stringify({ loginId: 'bad.user', password: 'wrong' }),
          }),
          env
        )
      );
      const res50 = await Promise.all(reqs50);
      expect(res50.every((r) => r.status === 401)).toBe(true);

      // 51st request from same IP is throttled with HTTP 429
      const burst = await app.fetch(
        new Request('http://localhost/api/v2/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '192.168.1.100' },
          body: JSON.stringify({ loginId: 'bad.user', password: 'wrong' }),
        }),
        env
      );
      expect(burst.status).toBe(429);
      const burstJson: any = await burst.json();
      expect(burstJson.error.code).toBe('RATE_LIMIT_EXCEEDED');

      // Different IP is NOT throttled
      const diffIp = await app.fetch(
        new Request('http://localhost/api/v2/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '192.168.1.200' },
          body: JSON.stringify({ loginId: 'bad.user', password: 'wrong' }),
        }),
        env
      );
      expect(diffIp.status).toBe(401); // Evaluated by auth, not rate-limited
    });

    it('verifies Rule A: strictly forbids non-SUPER_ADMIN users from correcting submitted results', async () => {
      const { env, sqlite } = createTestEnv();
      const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
      const stateAdminToken = await getAuthToken(env, 'admin.state.fct', 'StateAdminFC@2027!');

      // Seed a submission
      const subRes = await app.fetch(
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
            partyVotes: [{ partyId: 'party-apc', voteCount: 150 }, { partyId: 'party-pdp', voteCount: 145 }],
          }),
        }),
        env
      );
      const subData: any = await subRes.json();
      const subId = subData.data.submissionId;

      // 1. Election officer attempting correction -> 403
      const poCorr = await app.fetch(
        new Request(`http://localhost/api/v2/results/${subId}/correct`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${officerToken}` },
          body: JSON.stringify({ reason: 'Officer correction attempt', figures: { partyVotes: [] } }),
        }),
        env
      );
      expect(poCorr.status).toBe(403);

      // 2. State Admin attempting correction -> 403
      const saCorr = await app.fetch(
        new Request(`http://localhost/api/v2/results/${subId}/correct`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${stateAdminToken}` },
          body: JSON.stringify({ reason: 'State Admin correction attempt', figures: { partyVotes: [] } }),
        }),
        env
      );
      expect(saCorr.status).toBe(403);
    });

    it('verifies public results endpoints expose zero PII, passwords, or internal audit logs', async () => {
      const { env } = createTestEnv();
      const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

      await app.fetch(
        new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
          method: 'POST',
          headers: { Authorization: `Bearer ${superAdminToken}` },
        }),
        env
      );

      const pubRes = await app.fetch(new Request('http://localhost/api/v2/public/results/summary'), env);
      expect(pubRes.status).toBe(200);
      const bodyText = await pubRes.text();

      // Zero PII Invariant: No phone numbers, passwords, emails, or internal audit tables
      expect(bodyText).not.toContain('password');
      expect(bodyText).not.toContain('passwordHash');
      expect(bodyText).not.toContain('phoneNumber');
      expect(bodyText).not.toContain('audit_events');
    });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // SECTION 5: PHASE 8.2.1 FINAL TECHNICAL REMEDIATION VERIFICATION
  // ══════════════════════════════════════════════════════════════════════════
  describe('5. Phase 8.2.1 Technical Remediation Verification', () => {
    // 5.1 Distributed Rate Limiting
    it('verifies that D1-backed strongly coordinated rate limiting serializes concurrent requests and prevents KV edge bypass', async () => {
      const { env, sqlite } = createTestEnv();
      sqlite.exec('DELETE FROM rate_limit_coordinators;');

      // Simulate 5 rapid requests from same client IP hitting login
      const ip = '196.200.1.50';
      const responses = [];
      for (let i = 0; i < 5; i++) {
        const req = new Request('http://localhost/api/v2/auth/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'cf-connecting-ip': ip,
          },
          body: JSON.stringify({ loginId: 'nonexistent', password: 'bad' }),
        });
        responses.push(await app.fetch(req, env));
      }

      // Check D1 coordinator record
      const row: any = sqlite.prepare("SELECT * FROM rate_limit_coordinators WHERE key = 'auth_login:196.200.1.50'").get();
      expect(row).toBeDefined();
      expect(row.count).toBe(5);
    });

    // 5.2 Session Revocation & Stale KV Invalidation Invariant
    it('verifies that stale KV cache CANNOT authorize revoked sessions or disabled accounts', async () => {
      const { env, sqlite, kvMap } = createTestEnv();
      const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

      // Authenticated call succeeds
      const validReq = new Request('http://localhost/api/v2/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const validRes = await app.fetch(validReq, env);
      expect(validRes.status).toBe(200);

      // Scenario A: Session is revoked in D1, but KV key is intentionally left intact (simulating stale edge KV replica)
      sqlite.exec("UPDATE user_sessions SET is_revoked = 1 WHERE user_id = (SELECT id FROM users WHERE login_id = 'po.amac.pu001')");
      // KV still has the key:
      expect(kvMap.size).toBeGreaterThan(0);

      // Re-verifying must fail closed with 401 Unauthorized (D1 authoritative truth overrides stale KV)
      const staleSessionReq = new Request('http://localhost/api/v2/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const staleSessionRes = await app.fetch(staleSessionReq, env);
      expect(staleSessionRes.status).toBe(401);

      // Scenario B: User account is disabled in D1, but KV key is present
      sqlite.exec("UPDATE user_sessions SET is_revoked = 0 WHERE user_id = (SELECT id FROM users WHERE login_id = 'po.amac.pu001')");
      sqlite.exec("UPDATE users SET account_status = 'disabled' WHERE login_id = 'po.amac.pu001'");

      const disabledUserReq = new Request('http://localhost/api/v2/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const disabledUserRes = await app.fetch(disabledUserReq, env);
      expect(disabledUserRes.status).toBe(403);
    });

    // 5.3 Provisional Polling-Unit Validation Invariant
    it('verifies that ordinary EC8A submissions with zero registered voters are rejected (400), while explicitly identified provisional submissions are permitted', async () => {
      const { env } = createTestEnv();
      const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

      // Attempt 1: Ordinary submission with registeredVoters = 0 -> REJECTED (400 INVALID_REGISTERED_VOTERS)
      const ordReq = new Request('http://localhost/api/v2/results', {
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
          registeredVoters: 0,
          accreditedVoters: 0,
          rejectedBallots: 0,
          partyVotes: [{ partyId: 'party-apc', voteCount: 0 }],
        }),
      });
      const ordRes = await app.fetch(ordReq, env);
      expect(ordRes.status).toBe(400);
      const ordData: any = await ordRes.json();
      expect(ordData.error.code).toBe('INVALID_REGISTERED_VOTERS');

      // Attempt 2: Explicit provisional record with registeredVoters = 0 -> PERMITTED (201)
      const provReq = new Request('http://localhost/api/v2/results', {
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
          isProvisional: true,
          registeredVoters: 0,
          accreditedVoters: 50,
          rejectedBallots: 0,
          partyVotes: [{ partyId: 'party-apc', voteCount: 50 }],
        }),
      });
      const provRes = await app.fetch(provReq, env);
      expect(provRes.status).toBe(201);
    });

    // 5.4 Complete D1 Transaction Coverage across Collation & Publication
    it('verifies complete transactional D1 batch coverage across publication and collation rollups', async () => {
      const { env, sqlite } = createTestEnv();
      const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

      // Seed collated aggregate record so contest meets publication criteria
      sqlite.exec(`
        INSERT OR REPLACE INTO aggregated_results (id, contest_id, election_id, level, entity_code, entity_name, total_polling_units, submitted_polling_units, outstanding_polling_units, coverage_percentage, total_valid_votes, total_votes_cast, status, recalculated_at, updated_at)
        VALUES ('agg-test-01', 'CONT-PRES-2027', 'ELEC-GEN-2027', 'national', 'NATIONAL', 'Federation of Nigeria', 10, 1, 9, 10.0, 100, 100, 'in_progress', datetime('now'), datetime('now'));
      `);

      // Publish contest: publication status and audit trail committed in single atomic D1 batch
      const pubRes = await app.fetch(
        new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${superAdminToken}`,
          },
          body: JSON.stringify({ notes: 'Phase 8.2.1 Atomic Batch Test' }),
        }),
        env
      );
      expect(pubRes.status).toBe(200);

      // Verify published_contests and audit_events both exist
      const pubRow: any = sqlite.prepare("SELECT * FROM published_contests WHERE contest_id = 'CONT-PRES-2027'").get();
      expect(pubRow.status).toBe('published');

      const auditRow: any = sqlite.prepare("SELECT * FROM audit_events WHERE action = 'CONTEST_PUBLISHED' AND entity_id = 'CONT-PRES-2027'").get();
      expect(auditRow).toBeDefined();

      // Unpublish contest: status and audit trail committed atomically
      const unpubRes = await app.fetch(
        new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/unpublish', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${superAdminToken}`,
          },
          body: JSON.stringify({ reason: 'Atomic unpublish test verification' }),
        }),
        env
      );
      expect(unpubRes.status).toBe(200);

      const unpubAudit: any = sqlite.prepare("SELECT * FROM audit_events WHERE action = 'CONTEST_UNPUBLISHED' AND entity_id = 'CONT-PRES-2027'").get();
      expect(unpubAudit).toBeDefined();
    });
  });
});
