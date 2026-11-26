// backend/tests/e2e-integration.test.ts
// Phase 8 End-to-End Operational Lifecycle and System Integration Verification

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

function cleanLifecycleRecords() {
  const { sqlite } = createTestEnv();
  sqlite.exec(`
    DELETE FROM published_result_history;
    DELETE FROM published_contests;
    DELETE FROM aggregated_results;
    DELETE FROM collation_anomalies;
    DELETE FROM collation_jobs;
    DELETE FROM submission_party_votes WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'e2e-%';
    DELETE FROM result_corrections WHERE submission_id LIKE 'sub-%' OR submission_id LIKE 'e2e-%';
    DELETE FROM evidence_files WHERE id LIKE 'e2e-ev-%' OR submission_id LIKE 'sub-%' OR submission_id LIKE 'e2e-%';
    DELETE FROM result_submissions WHERE id LIKE 'sub-%' OR id LIKE 'e2e-%';
    DELETE FROM idempotency_keys WHERE operation = 'RESULT_SUBMIT';
  `);
}

describe('Phase 8 Complete End-to-End Operational Lifecycle', () => {
  beforeEach(() => {
    cleanLifecycleRecords();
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
    cleanLifecycleRecords();
  });

  it('executes the full lifecycle: Auth -> Sync -> Evidence -> Submit -> Collate -> Publish -> Public Access -> Rule A Correction -> Unpublish', async () => {
    const { env } = createTestEnv();

    // ── STEP 1: System Health Check ──────────────────────────────────────────
    const healthReq = new Request('http://localhost/api/v2/health');
    const healthRes = await app.fetch(healthReq, env);
    expect(healthRes.status).toBe(200);
    const healthData: any = await healthRes.json();
    expect(healthData.status).toBe('healthy');
    expect(healthData.version).toBe('2.0.0');

    // ── STEP 2: Multi-Role Authentication ────────────────────────────────────
    const superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');
    const stateAdminToken = await getAuthToken(env, 'admin.state.fct', 'StateAdminFC@2027!');
    const officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    expect(superAdminToken).toBeDefined();
    expect(stateAdminToken).toBeDefined();
    expect(officerToken).toBeDefined();

    // ── STEP 3: Offline Revalidation & Sync Check ─────────────────────────────
    const revalReq = new Request('http://localhost/api/v2/sync/revalidate', {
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
      }),
    });
    const revalRes = await app.fetch(revalReq, env);
    expect(revalRes.status).toBe(200);
    const revalData: any = await revalRes.json();
    expect(revalData.success).toBe(true);
    expect(revalData.valid).toBe(true);

    // ── STEP 4: Evidence Ingestion (Form EC8A Photo) ──────────────────────────
    const mockImageBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const base64Content = Buffer.from(mockImageBytes).toString('base64');
    const evidenceReq = new Request('http://localhost/api/v2/evidence/upload', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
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
    const evidenceRes = await app.fetch(evidenceReq, env);
    expect(evidenceRes.status).toBe(201);
    const evidenceData: any = await evidenceRes.json();
    expect(evidenceData.success).toBe(true);
    const evidenceId = evidenceData.data.id;
    expect(evidenceId).toBeDefined();
    expect(evidenceData.data.sha256).toBeDefined();

    // ── STEP 5: Official Result Capture & Submission ──────────────────────────
    const idempotencyKey = crypto.randomUUID();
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
        accreditedVoters: 650,
        ballotsIssued: 650,
        ballotsUnused: 350,
        spoiledBallots: 0,
        rejectedBallots: 15,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 350 },
          { partyId: 'party-pdp', voteCount: 200 },
          { partyId: 'party-lp', voteCount: 85 },
        ],
        evidenceFileIds: [evidenceId],
        idempotencyKey,
      }),
    });
    const submitRes = await app.fetch(submitReq, env);
    expect(submitRes.status).toBe(201);
    const submitData: any = await submitRes.json();
    expect(submitData.success).toBe(true);
    const submissionId = submitData.data.submissionId;
    const confirmationCode = submitData.data.confirmationCode;
    expect(confirmationCode).toContain('INEC-EC8A');
    expect(submitData.data.totalValidVotes).toBe(635);
    expect(submitData.data.totalVotesCast).toBe(650);

    // ── STEP 6: Idempotent Submission Retry Check ─────────────────────────────
    const retryReq = new Request('http://localhost/api/v2/results', {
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
        accreditedVoters: 650,
        ballotsIssued: 650,
        ballotsUnused: 350,
        spoiledBallots: 0,
        rejectedBallots: 15,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 350 },
          { partyId: 'party-pdp', voteCount: 200 },
          { partyId: 'party-lp', voteCount: 85 },
        ],
        evidenceFileIds: [evidenceId],
        idempotencyKey,
      }),
    });
    const retryRes = await app.fetch(retryReq, env);
    expect(retryRes.status).toBe(201); // 201 returned for replay of cached response
    const retryData: any = await retryRes.json();
    expect(retryData.data.submissionId).toBe(submissionId);
    expect(retryData.data.confirmationCode).toBe(confirmationCode);

    // ── STEP 7: Collation Verification (Hierarchical Rollup) ───────────────────
    const stateCollationReq = new Request(
      'http://localhost/api/v2/collation/contests/CONT-PRES-2027?level=state&stateCode=FC',
      {
        headers: { Authorization: `Bearer ${stateAdminToken}` },
      }
    );
    const stateCollationRes = await app.fetch(stateCollationReq, env);
    expect(stateCollationRes.status).toBe(200);
    const stateCollationData: any = await stateCollationRes.json();
    expect(stateCollationData.success).toBe(true);
    expect(stateCollationData.data.totalValidVotes).toBe(635);
    expect(stateCollationData.data.totalVotesCast).toBe(650);
    expect(stateCollationData.data.accreditedVoters).toBe(650);
    expect(stateCollationData.data.registeredVoters).toBe(1000);
    expect(stateCollationData.data.partyVotes[0].partyCode).toBe('APC');
    expect(stateCollationData.data.partyVotes[0].voteCount).toBe(350);

    // ── STEP 8: Verification of Public Lockout Before Publication ─────────────
    const prePubReq = new Request('http://localhost/api/v2/public/results/CONT-PRES-2027');
    const prePubRes = await app.fetch(prePubReq, env);
    expect(prePubRes.status).toBe(404);
    const prePubData: any = await prePubRes.json();
    expect(prePubData.error.code).toBe('RESULT_NOT_PUBLISHED');

    // ── STEP 9: Administrative Publication Authorization ──────────────────────
    // Officer attempts to publish -> 403
    const officerPubReq = new Request(
      'http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${officerToken}` },
      }
    );
    const officerPubRes = await app.fetch(officerPubReq, env);
    expect(officerPubRes.status).toBe(403);

    // Super Admin publishes contest -> 200
    const superPubReq = new Request(
      'http://localhost/api/v2/admin/publications/CONT-PRES-2027/publish',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({ notes: 'Verified and authorized by INEC National Collation Centre' }),
      }
    );
    const superPubRes = await app.fetch(superPubReq, env);
    expect(superPubRes.status).toBe(200);
    const superPubData: any = await superPubRes.json();
    expect(superPubData.success).toBe(true);
    expect(superPubData.data.status).toBe('published');

    // ── STEP 10: Unauthenticated Public Results Querying ──────────────────────
    // 10.1 National contest aggregate
    const publicContestReq = new Request('http://localhost/api/v2/public/results/CONT-PRES-2027');
    const publicContestRes = await app.fetch(publicContestReq, env);
    expect(publicContestRes.status).toBe(200);
    expect(publicContestRes.headers.get('Cache-Control')).toContain('public');
    const pubData: any = await publicContestRes.json();
    expect(pubData.data.contest.id).toBe('CONT-PRES-2027');
    expect(pubData.data.aggregate.totalValidVotes).toBe(635);
    expect(pubData.data.aggregate.totalVotesCast).toBe(650);

    // 10.2 Polling station returns & Zero PII verification
    const puReq = new Request(
      'http://localhost/api/v2/public/results/CONT-PRES-2027/polling-units?stateCode=FC&lgaCode=06'
    );
    const puRes = await app.fetch(puReq, env);
    expect(puRes.status).toBe(200);
    const puData: any = await puRes.json();
    expect(puData.data.length).toBe(1);
    const puReturn = puData.data[0];
    expect(puReturn.pollingUnitCode).toBe('001');
    expect(puReturn.confirmationCode).toBe(confirmationCode);
    expect(puReturn.totalValidVotes).toBe(635);

    // Strict PII Redaction Invariant
    expect(puReturn.submittedBy).toBeUndefined();
    expect(puReturn.userId).toBeUndefined();
    expect(puReturn.phone).toBeUndefined();
    expect(puReturn.email).toBeUndefined();
    expect(puReturn.password).toBeUndefined();

    // 10.3 CSV Export
    const csvReq = new Request(
      'http://localhost/api/v2/public/results/CONT-PRES-2027/export?format=csv'
    );
    const csvRes = await app.fetch(csvReq, env);
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get('Content-Type')).toContain('text/csv');
    const csvText = await csvRes.text();
    expect(csvText).toContain('Level,Entity Code,Entity Name');
    expect(csvText).toContain('APC Votes');

    // ── STEP 11: Authoritative Business Rule A Correction ─────────────────────
    // Officer attempts to edit -> 403 Forbidden
    const officerEditReq = new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${officerToken}`,
      },
      body: JSON.stringify({ reason: 'Attempt unauthorized modification', figures: {} }),
    });
    const officerEditRes = await app.fetch(officerEditReq, env);
    expect(officerEditRes.status).toBe(403);
    const officerEditData: any = await officerEditRes.json();
    expect(officerEditData.error.code).toBe('FORBIDDEN_RESULT_MODIFICATION');

    // Super Admin executes verified correction
    const superCorrectReq = new Request(`http://localhost/api/v2/results/${submissionId}/correct`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${superAdminToken}`,
      },
      body: JSON.stringify({
        reason: 'Recount audit adjustment authorized by Resident Electoral Commissioner',
        incidentReference: 'INC-2027-AMAC-001',
        figures: {
          registeredVoters: 1000,
          accreditedVoters: 650,
          rejectedBallots: 15,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 360 },
            { partyId: 'party-pdp', voteCount: 190 },
            { partyId: 'party-lp', voteCount: 85 },
          ],
        },
      }),
    });
    const superCorrectRes = await app.fetch(superCorrectReq, env);
    expect(superCorrectRes.status).toBe(200);
    const superCorrectData: any = await superCorrectRes.json();
    expect(superCorrectData.data.newRevision).toBe(2);

    // Verify public transparency history log
    const histReq = new Request('http://localhost/api/v2/public/results/CONT-PRES-2027/history');
    const histRes = await app.fetch(histReq, env);
    expect(histRes.status).toBe(200);
    const histData: any = await histRes.json();
    expect(histData.hasCorrections).toBe(true);
    expect(histData.count).toBe(1);
    expect(histData.data[0].correctedBy).toBe('admin.super');
    expect(histData.data[0].reason).toContain('Recount audit adjustment');

    // Verify public result now reflects corrected figure (APC 360 instead of 350)
    const updatedPubRes = await app.fetch(new Request('http://localhost/api/v2/public/results/CONT-PRES-2027'), env);
    const updatedPubData: any = await updatedPubRes.json();
    expect(updatedPubData.data.contest.hasCorrections).toBe(true);
    expect(updatedPubData.data.aggregate.partyVotes[0].voteCount).toBe(360);

    // ── STEP 12: Retract / Unpublish Contest ───────────────────────────────────
    const unpubReq = new Request(
      'http://localhost/api/v2/admin/publications/CONT-PRES-2027/unpublish',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({ reason: 'Official hold for election tribunal review' }),
      }
    );
    const unpubRes = await app.fetch(unpubReq, env);
    expect(unpubRes.status).toBe(200);
    const unpubData: any = await unpubRes.json();
    expect(unpubData.data.status).toBe('unpublished');

    // Strict Lockout Verification: Public requests now immediately return 404
    const lockedRes = await app.fetch(new Request('http://localhost/api/v2/public/results/CONT-PRES-2027'), env);
    expect(lockedRes.status).toBe(404);
    const lockedData: any = await lockedRes.json();
    expect(lockedData.error.code).toBe('RESULT_NOT_PUBLISHED');
  }, 30000);
});
