// backend/tests/performance.test.ts
// Phase 8 Performance, Concurrency, and Throughput Measurements under Controlled Conditions

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { app } from '../src/app';
import { createTestEnv } from './helpers/test-d1';
import { handleQueueBatch } from '../src/queues/consumer';
import type { QueueMessage } from '../src/queues/types';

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

function cleanPerfRecords() {
  const { sqlite } = createTestEnv();
  sqlite.exec(`
    DELETE FROM published_result_history;
    DELETE FROM published_contests;
    DELETE FROM aggregated_results;
    DELETE FROM collation_anomalies;
    DELETE FROM collation_jobs;
    DELETE FROM submission_party_votes WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'perf-%';
    DELETE FROM result_corrections WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'perf-%';
    DELETE FROM evidence_files WHERE id LIKE 'perf-ev-%' OR submission_id LIKE 'sub-%' OR submission_id LIKE 'perf-%';
    DELETE FROM result_submissions WHERE id LIKE 'sub-%' OR id LIKE 'perf-%';
    DELETE FROM idempotency_keys WHERE operation = 'RESULT_SUBMIT';
    DELETE FROM user_assignments WHERE id LIKE 'test-asn-%';
  `);
}

describe('Phase 8 Controlled Performance & Concurrency Benchmarking', () => {
  beforeEach(() => {
    cleanPerfRecords();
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
    cleanPerfRecords();
  });

  // ── 1. Concurrent Authentication Performance ───────────────────────────────
  it('measures concurrent authentication throughput and latency across 20 simultaneous logins', async () => {
    const { env } = createTestEnv();
    const concurrency = 20;

    const start = performance.now();
    const loginPromises = Array.from({ length: concurrency }).map(() => {
      const t0 = performance.now();
      const req = new Request('http://localhost/api/v2/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: 'po.amac.pu001', password: 'ElectionOfficer001@2027!' }),
      });
      return app.fetch(req, env).then(async (res) => {
        const lat = performance.now() - t0;
        const data: any = await res.json();
        return { status: res.status, success: data.success, lat };
      });
    });

    const results = await Promise.all(loginPromises);
    const totalTimeMs = performance.now() - start;

    expect(results.every((r) => r.status === 200 && r.success)).toBe(true);
    const avgLatencyMs = results.reduce((acc, r) => acc + r.lat, 0) / results.length;
    const sortedLatencies = results.map((r) => r.lat).sort((a, b) => a - b);
    const p95LatencyMs = sortedLatencies[Math.floor(sortedLatencies.length * 0.95)];
    const throughputRps = Math.round((concurrency / (totalTimeMs / 1000)) * 100) / 100;

    console.log(`[PERF - Concurrent Auth] Batch: ${concurrency} logins | Total: ${totalTimeMs.toFixed(1)}ms | Mean: ${avgLatencyMs.toFixed(1)}ms | P95: ${p95LatencyMs.toFixed(1)}ms | Throughput: ${throughputRps} logins/sec`);
    expect(totalTimeMs).toBeLessThan(10000);
  });

  // ── 2. Concurrent Result Submissions ───────────────────────────────────────
  it('measures concurrent submission throughput across 5 distinct stations', async () => {
    const { env, sqlite } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Temporarily relax PU assignment restriction for concurrency test stations (001 - 005)
    sqlite.exec(`
      INSERT OR REPLACE INTO user_assignments (id, user_id, role, election_id, state_code, lga_code, ward_code, polling_unit_code, is_active)
      VALUES 
        ('test-asn-002', (SELECT id FROM users WHERE login_id = 'po.amac.pu001'), 'ELECTION_OFFICER', 'ELEC-GEN-2027', 'FC', '06', '01', '002', 1),
        ('test-asn-003', (SELECT id FROM users WHERE login_id = 'po.amac.pu001'), 'ELECTION_OFFICER', 'ELEC-GEN-2027', 'FC', '06', '01', '003', 1),
        ('test-asn-004', (SELECT id FROM users WHERE login_id = 'po.amac.pu001'), 'ELECTION_OFFICER', 'ELEC-GEN-2027', 'FC', '06', '01', '004', 1),
        ('test-asn-005', (SELECT id FROM users WHERE login_id = 'po.amac.pu001'), 'ELECTION_OFFICER', 'ELEC-GEN-2027', 'FC', '06', '01', '005', 1);
    `);

    const puCodes = ['001', '002', '003', '004', '005'];
    const start = performance.now();

    const submitPromises = puCodes.map((code) => {
      const t0 = performance.now();
      const req = new Request('http://localhost/api/v2/results', {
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
          pollingUnitCode: code,
          registeredVoters: 500,
          accreditedVoters: 300,
          rejectedBallots: 5,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 160 },
            { partyId: 'party-pdp', voteCount: 135 },
          ],
          idempotencyKey: crypto.randomUUID(),
        }),
      });
      return app.fetch(req, env).then(async (res) => {
        const lat = performance.now() - t0;
        const data: any = await res.json();
        return { status: res.status, success: data.success, lat };
      });
    });

    const results = await Promise.all(submitPromises);
    const totalTimeMs = performance.now() - start;

    expect(results.every((r) => r.status === 201 && r.success)).toBe(true);
    const avgLatencyMs = results.reduce((acc, r) => acc + r.lat, 0) / results.length;
    const throughputRps = Math.round((puCodes.length / (totalTimeMs / 1000)) * 100) / 100;

    console.log(`[PERF - Submissions] Batch: ${puCodes.length} PUs | Total: ${totalTimeMs.toFixed(1)}ms | Mean: ${avgLatencyMs.toFixed(1)}ms | Throughput: ${throughputRps} submissions/sec`);
    expect(totalTimeMs).toBeLessThan(10000);
  });

  // ── 3. Large Evidence Ingestion & SHA-256 Hashing ───────────────────────────
  it('measures large evidence upload processing and crypto SHA-256 digestion time', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Generate a simulated 150KB high-resolution EC8A photo payload
    const mockPhotoBytes = new Uint8Array(150 * 1024);
    for (let i = 0; i < mockPhotoBytes.length; i++) {
      mockPhotoBytes[i] = (i * 31) % 256;
    }
    const fileBase64 = Buffer.from(mockPhotoBytes).toString('base64');

    const start = performance.now();
    const req = new Request('http://localhost/api/v2/evidence/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
      },
      body: JSON.stringify({
        fileBase64,
        mimeType: 'image/jpeg',
        evidenceType: 'result_photo',
        contestId: 'CONT-PRES-2027',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '001',
      }),
    });

    const res = await app.fetch(req, env);
    const durationMs = performance.now() - start;

    expect(res.status).toBe(201);
    const data: any = await res.json();
    expect(data.data.fileSizeBytes).toBe(mockPhotoBytes.byteLength);
    expect(data.data.sha256).toBeDefined();

    console.log(`[PERF - Evidence Ingestion] Size: 150KB | Processing & Hash Time: ${durationMs.toFixed(1)}ms`);
    expect(durationMs).toBeLessThan(2000);
  });

  // ── 4. Synchronization Retries & Idempotency Cache Performance ─────────────
  it('measures idempotency replay response latency on synchronization retry', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const idempotencyKey = crypto.randomUUID();

    // Initial submission
    const initialReq = new Request('http://localhost/api/v2/results', {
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
        partyVotes: [
          { partyId: 'party-apc', voteCount: 150 },
          { partyId: 'party-pdp', voteCount: 95 },
        ],
        idempotencyKey,
      }),
    });
    const initialRes = await app.fetch(initialReq, env);
    expect(initialRes.status).toBe(201);

    // Measure 10 sequential idempotency replays
    const replayLatencies: number[] = [];
    for (let i = 0; i < 10; i++) {
      const t0 = performance.now();
      const replayReq = new Request('http://localhost/api/v2/results', {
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
          partyVotes: [
            { partyId: 'party-apc', voteCount: 150 },
            { partyId: 'party-pdp', voteCount: 95 },
          ],
          idempotencyKey,
        }),
      });
      const replayRes = await app.fetch(replayReq, env);
      replayLatencies.push(performance.now() - t0);
      expect(replayRes.status).toBe(201);
    }

    const avgReplayLatency = replayLatencies.reduce((a, b) => a + b, 0) / replayLatencies.length;
    console.log(`[PERF - Idempotent Replays] 10 cached replays | Mean Latency: ${avgReplayLatency.toFixed(2)}ms`);
    expect(avgReplayLatency).toBeLessThan(50);
  });

  // ── 5. Collation Recalculation Engine Performance ──────────────────────────
  it('measures deterministic collation rollup speed across Ward, LGA, State and National tiers', async () => {
    const { env } = createTestEnv();
    const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const start = performance.now();
    const recalcReq = new Request('http://localhost/api/v2/collation/recalculate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({ contestId: 'CONT-PRES-2027' }),
    });

    const recalcRes = await app.fetch(recalcReq, env);
    const durationMs = performance.now() - start;

    expect(recalcRes.status).toBe(200);
    const data: any = await recalcRes.json();
    expect(data.success).toBe(true);
    expect(data.data.contestId).toBe('CONT-PRES-2027');

    const { sqlite } = createTestEnv();
    const levels = sqlite
      .prepare(`SELECT DISTINCT level FROM aggregated_results WHERE contest_id = 'CONT-PRES-2027'`)
      .all();
    expect(levels.length).toBeGreaterThanOrEqual(1);

    console.log(`[PERF - Collation Rollup] Recalculated hierarchy tiers in ${durationMs.toFixed(1)}ms`);
    expect(durationMs).toBeLessThan(1000);
  });

  // ── 6. Public Results API Burst Traffic ────────────────────────────────────
  it('measures unauthenticated public results query latency under a 30-request concurrent burst', async () => {
    const { env } = createTestEnv();
    const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Submit and publish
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
          accreditedVoters: 250,
          rejectedBallots: 5,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 150 },
            { partyId: 'party-pdp', voteCount: 95 },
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

    const burstCount = 30;
    const start = performance.now();

    const burstPromises = Array.from({ length: burstCount }).map((_, idx) => {
      const endpoints = [
        'http://localhost/api/v2/public/results/summary',
        'http://localhost/api/v2/public/results/CONT-PRES-2027',
        'http://localhost/api/v2/public/results/CONT-PRES-2027/breakdown',
      ];
      const url = endpoints[idx % endpoints.length];
      const t0 = performance.now();
      return app.fetch(new Request(url), env).then((res) => ({
        status: res.status,
        lat: performance.now() - t0,
      }));
    });

    const results = await Promise.all(burstPromises);
    const totalTimeMs = performance.now() - start;

    expect(results.every((r) => r.status === 200)).toBe(true);
    const avgLatencyMs = results.reduce((acc, r) => acc + r.lat, 0) / results.length;
    const throughputRps = Math.round((burstCount / (totalTimeMs / 1000)) * 100) / 100;

    console.log(`[PERF - Public API Burst] Batch: ${burstCount} requests | Total: ${totalTimeMs.toFixed(1)}ms | Mean: ${avgLatencyMs.toFixed(2)}ms | Throughput: ${throughputRps} req/sec`);
    expect(totalTimeMs).toBeLessThan(5000);
  });

  // ── 7. Collation Alerts Queue Consumer Throughput ──────────────────────────
  it('measures queue batch consumer throughput with 10 collation recalculation messages', async () => {
    const { env } = createTestEnv();

    const messages: any[] = Array.from({ length: 10 }).map((_, idx) => ({
      id: `queue-perf-${idx}`,
      timestamp: new Date(),
      body: {
        type: 'TURNOUT_ANOMALY_ALERT',
        contestId: 'CONT-PRES-2027',
        pollingUnitId: `37-06-01-00${idx + 1}`,
        totalVotesCast: 600,
        accreditedVoters: 500,
        severity: 'CRITICAL',
        detectedAt: new Date().toISOString(),
      },
      ack: () => {},
      retry: () => {},
    }));

    const batch = {
      queue: 'electoral-collation-alerts-v2',
      messages,
      ackAll: () => {},
      retryAll: () => {},
    };

    const start = performance.now();
    await handleQueueBatch(batch, env);
    const durationMs = performance.now() - start;

    const msPerMessage = durationMs / messages.length;
    console.log(`[PERF - Queue Consumer] Processed 10 messages in ${durationMs.toFixed(1)}ms (${msPerMessage.toFixed(2)}ms/msg)`);
    expect(durationMs).toBeLessThan(3000);
  });
});
