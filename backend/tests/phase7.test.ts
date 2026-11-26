// backend/tests/phase7.test.ts
// Phase 7 Public Results Publication and Transparency Tests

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

function cleanPhase7Records() {
  const { sqlite } = createTestEnv();
  sqlite.exec(`
    DELETE FROM published_result_history;
    DELETE FROM published_contests;
    DELETE FROM aggregated_results;
    DELETE FROM collation_anomalies;
    DELETE FROM collation_jobs;
    DELETE FROM submission_party_votes WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'test-p7-%';
    DELETE FROM result_corrections WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'test-p7-%';
    DELETE FROM evidence_files WHERE id LIKE 'test-p7-ev-%' OR submission_id LIKE 'sub-%' OR submission_id LIKE 'test-p7-%';
    DELETE FROM result_submissions WHERE id LIKE 'sub-%' OR id LIKE 'test-p7-%';
    DELETE FROM idempotency_keys WHERE operation = 'RESULT_SUBMIT';
  `);
}

describe('Phase 7 Public Results Publication and Transparency', () => {
  let superAdminToken: string;
  let officerToken: string;
  let submissionId: string;

  beforeEach(async () => {
    cleanPhase7Records();
    const { env, sqlite } = createTestEnv();

    sqlite.exec(`
      UPDATE users SET account_status = 'active' WHERE login_id IN ('po.amac.pu001', 'admin.state.fct', 'admin.super');
      UPDATE user_assignments SET is_active = 1 WHERE user_id IN (
        SELECT id FROM users WHERE login_id IN ('po.amac.pu001', 'admin.state.fct', 'admin.super')
      );
      UPDATE elections SET status = 'open' WHERE id = 'ELEC-GEN-2027';
    `);

    superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');
    officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    // Submit a valid result for CONT-PRES-2027 at AMAC PU 001 to seed collation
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
        registeredVoters: 1000,
        accreditedVoters: 600,
        ballotsIssued: 600,
        ballotsUnused: 400,
        spoiledBallots: 0,
        rejectedBallots: 10,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 300 },
          { partyId: 'party-pdp', voteCount: 200 },
          { partyId: 'party-lp', voteCount: 90 },
        ],
      }),
    });
    const submitRes = await app.fetch(submitReq, env);
    const submitData: any = await submitRes.json();
    expect(submitData.success).toBe(true);
    submissionId = submitData.data.submissionId;
  });

  afterEach(() => {
    cleanPhase7Records();
  });

  it('1. Administrative publication listing and role authority check', async () => {
    const { env } = createTestEnv();

    // GET /api/v2/admin/publications
    const listReq = new Request('http://localhost/api/v2/admin/publications', {
      headers: { Authorization: `Bearer ${superAdminToken}` },
    });
    const listRes = await app.fetch(listReq, env);
    expect(listRes.status).toBe(200);
    const listData: any = await listRes.json();
    expect(listData.success).toBe(true);

    const presContest = listData.data.find((c: any) => c.contestId === 'CONT-PRES-2027');
    expect(presContest).toBeDefined();
    expect(presContest.publicationStatus).toBe('unpublished');
    expect(presContest.submittedPollingUnits).toBe(1);
    expect(presContest.totalValidVotes).toBe(590);

    // Non-admin cannot publish
    const unauthReq = new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
      method: 'POST',
      headers: { Authorization: `Bearer ${officerToken}` },
    });
    const unauthRes = await app.fetch(unauthReq, env);
    expect(unauthRes.status).toBe(403);
  });

  it('2. Authorize publication and verify public endpoint access without authentication', async () => {
    const { env } = createTestEnv();

    // Before publication: public contest request returns 404 RESULT_NOT_PUBLISHED
    const prePubReq = new Request('http://localhost/api/v2/public/results/CONT-PRES-2027');
    const prePubRes = await app.fetch(prePubReq, env);
    expect(prePubRes.status).toBe(404);
    const prePubData: any = await prePubRes.json();
    expect(prePubData.error.code).toBe('RESULT_NOT_PUBLISHED');

    // Publish contest as Super Admin
    const pubReq = new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({ notes: 'Official publication after verification' }),
    });
    const pubRes = await app.fetch(pubReq, env);
    expect(pubRes.status).toBe(200);
    const pubData: any = await pubRes.json();
    expect(pubData.success).toBe(true);
    expect(pubData.data.status).toBe('published');

    // Verify cache header on public endpoint
    const pubContestReq = new Request('http://localhost/api/v2/public/results/CONT-PRES-2027');
    const pubContestRes = await app.fetch(pubContestReq, env);
    expect(pubContestRes.status).toBe(200);
    expect(pubContestRes.headers.get('Cache-Control')).toContain('public');

    const resultData: any = await pubContestRes.json();
    expect(resultData.success).toBe(true);
    expect(resultData.data.contest.id).toBe('CONT-PRES-2027');
    expect(resultData.data.aggregate.totalValidVotes).toBe(590);
    expect(resultData.data.aggregate.totalVotesCast).toBe(600);
    expect(resultData.data.aggregate.partyVotes.length).toBeGreaterThanOrEqual(3);
    const apc = resultData.data.aggregate.partyVotes.find((p: any) => p.partyCode === 'APC');
    expect(apc.voteCount).toBe(300);
  });

  it('3. Public elections, contests, and summary endpoints', async () => {
    const { env } = createTestEnv();

    // Publish contest first
    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    // GET /api/v2/public/results/elections
    const elecRes = await app.fetch(new Request('http://localhost/api/v2/public/results/elections'), env);
    expect(elecRes.status).toBe(200);
    const elecData: any = await elecRes.json();
    expect(elecData.success).toBe(true);
    expect(elecData.data.length).toBeGreaterThan(0);
    expect(elecData.data[0].publishedContestsCount).toBe(1);

    // GET /api/v2/public/results/contests
    const contRes = await app.fetch(new Request('http://localhost/api/v2/public/results/contests'), env);
    expect(contRes.status).toBe(200);
    const contData: any = await contRes.json();
    expect(contData.success).toBe(true);
    expect(contData.data.length).toBe(1);
    expect(contData.data[0].id).toBe('CONT-PRES-2027');

    // GET /api/v2/public/results/summary
    const sumRes = await app.fetch(new Request('http://localhost/api/v2/public/results/summary'), env);
    expect(sumRes.status).toBe(200);
    const sumData: any = await sumRes.json();
    expect(sumData.success).toBe(true);
    expect(sumData.data.totalPublishedContests).toBe(1);
    expect(sumData.data.contests[0].leader.partyCode).toBe('APC');
  });

  it('4. Public hierarchical breakdown drilldown (National -> States)', async () => {
    const { env } = createTestEnv();

    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    const bdRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027/breakdown'),
      env
    );
    expect(bdRes.status).toBe(200);
    const bdData: any = await bdRes.json();
    expect(bdData.success).toBe(true);
    expect(bdData.level).toBe('state');
    expect(bdData.data.length).toBeGreaterThan(0);

    const fctState = bdData.data.find((s: any) => s.entityCode === 'FC');
    expect(fctState).toBeDefined();
    expect(fctState.totalValidVotes).toBe(590);
  });

  it('5. Searchable & paginated station returns with strict zero PII exposure', async () => {
    const { env } = createTestEnv();

    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    const puRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027/polling-units?stateCode=FC'),
      env
    );
    expect(puRes.status).toBe(200);
    const puData: any = await puRes.json();
    expect(puData.success).toBe(true);
    expect(puData.data.length).toBe(1);

    const pu = puData.data[0];
    expect(pu.pollingUnitCode).toBe('001');
    expect(pu.totalValidVotes).toBe(590);
    expect(pu.confirmationCode).toContain('INEC-EC8A');

    // Strict Privacy Verification: NEVER leak PII, officer ID, phone, email, or password
    expect(pu.submittedBy).toBeUndefined();
    expect(pu.userId).toBeUndefined();
    expect(pu.phone).toBeUndefined();
    expect(pu.phoneNumber).toBeUndefined();
    expect(pu.email).toBeUndefined();
    expect(pu.password).toBeUndefined();
    expect(pu.passwordHash).toBeUndefined();
    expect(pu.ipAddress).toBeUndefined();
  });

  it('6. Super Admin correction transparency tracking (Rule A)', async () => {
    const { env } = createTestEnv();

    // 1. Publish contest
    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    // 2. Super Admin applies correction
    const correctReq = new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        reason: 'Recount audit adjustment authorized under Electoral Act',
        figures: {
          registeredVoters: 1000,
          accreditedVoters: 600,
          rejectedBallots: 10,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 320 },
            { partyId: 'party-pdp', voteCount: 180 },
            { partyId: 'party-lp', voteCount: 90 },
          ],
        },
      }),
    });
    const correctRes = await app.fetch(correctReq, env);
    expect(correctRes.status).toBe(200);

    // 3. Verify public transparency revision log
    const histRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027/history'),
      env
    );
    expect(histRes.status).toBe(200);
    const histData: any = await histRes.json();
    expect(histData.success).toBe(true);
    expect(histData.hasCorrections).toBe(true);
    expect(histData.count).toBe(1);

    const logEntry = histData.data[0];
    expect(logEntry.newRevision).toBe(2);
    expect(logEntry.reason).toContain('Recount audit adjustment');
    expect(logEntry.correctedBy).toBe('admin.super');

    // 4. Verify public result now reflects corrected totals
    const pubRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027'),
      env
    );
    const pubData: any = await pubRes.json();
    expect(pubData.data.contest.hasCorrections).toBe(true);
    expect(pubData.data.contest.correctionCount).toBe(1);
    expect(pubData.data.aggregate.partyVotes[0].voteCount).toBe(320);
  });

  it('7. Public export generation in CSV and JSON formats', async () => {
    const { env } = createTestEnv();

    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    // CSV Export
    const csvRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027/export?format=csv'),
      env
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get('Content-Type')).toContain('text/csv');
    const csvText = await csvRes.text();
    expect(csvText).toContain('Level,Entity Code,Entity Name');
    expect(csvText).toContain('Federal Capital Territory');
    expect(csvText).toContain('APC Votes');

    // JSON Export
    const jsonRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027/export?format=json'),
      env
    );
    expect(jsonRes.status).toBe(200);
    const jsonData: any = await jsonRes.json();
    expect(jsonData.success).toBe(true);
    expect(jsonData.contest.id).toBe('CONT-PRES-2027');
    expect(jsonData.breakdown.length).toBeGreaterThan(0);
  });

  it('8. Retract / unpublish contest and enforce strict public lockout', async () => {
    const { env } = createTestEnv();

    // 1. Publish
    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    // 2. Unpublish without reason fails (400)
    const failUnpub = await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/unpublish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({ reason: '' }),
      }),
      env
    );
    expect(failUnpub.status).toBe(400);

    // 3. Unpublish with valid reason succeeds
    const unpubRes = await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/unpublish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({ reason: 'Temporary suspension for forensic investigation' }),
      }),
      env
    );
    expect(unpubRes.status).toBe(200);
    const unpubData: any = await unpubRes.json();
    expect(unpubData.data.status).toBe('unpublished');

    // 4. Strict Public Lockout: All public endpoints return 404
    const pubRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027'),
      env
    );
    expect(pubRes.status).toBe(404);
    const errData: any = await pubRes.json();
    expect(errData.error.code).toBe('RESULT_NOT_PUBLISHED');

    const bdRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027/breakdown'),
      env
    );
    expect(bdRes.status).toBe(404);

    const puRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027/polling-units'),
      env
    );
    expect(puRes.status).toBe(404);

    const histRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027/history'),
      env
    );
    expect(histRes.status).toBe(404);

    const expRes = await app.fetch(
      new Request('http://localhost/api/v2/public/results/CONT-PRES-2027/export'),
      env
    );
    expect(expRes.status).toBe(404);
  });

  it('9. Direct /api/v2/public routes verification', async () => {
    const { env } = createTestEnv();

    // Publish contest first
    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    // 1. GET /api/v2/public/elections
    const elecRes = await app.fetch(new Request('http://localhost/api/v2/public/elections'), env);
    expect(elecRes.status).toBe(200);
    const elecData: any = await elecRes.json();
    expect(elecData.success).toBe(true);
    expect(elecData.count).toBe(1);
    expect(elecData.data[0].id).toBe('ELEC-GEN-2027');

    // 2. GET /api/v2/public/elections/ELEC-GEN-2027
    const singleElecRes = await app.fetch(new Request('http://localhost/api/v2/public/elections/ELEC-GEN-2027'), env);
    expect(singleElecRes.status).toBe(200);
    const singleElecData: any = await singleElecRes.json();
    expect(singleElecData.success).toBe(true);
    expect(singleElecData.data.title).toContain('General Election');
    expect(singleElecData.data.publishedContestsCount).toBe(1);

    // 3. GET /api/v2/public/elections/ELEC-GEN-2027/contests
    const elecContestsRes = await app.fetch(new Request('http://localhost/api/v2/public/elections/ELEC-GEN-2027/contests'), env);
    expect(elecContestsRes.status).toBe(200);
    const elecContestsData: any = await elecContestsRes.json();
    expect(elecContestsData.success).toBe(true);
    expect(elecContestsData.count).toBe(1);
    expect(elecContestsData.data[0].id).toBe('CONT-PRES-2027');

    // 4. GET /api/v2/public/contests/CONT-PRES-2027/results
    const contestRes = await app.fetch(new Request('http://localhost/api/v2/public/contests/CONT-PRES-2027/results'), env);
    expect(contestRes.status).toBe(200);
    const contestData: any = await contestRes.json();
    expect(contestData.success).toBe(true);
    expect(contestData.data.contest.id).toBe('CONT-PRES-2027');
    expect(contestData.data.aggregate.totalValidVotes).toBe(590);

    // 5. GET /api/v2/public/contests/CONT-PRES-2027/history
    const histRes = await app.fetch(new Request('http://localhost/api/v2/public/contests/CONT-PRES-2027/history'), env);
    expect(histRes.status).toBe(200);
    const histData: any = await histRes.json();
    expect(histData.success).toBe(true);
    expect(histData.contestId).toBe('CONT-PRES-2027');
  });

  it('10. Public geographic filtering endpoint restricted to published dataset', async () => {
    const { env } = createTestEnv();

    // Before publication: empty geography
    const preGeoRes = await app.fetch(new Request('http://localhost/api/v2/public/results/geography'), env);
    expect(preGeoRes.status).toBe(200);
    const preGeoData: any = await preGeoRes.json();
    expect(preGeoData.data.length).toBe(0);

    // Publish contest
    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    // 1. Filter states where published data exists
    const geoStatesRes = await app.fetch(new Request('http://localhost/api/v2/public/results/geography'), env);
    expect(geoStatesRes.status).toBe(200);
    const geoStatesData: any = await geoStatesRes.json();
    expect(geoStatesData.success).toBe(true);
    expect(geoStatesData.level).toBe('state');
    expect(geoStatesData.data.length).toBeGreaterThan(0);
    const fcState = geoStatesData.data.find((s: any) => s.stateCode === 'FC');
    expect(fcState).toBeDefined();

    // 2. Filter LGAs in State FC
    const geoLgasRes = await app.fetch(new Request('http://localhost/api/v2/public/results/geography?stateCode=FC'), env);
    expect(geoLgasRes.status).toBe(200);
    const geoLgasData: any = await geoLgasRes.json();
    expect(geoLgasData.success).toBe(true);
    expect(geoLgasData.level).toBe('lga');
    expect(geoLgasData.data.length).toBeGreaterThan(0);
    const amac = geoLgasData.data.find((l: any) => l.lgaCode === '06');
    expect(amac).toBeDefined();

    // 3. Filter Wards in State FC LGA 06
    const geoWardsRes = await app.fetch(new Request('http://localhost/api/v2/public/results/geography?stateCode=FC&lgaCode=06'), env);
    expect(geoWardsRes.status).toBe(200);
    const geoWardsData: any = await geoWardsRes.json();
    expect(geoWardsData.success).toBe(true);
    expect(geoWardsData.level).toBe('ward');
    expect(geoWardsData.data.length).toBeGreaterThan(0);
  });

  it('11. Public search across published contests and stations with strict privacy', async () => {
    const { env } = createTestEnv();

    // 1. Invalid search query (< 2 characters) returns 400
    const invRes = await app.fetch(new Request('http://localhost/api/v2/public/results/search?q=a'), env);
    expect(invRes.status).toBe(400);

    // Publish contest
    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    // 2. Search for contest by name
    const qContestRes = await app.fetch(new Request('http://localhost/api/v2/public/results/search?q=Presid'), env);
    expect(qContestRes.status).toBe(200);
    const qContestData: any = await qContestRes.json();
    expect(qContestData.success).toBe(true);
    expect(qContestData.data.contests.length).toBeGreaterThan(0);
    expect(qContestData.data.contests[0].code).toBe('PRES-2027');

    // 3. Search for polling unit station
    const qPuRes = await app.fetch(new Request('http://localhost/api/v2/public/results/search?q=001'), env);
    expect(qPuRes.status).toBe(200);
    const qPuData: any = await qPuRes.json();
    expect(qPuData.success).toBe(true);
    expect(qPuData.data.pollingUnits.length).toBeGreaterThan(0);
    const puMatch = qPuData.data.pollingUnits[0];
    expect(puMatch.pollingUnitCode).toBe('001');

    // Strict Privacy Verification: Zero PII
    expect(puMatch.submittedBy).toBeUndefined();
    expect(puMatch.phone).toBeUndefined();
    expect(puMatch.email).toBeUndefined();
    expect(puMatch.password).toBeUndefined();
  });

  it('12. Republication lifecycle and rate limiting headers', async () => {
    const { env } = createTestEnv();

    // 1. Initial publication
    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: { Authorization: `Bearer ${superAdminToken}` },
      }),
      env
    );

    // 2. Withdraw
    await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/unpublish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({ reason: 'Audit recount verification' }),
      }),
      env
    );

    // Verify 404
    const lockRes = await app.fetch(new Request('http://localhost/api/v2/public/results/CONT-PRES-2027'), env);
    expect(lockRes.status).toBe(404);

    // 3. Republish
    const repubRes = await app.fetch(
      new Request('http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({ notes: 'Republished following full audit verification' }),
      }),
      env
    );
    expect(repubRes.status).toBe(200);

    // 4. Verify public access restored & rate limit headers present
    const pubRes = await app.fetch(new Request('http://localhost/api/v2/public/results/CONT-PRES-2027'), env);
    expect(pubRes.status).toBe(200);
    expect(pubRes.headers.get('X-RateLimit-Limit')).toBe('120');
    expect(pubRes.headers.get('X-RateLimit-Remaining')).toBeDefined();
    expect(pubRes.headers.get('X-RateLimit-Reset')).toBeDefined();
    expect(pubRes.headers.get('Cache-Control')).toContain('public');
  });
});
