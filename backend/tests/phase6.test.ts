// backend/tests/phase6.test.ts
// Phase 6 Result Aggregation, Collation Engine, Anomaly Detection & Scoped Collation APIs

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

function cleanCollationRecords() {
  const { sqlite } = createTestEnv();
  sqlite.exec(`
    DELETE FROM aggregated_results;
    DELETE FROM collation_anomalies;
    DELETE FROM collation_jobs;
    DELETE FROM submission_party_votes WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'test-p6-%';
    DELETE FROM result_corrections WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'test-p6-%';
    DELETE FROM evidence_files WHERE id LIKE 'test-p6-ev-%' OR submission_id LIKE 'sub-%' OR submission_id LIKE 'test-p6-%';
    DELETE FROM result_submissions WHERE id LIKE 'sub-%' OR id LIKE 'test-p6-%';
    DELETE FROM idempotency_keys WHERE operation = 'RESULT_SUBMIT';
  `);
}

describe('Phase 6 Result Aggregation & Collation Engine', () => {
  beforeEach(() => {
    cleanCollationRecords();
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
    cleanCollationRecords();
  });

  it('determines hierarchical rollups (Ward -> LGA -> State -> National) accurately on result submission', async () => {
    const { env, sqlite } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Submit a result for AMAC PU 001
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
        ballotsIssued: 350,
        ballotsUnused: 50,
        spoiledBallots: 5,
        rejectedBallots: 10,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 150 },
          { partyId: 'party-lp', voteCount: 90 },
          { partyId: 'party-pdp', voteCount: 50 },
        ],
      }),
    });

    const submitRes = await app.fetch(submitReq, env);
    expect(submitRes.status).toBe(201);

    // 2. Query National Collation as SUPER_ADMIN
    const superToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');
    const natReq = new Request('http://localhost/api/v2/collation/contests/CONT-PRES-2027', {
      method: 'GET',
      headers: { Authorization: `Bearer ${superToken}` },
    });
    const natRes = await app.fetch(natReq, env);
    expect(natRes.status).toBe(200);

    const natBody: any = await natRes.json();
    expect(natBody.success).toBe(true);
    expect(natBody.data.level).toBe('national');
    expect(natBody.data.entityCode).toBe('NATIONAL');
    expect(natBody.data.registeredVoters).toBe(500);
    expect(natBody.data.accreditedVoters).toBe(300);
    expect(natBody.data.rejectedBallots).toBe(10);
    expect(natBody.data.totalValidVotes).toBe(290);
    expect(natBody.data.totalVotesCast).toBe(300);
    expect(natBody.data.submittedPollingUnits).toBe(1);

    // Verify Party Breakdown
    const parties = natBody.data.partyVotes;
    expect(parties).toHaveLength(3);
    expect(parties[0].partyCode).toBe('APC');
    expect(parties[0].voteCount).toBe(150);
    expect(parties[0].percentage).toBe(51.72); // 150 / 290 * 100

    expect(parties[1].partyCode).toBe('LP');
    expect(parties[1].voteCount).toBe(90);
    expect(parties[1].percentage).toBe(31.03); // 90 / 290 * 100

    expect(parties[2].partyCode).toBe('PDP');
    expect(parties[2].voteCount).toBe(50);
    expect(parties[2].percentage).toBe(17.24); // 50 / 290 * 100

    // 3. Verify State-level rollup (FC)
    const stateRow = sqlite.prepare(`
      SELECT * FROM aggregated_results 
      WHERE contest_id = 'CONT-PRES-2027' AND level = 'state' AND entity_code = 'FC'
    `).get() as any;

    expect(stateRow).toBeDefined();
    expect(stateRow.registered_voters).toBe(500);
    expect(stateRow.accredited_voters).toBe(300);
    expect(stateRow.total_valid_votes).toBe(290);
    expect(stateRow.total_votes_cast).toBe(300);
    expect(stateRow.submitted_polling_units).toBe(1);

    // 4. Verify LGA-level rollup (FC-06)
    const lgaRow = sqlite.prepare(`
      SELECT * FROM aggregated_results 
      WHERE contest_id = 'CONT-PRES-2027' AND level = 'lga' AND entity_code = 'FC-06'
    `).get() as any;

    expect(lgaRow).toBeDefined();
    expect(lgaRow.total_votes_cast).toBe(300);
    expect(lgaRow.submitted_polling_units).toBe(1);

    // 5. Verify Ward-level rollup (FC-06-01)
    const wardRow = sqlite.prepare(`
      SELECT * FROM aggregated_results 
      WHERE contest_id = 'CONT-PRES-2027' AND level = 'ward' AND entity_code = 'FC-06-01'
    `).get() as any;

    expect(wardRow).toBeDefined();
    expect(wardRow.total_valid_votes).toBe(290);
    expect(wardRow.submitted_polling_units).toBe(1);
  });

  it('automatically recalculates parent aggregates upon Super Admin result correction', async () => {
    const { env, sqlite } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
    const superToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // 1. Submit initial result
    const subRes = await app.fetch(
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
          registeredVoters: 600,
          accreditedVoters: 400,
          ballotsIssued: 450,
          ballotsUnused: 50,
          spoiledBallots: 5,
          rejectedBallots: 10,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 200 },
            { partyId: 'party-lp', voteCount: 190 },
          ],
        }),
      }),
      env
    );
    const subData: any = await subRes.json();
    const submissionId = subData.data.submissionId;

    // Verify initial national tally: APC 200, LP 190
    let natRow = sqlite.prepare(`
      SELECT total_valid_votes, party_votes_json FROM aggregated_results 
      WHERE contest_id = 'CONT-PRES-2027' AND level = 'national'
    `).get() as any;
    expect(natRow.total_valid_votes).toBe(390);

    // 2. Super Admin performs an official correction
    const correctRes = await app.fetch(
      new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superToken}`,
        },
        body: JSON.stringify({
          reason: 'Correcting transposed digit for LP on Form EC8A audit',
          incidentReference: 'INC-AUDIT-2027-009',
          figures: {
            registeredVoters: 600,
            accreditedVoters: 450,
            rejectedBallots: 10,
            partyVotes: [
              { partyId: 'party-apc', voteCount: 200 },
              { partyId: 'party-lp', voteCount: 240 }, // Revised +50 votes
            ],
          },
        }),
      }),
      env
    );
    expect(correctRes.status).toBe(200);

    // 3. Verify national aggregate was automatically updated with revised totals
    natRow = sqlite.prepare(`
      SELECT total_valid_votes, party_votes_json FROM aggregated_results 
      WHERE contest_id = 'CONT-PRES-2027' AND level = 'national'
    `).get() as any;

    expect(natRow.total_valid_votes).toBe(440); // 200 + 240
    const partyTallies = JSON.parse(natRow.party_votes_json);
    expect(partyTallies[0].partyCode).toBe('LP'); // LP now leads with 240 votes!
    expect(partyTallies[0].voteCount).toBe(240);
    expect(partyTallies[1].partyCode).toBe('APC');
    expect(partyTallies[1].voteCount).toBe(200);
  });

  it('enforces geographic access control: STATE_ADMIN is denied access to other states (403)', async () => {
    const { env } = createTestEnv();
    const stateAdminToken = await getAuthToken(env, 'admin.state.fct', 'StateAdminFC@2027!');

    // 1. STATE_ADMIN can view their assigned state (FC)
    const allowedReq = new Request(
      'http://localhost/api/v2/collation/contests/CONT-PRES-2027/breakdown?stateCode=FC',
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${stateAdminToken}` },
      }
    );
    const allowedRes = await app.fetch(allowedReq, env);
    expect(allowedRes.status).toBe(200);

    // 2. STATE_ADMIN attempts to access another state (e.g. LA for Lagos) -> must be 403 Forbidden
    const forbiddenReq = new Request(
      'http://localhost/api/v2/collation/contests/CONT-PRES-2027/breakdown?stateCode=LA',
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${stateAdminToken}` },
      }
    );
    const forbiddenRes = await app.fetch(forbiddenReq, env);
    expect(forbiddenRes.status).toBe(403);
    const forbiddenBody: any = await forbiddenRes.json();
    expect(forbiddenBody.success).toBe(false);
    expect(forbiddenBody.error.code).toBe('FORBIDDEN_GEOGRAPHIC_SCOPE');
  });

  it('detects and flags anomalies (over-voting, math discrepancies, missing evidence) without corrupting results', async () => {
    const { env, sqlite } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Submit a valid result with no evidence uploaded -> triggers MISSING_EVIDENCE anomaly
    const subRes = await app.fetch(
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
          ballotsIssued: 350,
          ballotsUnused: 50,
          spoiledBallots: 0,
          rejectedBallots: 10,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 150 },
            { partyId: 'party-lp', voteCount: 140 },
          ],
        }),
      }),
      env
    );
    expect(subRes.status).toBe(201);

    // 2. Insert a simulated legacy/out-of-sync submission with arithmetic and over-voting discrepancies
    const badSubId = 'sub-legacy-bad-001';
    sqlite.exec(`
      INSERT INTO result_submissions (
        id, contest_id, state_code, lga_code, ward_code, polling_unit_code,
        submitted_by, confirmation_code, revision, is_active, status,
        registered_voters, accredited_voters, rejected_ballots, total_valid_votes, total_votes_cast,
        figures_json, server_timestamp
      ) VALUES (
        '${badSubId}', 'CONT-PRES-2027', 'FC', '06', '01', '002',
        (SELECT id FROM users WHERE login_id = 'po.amac.pu001'), 'INEC-EC8A-LEGACY-001', 1, 1, 'submitted',
        500, 300, 10, 350, 400,
        '{}', datetime('now')
      );

      INSERT INTO submission_party_votes (id, submission_id, party_id, vote_count)
      VALUES 
        ('spv-bad-1', '${badSubId}', 'party-apc', 200),
        ('spv-bad-2', '${badSubId}', 'party-lp', 100);
    `);

    // Recalculate collation to run the detector
    const superToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');
    const recalcRes = await app.fetch(
      new Request('http://localhost/api/v2/collation/recalculate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superToken}`,
        },
        body: JSON.stringify({ contestId: 'CONT-PRES-2027' }),
      }),
      env
    );
    expect(recalcRes.status).toBe(200);

    // Query anomalies as SUPER_ADMIN
    const anomReq = new Request('http://localhost/api/v2/collation/anomalies?contestId=CONT-PRES-2027', {
      method: 'GET',
      headers: { Authorization: `Bearer ${superToken}` },
    });
    const anomRes = await app.fetch(anomReq, env);
    expect(anomRes.status).toBe(200);

    const anomBody: any = await anomRes.json();
    expect(anomBody.success).toBe(true);
    expect(anomBody.count).toBeGreaterThanOrEqual(3);

    const types = anomBody.data.map((a: any) => a.anomalyType);
    expect(types).toContain('MISSING_EVIDENCE');
    expect(types).toContain('OVER_VOTING');
    expect(types).toContain('ARITHMETIC_MISMATCH');
    expect(types).toContain('DISCREPANCY');

    // Resolve an anomaly as Admin
    const anomalyId = anomBody.data[0].id;
    const resolveReq = new Request(`http://localhost/api/v2/collation/anomalies/${anomalyId}/resolve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken}`,
      },
      body: JSON.stringify({ resolutionNote: 'Verified incident with polling unit presiding officer' }),
    });
    const resolveRes = await app.fetch(resolveReq, env);
    expect(resolveRes.status).toBe(200);
    const resolveBody: any = await resolveRes.json();
    expect(resolveBody.success).toBe(true);
    expect(resolveBody.data.isResolved).toBe(1);
  });

  it('safe queue redelivery: processing COLLATION_RECALCULATE does not double-count votes', async () => {
    const { env, sqlite } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // 1. Submit result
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
          rejectedBallots: 10,
          partyVotes: [{ partyId: 'party-apc', voteCount: 290 }],
        }),
      }),
      env
    );

    // Initial tally
    let natRow = sqlite.prepare(`
      SELECT total_valid_votes FROM aggregated_results 
      WHERE contest_id = 'CONT-PRES-2027' AND level = 'national'
    `).get() as any;
    expect(natRow.total_valid_votes).toBe(290);

    // 2. Deliver queue batch message 1
    const message1: QueueMessage = {
      type: 'COLLATION_RECALCULATE',
      contestId: 'CONT-PRES-2027',
      pollingUnitId: '001',
      submissionId: 'test-sub-1',
      timestamp: new Date().toISOString(),
      triggeredBy: 'worker-queue',
    };

    let ackCount = 0;
    const batchMock: any = {
      messages: [
        {
          id: 'msg-rec-1',
          body: message1,
          ack: () => {
            ackCount++;
          },
          retry: () => {},
        },
      ],
    };

    await handleQueueBatch(batchMock, env, {} as any);
    expect(ackCount).toBe(1);

    // Verify tally is STILL exactly 290
    natRow = sqlite.prepare(`
      SELECT total_valid_votes FROM aggregated_results 
      WHERE contest_id = 'CONT-PRES-2027' AND level = 'national'
    `).get() as any;
    expect(natRow.total_valid_votes).toBe(290);

    // 3. Redeliver identical queue message (simulating queue redelivery / retry)
    await handleQueueBatch(batchMock, env, {} as any);
    expect(ackCount).toBe(2);

    // Verify tally is STILL exactly 290 without duplicate counting
    natRow = sqlite.prepare(`
      SELECT total_valid_votes FROM aggregated_results 
      WHERE contest_id = 'CONT-PRES-2027' AND level = 'national'
    `).get() as any;
    expect(natRow.total_valid_votes).toBe(290);
  });

  it('GET /api/v2/collation/overview returns role-scoped collation summary with active anomaly counts', async () => {
    const { env } = createTestEnv();
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Submit result to populate overview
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
          rejectedBallots: 10,
          partyVotes: [{ partyId: 'party-apc', voteCount: 290 }],
        }),
      }),
      env
    );

    const superToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');
    const overviewReq = new Request('http://localhost/api/v2/collation/overview', {
      method: 'GET',
      headers: { Authorization: `Bearer ${superToken}` },
    });
    const overviewRes = await app.fetch(overviewReq, env);
    expect(overviewRes.status).toBe(200);

    const body: any = await overviewRes.json();
    expect(body.success).toBe(true);
    expect(body.data.scope.level).toBe('national');
    expect(body.data.contests).toBeDefined();
    expect(body.data.contests.length).toBeGreaterThan(0);

    const presContest = body.data.contests.find((c: any) => c.contestId === 'CONT-PRES-2027');
    expect(presContest).toBeDefined();
    expect(presContest.submittedPollingUnits).toBe(1);
    expect(presContest.totalValidVotes).toBe(290);
    expect(presContest.leader.partyCode).toBe('APC');
  });

  it('POST /api/v2/collation/recalculate triggers manual re-aggregation when authorized', async () => {
    const { env } = createTestEnv();
    const superToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const recalcReq = new Request('http://localhost/api/v2/collation/recalculate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superToken}`,
      },
      body: JSON.stringify({ contestId: 'CONT-PRES-2027' }),
    });

    const recalcRes = await app.fetch(recalcReq, env);
    expect(recalcRes.status).toBe(200);
    const body: any = await recalcRes.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain('successfully recalculated');
  });
});
