// backend/tests/phase3.test.ts
// Phase 3 Election Management, Contest Jurisdiction, Parties, Candidates, and Admin Views

import { describe, it, expect } from 'vitest';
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

describe('Phase 3 Election Administration (/api/v2/elections)', () => {
  it('allows authenticated users to list elections and search by query', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/elections?search=2027', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.count).toBeGreaterThanOrEqual(1);
    expect(body.data[0].code).toBe('GEN-2027');
  });

  it('allows SUPER_ADMIN to create an election with valid metadata', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const testCode = `TEST-BYE-${Date.now()}`;
    const req = new Request('http://localhost/api/v2/elections', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        code: testCode,
        name: '2027 Lagos East Bye-Election',
        electionType: 'bye_election',
        status: 'draft',
        opensAt: '2027-06-01T08:00:00Z',
        closesAt: '2027-06-01T18:00:00Z',
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(201);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.code).toBe(testCode);
    expect(body.data.electionType).toBe('bye_election');

    // Self cleanup
    sqlite.prepare('DELETE FROM elections WHERE code = ?').run(testCode);
  });

  it('denies election creation to non-SUPER_ADMIN users (403 Forbidden)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.state.lagos', 'StateAdminLA@2027!');

    const req = new Request('http://localhost/api/v2/elections', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        code: 'UNAUTH-ELEC',
        name: 'Unauthorized Election Creation Attempt',
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(403);
  });

  it('validates election payload and rejects invalid election types or statuses', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/elections', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        code: 'INVALID-TYPE-ELEC',
        name: 'Invalid Type Test',
        electionType: 'fabricated_type',
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(400);

    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('INVALID_ELECTION_TYPE');
  });

  it('retrieves election details and associated contests', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/elections/ELEC-GEN-2027', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.id).toBe('ELEC-GEN-2027');
    expect(body.data.contestsCount).toBeGreaterThanOrEqual(3);
    expect(Array.isArray(body.data.contests)).toBe(true);
  });

  it('allows SUPER_ADMIN to update election details and status transitions', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/elections/ELEC-GEN-2027', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: '2027 Nigeria General Elections (National)',
        status: 'open',
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.name).toBe('2027 Nigeria General Elections (National)');
  });
});

describe('Phase 3 Contest Management & Electoral Jurisdiction (/api/v2/contests)', () => {
  it('allows SUPER_ADMIN to create a contest with verified geographic jurisdiction', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const testContestCode = `TEST-GOV-FC-${Date.now()}`;
    const req = new Request('http://localhost/api/v2/contests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        electionId: 'ELEC-GEN-2027',
        code: testContestCode,
        name: 'FCT Area Council Leadership Contest',
        contestType: 'chairmanship',
        geographicScope: 'lga',
        stateCode: 'FC',
        lgaCode: '06', // AMAC
      }),
    });

    const res = await app.fetch(req, env);
    expect(res.status).toBe(201);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.code).toBe(testContestCode);
    expect(body.data.geographicScope).toBe('lga');
    expect(body.data.stateCode).toBe('FC');
    expect(body.data.lgaCode).toBe('06');

    // Self cleanup
    sqlite.prepare('DELETE FROM contests WHERE code = ?').run(testContestCode);
  });

  it('rejects contest creation when geographic jurisdiction is invalid or inconsistent', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // National contest must not specify a stateCode
    const req1 = new Request('http://localhost/api/v2/contests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        electionId: 'ELEC-GEN-2027',
        code: 'BAD-NAT-CONTEST',
        name: 'Invalid National Contest',
        contestType: 'presidential',
        geographicScope: 'national',
        stateCode: 'LA', // Violates national scope
      }),
    });
    const res1 = await app.fetch(req1, env);
    expect(res1.status).toBe(400);

    // Gubernatorial contest requires stateCode
    const req2 = new Request('http://localhost/api/v2/contests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        electionId: 'ELEC-GEN-2027',
        code: 'BAD-GOV-CONTEST',
        name: 'Invalid Gubernatorial Contest',
        contestType: 'gubernatorial',
        geographicScope: 'state',
        // missing stateCode
      }),
    });
    const res2 = await app.fetch(req2, env);
    expect(res2.status).toBe(400);

    // LGA contest with non-existent LGA code
    const req3 = new Request('http://localhost/api/v2/contests', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        electionId: 'ELEC-GEN-2027',
        code: 'BAD-LGA-CONTEST',
        name: 'Invalid LGA Contest',
        contestType: 'chairmanship',
        geographicScope: 'lga',
        stateCode: 'FC',
        lgaCode: '99', // Non-existent LGA in FC
      }),
    });
    const res3 = await app.fetch(req3, env);
    expect(res3.status).toBe(400);
  });

  it('calculates eligible polling units based on contest jurisdiction', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // 1. Presidential Contest (National scope)
    const presReq = new Request(
      'http://localhost/api/v2/contests/CONT-PRES-2027/eligible-polling-units?limit=10',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const presRes = await app.fetch(presReq, env);
    expect(presRes.status).toBe(200);

    const presBody: any = await presRes.json();
    expect(presBody.success).toBe(true);
    expect(presBody.geographicScope).toBe('national');
    expect(presBody.totalEligible).toBe(176846); // Nationwide polling units
    expect(presBody.count).toBe(10);

    // 2. Lagos State Governorship Contest (State scope)
    const govReq = new Request(
      'http://localhost/api/v2/contests/CONT-GOV-LA-2027/eligible-polling-units?limit=10',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const govRes = await app.fetch(govReq, env);
    expect(govRes.status).toBe(200);

    const govBody: any = await govRes.json();
    expect(govBody.success).toBe(true);
    expect(govBody.geographicScope).toBe('state');
    expect(govBody.totalEligible).toBe(13325); // Verified Lagos polling units
  });
});

describe('Phase 3 Political Parties & Candidates (/api/v2/parties & /api/v2/contests/:id)', () => {
  it('GET /api/v2/parties returns all 18 registered INEC political parties', async () => {
    const { env } = createTestEnv();
    const req = new Request('http://localhost/api/v2/parties');
    const res = await app.fetch(req, env);

    expect(res.status).toBe(200);
    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.count).toBe(18);

    const partyCodes = body.data.map((p: any) => p.code);
    expect(partyCodes).toContain('APC');
    expect(partyCodes).toContain('PDP');
    expect(partyCodes).toContain('LP');
    expect(partyCodes).toContain('NNPP');
  });

  it('allows SUPER_ADMIN to add and deactivate party participation in a contest', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // Add APC to contest
    const addReq = new Request('http://localhost/api/v2/contests/CONT-PRES-2027/parties', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ partyId: 'party-apc' }),
    });
    const addRes = await app.fetch(addReq, env);
    expect(addRes.status).toBe(201);

    // List contest parties
    const listReq = new Request('http://localhost/api/v2/contests/CONT-PRES-2027/parties', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const listRes = await app.fetch(listReq, env);
    const listBody: any = await listRes.json();
    expect(listBody.success).toBe(true);
    expect(listBody.data.some((p: any) => p.partyCode === 'APC')).toBe(true);

    // Deactivate participation
    const delReq = new Request(
      'http://localhost/api/v2/contests/CONT-PRES-2027/parties/party-apc',
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const delRes = await app.fetch(delReq, env);
    expect(delRes.status).toBe(200);

    // Restore active state for subsequent tests
    sqlite
      .prepare('UPDATE contest_parties SET is_active = 1 WHERE contest_id = ? AND party_id = ?')
      .run('CONT-PRES-2027', 'party-apc');
  });

  it('allows SUPER_ADMIN to register a candidate and enforces unique candidate per party per race', async () => {
    const { env, sqlite } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    // Ensure clean state before running
    sqlite
      .prepare('UPDATE contest_parties SET candidate_id = NULL WHERE contest_id = ? AND party_id = ?')
      .run('CONT-GOV-LA-2027', 'party-pdp');
    sqlite
      .prepare('DELETE FROM candidates WHERE contest_id = ? AND party_id = ?')
      .run('CONT-GOV-LA-2027', 'party-pdp');

    // Register Candidate for PDP in Lagos Governorship
    const candReq = new Request('http://localhost/api/v2/contests/CONT-GOV-LA-2027/candidates', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        partyId: 'party-pdp',
        firstName: 'Olajide',
        lastName: 'Adediran',
        runningMateName: 'Funke Akindele',
        ballotOrder: 2,
      }),
    });
    const candRes = await app.fetch(candReq, env);
    expect(candRes.status).toBe(201);

    const candBody: any = await candRes.json();
    expect(candBody.success).toBe(true);
    expect(candBody.data.partyCode).toBe('PDP');
    expect(candBody.data.lastName).toBe('Adediran');

    // Attempting duplicate candidate registration for same party in same contest is rejected (409)
    const dupReq = new Request('http://localhost/api/v2/contests/CONT-GOV-LA-2027/candidates', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        partyId: 'party-pdp',
        firstName: 'Second',
        lastName: 'Nominee',
      }),
    });
    const dupRes = await app.fetch(dupReq, env);
    expect(dupRes.status).toBe(409);

    // Self cleanup: first unlink candidate from contest_parties, then delete candidate
    sqlite
      .prepare('UPDATE contest_parties SET candidate_id = NULL WHERE contest_id = ? AND party_id = ?')
      .run('CONT-GOV-LA-2027', 'party-pdp');
    sqlite
      .prepare('DELETE FROM candidates WHERE contest_id = ? AND party_id = ?')
      .run('CONT-GOV-LA-2027', 'party-pdp');
  });
});

describe('Phase 3 Polling Unit Administration & Role-Scoped Overview (/api/v2/admin)', () => {
  it('allows SUPER_ADMIN to search polling units nationwide with coordinate anomaly detection', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request(
      'http://localhost/api/v2/admin/polling-units?stateCode=FC&lgaCode=06&limit=10',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.count).toBe(10);
    expect(body.data[0].stateCode).toBe('FC');
    expect(body.data[0].lgaCode).toBe('06');
    expect(body.data[0].coordinatesStatus).toBeDefined(); // 'geocoded' or 'missing' or 'anomaly'
    expect(typeof body.data[0].hasCoordinateAnomaly).toBe('boolean');
  });

  it('enforces jurisdictional boundary on polling-unit browsing: STATE_ADMIN cannot browse outside state', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.state.lagos', 'StateAdminLA@2027!');

    // Requesting polling units in Kano State (KN) must be forbidden
    const req = new Request('http://localhost/api/v2/admin/polling-units?stateCode=KN', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(403);

    const body: any = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('FORBIDDEN');
  });

  it('GET /api/v2/admin/overview returns role-scoped metrics for SUPER_ADMIN', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');

    const req = new Request('http://localhost/api/v2/admin/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.role).toBe('SUPER_ADMIN');
    expect(body.overview.totalStates).toBe(37);
    expect(body.overview.totalLgas).toBe(774);
    expect(body.overview.totalPollingUnits).toBe(176846);
    expect(body.overview.totalElections).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/v2/admin/overview returns role-scoped metrics for STATE_ADMIN (Lagos)', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'admin.state.lagos', 'StateAdminLA@2027!');

    const req = new Request('http://localhost/api/v2/admin/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.role).toBe('STATE_ADMIN');
    expect(body.jurisdiction.stateCode).toBe('LA');
    expect(body.overview.lgasInState).toBe(20); // 20 LGAs in Lagos
    expect(body.overview.pollingUnitsInState).toBe(13325); // 13,325 PUs in Lagos
  });

  it('GET /api/v2/admin/overview returns role-scoped metrics for ELECTION_OFFICER', async () => {
    const { env } = createTestEnv();
    const token = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');

    const req = new Request('http://localhost/api/v2/admin/overview', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const res = await app.fetch(req, env);
    expect(res.status).toBe(200);

    const body: any = await res.json();
    expect(body.success).toBe(true);
    expect(body.role).toBe('ELECTION_OFFICER');
    expect(body.jurisdiction.pollingUnitCode).toBe('001');
    expect(body.assignedPollingUnit).toBeDefined();
    expect(body.assignedPollingUnit.delimitationCode).toBeDefined();
  });
});
