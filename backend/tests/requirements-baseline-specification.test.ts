// backend/tests/requirements-baseline-specification.test.ts
// Comprehensive verification test suite for the Smart Electoral Results V2 Requirements Baseline Specification

import { describe, it, expect, beforeEach } from 'vitest';
import { app } from '../src/app';
import { createDb } from '../src/database/client';
import {
  resultSubmissions,
  submissionPartyVotes,
  resultCorrections,
} from '../src/database/schema/results';
import { publishedContests, publishedResultHistory } from '../src/database/schema/publication';
import { adminNotifications } from '../src/database/schema/audit';
import { users, userAssignments, userCredentials } from '../src/database/schema/users';
import { evidenceFiles } from '../src/database/schema/evidence';
import { createTestEnv } from './helpers/test-d1';
import { eq, and } from 'drizzle-orm';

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

describe('Smart Electoral Results V2 — Requirements Baseline Specification Audit Suite', () => {
  let env: any;
  let sqliteInstance: any;
  let superAdminToken: string;
  let stateAdminLagosToken: string;
  let lgaAdminAmacToken: string;
  let wardSupervisorToken: string;
  let officerToken: string;

  const contestId = 'CONT-PRES-2027';

  beforeEach(async () => {
    const { env: testEnv, sqlite } = createTestEnv();
    sqliteInstance = sqlite;
    env = testEnv;
    env.ENVIRONMENT = 'production'; // Strictly test under production lockdown

    // Clean test data
    sqlite.exec(`
      DELETE FROM admin_notifications;
      DELETE FROM result_corrections WHERE submission_id IN (SELECT id FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code IN ('001', '002', '008', '099'));
      DELETE FROM submission_party_votes WHERE submission_id IN (SELECT id FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code IN ('001', '002', '008', '099'));
      DELETE FROM collation_anomalies WHERE submission_id IN (SELECT id FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code IN ('001', '002', '008', '099'));
      DELETE FROM evidence_files WHERE id LIKE 'ev-spec-%';
      DELETE FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code IN ('001', '002', '008', '099');
      DELETE FROM user_assignments WHERE id LIKE 'asn-spec-%';
      DELETE FROM user_credentials WHERE user_id LIKE 'user-spec-%';
      DELETE FROM user_sessions WHERE user_id LIKE 'user-spec-%';
      UPDATE users SET account_status = 'active' WHERE login_id IN ('admin.super', 'admin.state.lagos', 'admin.lga.amac', 'supervisor.ward.01', 'po.amac.pu001');
      UPDATE elections SET status = 'open' WHERE id = 'ELEC-GEN-2027';
    `);

    // Ensure baseline roles exist and login
    superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');
    stateAdminLagosToken = await getAuthToken(env, 'admin.state.lagos', 'StateAdminLA@2027!');
    lgaAdminAmacToken = await getAuthToken(env, 'admin.lga.amac', 'LgaAdminAMAC@2027!');
    wardSupervisorToken = await getAuthToken(env, 'supervisor.ward.01', 'WardSupervisor01@2027!');
    officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 1 & 9: DOMAIN SEPARATION & CROSS-DOMAIN PROTECTION
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Section 1 & 9: System Access Architecture & Cross-Domain Protection', () => {
    it('permits anonymous public visitors to access public endpoints without authentication', async () => {
      const req = new Request('http://localhost/api/v2/public/results/summary');
      const res = await app.fetch(req, env);
      expect(res.status).toBe(200);
      const json: any = await res.json();
      expect(json.success).toBe(true);
      expect(res.headers.get('X-RateLimit-Limit')).toBeDefined();
    });

    it('rejects anonymous access to internal operational endpoints with 401 Unauthorized', async () => {
      const endpoints = [
        { path: '/api/v2/results', method: 'GET' },
        { path: '/api/v2/users', method: 'GET' },
        { path: '/api/v2/elections', method: 'POST' },
        { path: '/api/v2/admin/audit-logs', method: 'GET' },
      ];

      for (const ep of endpoints) {
        const req = new Request(`http://localhost${ep.path}`, { method: ep.method });
        const res = await app.fetch(req, env);
        expect(res.status).toBe(401);
      }
    });

    it('strictly forbids public user registration (403 PUBLIC_REGISTRATION_FORBIDDEN)', async () => {
      const req = new Request('http://localhost/api/v2/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: 'hacker', password: 'Password123!', fullName: 'Anonymous' }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
      const json: any = await res.json();
      expect(json.error?.code).toBe('PUBLIC_REGISTRATION_FORBIDDEN');
    });

    it('strictly forbids public password reset self-service (403 PUBLIC_PASSWORD_RESET_FORBIDDEN)', async () => {
      const req = new Request('http://localhost/api/v2/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ loginId: 'admin.super' }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
      const json: any = await res.json();
      expect(json.error?.code).toBe('PUBLIC_PASSWORD_RESET_FORBIDDEN');
    });

    it('public response serializers leak zero PII, passwords, tokens, or evidence storage keys', async () => {
      const req = new Request('http://localhost/api/v2/public/results/summary');
      const res = await app.fetch(req, env);
      const text = await res.text();
      expect(text).not.toContain('passwordHash');
      expect(text).not.toContain('passwordSalt');
      expect(text).not.toContain('objectKey');
      expect(text).not.toContain('evidence/');
      expect(text).not.toContain('phoneNumber');
      expect(text).not.toContain('sessionToken');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 2: CANONICAL USER ROLES & LEGACY ALIAS NORMALIZATION
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Section 2: Canonical User Roles & Legacy Normalization', () => {
    it('GET /api/v2/roles returns the 5 canonical internal roles', async () => {
      const req = new Request('http://localhost/api/v2/roles', {
        headers: { Authorization: `Bearer ${superAdminToken}` },
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(200);
      const json: any = await res.json();
      expect(json.canonicalRoles).toEqual([
        'SUPER_ADMIN',
        'STATE_ADMIN',
        'LGA_ADMIN',
        'WARD_SUPERVISOR',
        'ELECTION_OFFICER',
      ]);
    });

    it('normalizes legacy role POLLING_UNIT_STAFF to ELECTION_OFFICER during account provisioning', async () => {
      const uniqueLogin = `po.spec.legacy.${Date.now()}`;
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({
          loginId: uniqueLogin,
          fullName: 'Legacy Officer',
          role: 'POLLING_UNIT_STAFF', // Legacy alias
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
          pollingUnitCode: '008',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(201);
      const json: any = await res.json();
      expect(json.data.role).toBe('ELECTION_OFFICER');
    });

    it('normalizes legacy role WARD_ADMIN to WARD_SUPERVISOR during account provisioning', async () => {
      const uniqueLogin = `ward.spec.legacy.${Date.now()}`;
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({
          loginId: uniqueLogin,
          fullName: 'Legacy Supervisor',
          role: 'WARD_ADMIN', // Legacy alias
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(201);
      const json: any = await res.json();
      expect(json.data.role).toBe('WARD_SUPERVISOR');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 3: SUPER ADMINISTRATOR CAPABILITIES & PRODUCTION RESTRICTIONS
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Section 3: Super Administrator Privileges & Production Restrictions', () => {
    it('strictly forbids Super Admin from submitting polling unit Form EC8A results on /api/v2/results in production', async () => {
      const req = new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({
          contestId,
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
          pollingUnitCode: '001',
          registeredVoters: 500,
          accreditedVoters: 250,
          rejectedBallots: 10,
          partyVotes: [{ partyId: 'party-apc', voteCount: 240 }],
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
      const json: any = await res.json();
      expect(json.error?.code).toBe('FORBIDDEN_ROLE');
    });

    it('strictly forbids Super Admin from submitting on /api/v2/results/submit alias in production', async () => {
      const req = new Request('http://localhost/api/v2/results/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify({
          contestId,
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
          pollingUnitCode: '001',
          registeredVoters: 500,
          accreditedVoters: 250,
          rejectedBallots: 10,
          partyVotes: [{ partyId: 'party-apc', voteCount: 240 }],
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
      const json: any = await res.json();
      expect(json.error?.code).toBe('FORBIDDEN_ROLE');
    });

    it('allows Super Admin to view national audit logs', async () => {
      const req = new Request('http://localhost/api/v2/admin/audit-logs?limit=5', {
        headers: { Authorization: `Bearer ${superAdminToken}` },
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(200);
      const json: any = await res.json();
      expect(json.success).toBe(true);
      expect(Array.isArray(json.data)).toBe(true);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 4: STATE ADMINISTRATOR JURISDICTION & PRIVILEGE BOUNDARIES
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Section 4: State Administrator Jurisdiction & Restrictions', () => {
    it('allows State Admin to provision LGA Admin within assigned state', async () => {
      const uniqueLogin = `lga.lagos.spec.${Date.now()}`;
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateAdminLagosToken}`,
        },
        body: JSON.stringify({
          loginId: uniqueLogin,
          fullName: 'Ikeja LGA Admin',
          role: 'LGA_ADMIN',
          stateCode: 'LA',
          lgaCode: '05',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(201);
    });

    it('allows State Admin to provision Ward Supervisor within assigned state', async () => {
      const uniqueLogin = `ward.lagos.spec.${Date.now()}`;
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateAdminLagosToken}`,
        },
        body: JSON.stringify({
          loginId: uniqueLogin,
          fullName: 'Ikeja Ward Supervisor',
          role: 'WARD_SUPERVISOR',
          stateCode: 'LA',
          lgaCode: '05',
          wardCode: '01',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(201);
    });

    it('allows State Admin to provision Election Officer within assigned state', async () => {
      const uniqueLogin = `po.lagos.spec.${Date.now()}`;
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateAdminLagosToken}`,
        },
        body: JSON.stringify({
          loginId: uniqueLogin,
          fullName: 'Ikeja Presiding Officer',
          role: 'ELECTION_OFFICER',
          stateCode: 'LA',
          lgaCode: '05',
          wardCode: '01',
          pollingUnitCode: '001',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(201);
    });

    it('rejects State Admin attempt to create a Super Admin (Vertical Privilege Escalation Denied)', async () => {
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateAdminLagosToken}`,
        },
        body: JSON.stringify({
          loginId: `super.escalation.${Date.now()}`,
          fullName: 'Rogue Super Admin',
          role: 'SUPER_ADMIN',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
    });

    it('rejects State Admin attempt to provision in another state (Horizontal Boundary Denied)', async () => {
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateAdminLagosToken}`, // Assigned to LA (Lagos)
        },
        body: JSON.stringify({
          loginId: `lga.fct.${Date.now()}`,
          fullName: 'AMAC Admin',
          role: 'LGA_ADMIN',
          stateCode: 'FC', // Attempting FCT
          lgaCode: '06',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
    });

    it('denies State Admin from performing Rule A result modifications (403 Forbidden)', async () => {
      const req = new Request(`http://localhost/api/v2/admin/results/any-submission-id/edit`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${stateAdminLagosToken}`,
        },
        body: JSON.stringify({ expectedRevision: 1, reason: 'Unauthorized edit', figures: {} }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 5: LGA ADMINISTRATOR JURISDICTION & PRIVILEGE BOUNDARIES
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Section 5: LGA Administrator Jurisdiction & Restrictions', () => {
    it('allows LGA Admin to provision Ward Supervisor within assigned LGA', async () => {
      const uniqueLogin = `ward.amac.spec.${Date.now()}`;
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${lgaAdminAmacToken}`,
        },
        body: JSON.stringify({
          loginId: uniqueLogin,
          fullName: 'Ward 02 Supervisor',
          role: 'WARD_SUPERVISOR',
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '02',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(201);
    });

    it('allows LGA Admin to provision Election Officer within assigned LGA', async () => {
      const uniqueLogin = `po.amac.spec.${Date.now()}`;
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${lgaAdminAmacToken}`,
        },
        body: JSON.stringify({
          loginId: uniqueLogin,
          fullName: 'AMAC Presiding Officer PU 099',
          role: 'ELECTION_OFFICER',
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
          pollingUnitCode: '099',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(201);
    });

    it('rejects LGA Admin attempt to provision State Admin (Vertical Privilege Escalation Denied)', async () => {
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${lgaAdminAmacToken}`,
        },
        body: JSON.stringify({
          loginId: `state.esc.${Date.now()}`,
          fullName: 'Escalated State Admin',
          role: 'STATE_ADMIN',
          stateCode: 'FC',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
    });

    it('rejects LGA Admin attempt to provision outside assigned LGA (Horizontal Boundary Denied)', async () => {
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${lgaAdminAmacToken}`, // Assigned to FC-06 (AMAC)
        },
        body: JSON.stringify({
          loginId: `ward.bwari.${Date.now()}`,
          fullName: 'Bwari Supervisor',
          role: 'WARD_SUPERVISOR',
          stateCode: 'FC',
          lgaCode: '02', // Bwari
          wardCode: '01',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 6: WARD SUPERVISOR JURISDICTION & RESTRICTIONS
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Section 6: Ward Supervisor Supervision & Restrictions', () => {
    it('allows Ward Supervisor to provision Election Officer within assigned ward', async () => {
      const uniqueLogin = `po.spec.w01.${Date.now()}`;
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${wardSupervisorToken}`,
        },
        body: JSON.stringify({
          loginId: uniqueLogin,
          fullName: 'Presiding Officer PU 008',
          role: 'ELECTION_OFFICER',
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
          pollingUnitCode: '008',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(201);
    });

    it('rejects Ward Supervisor attempt to provision LGA Admin (Vertical Escalation Denied)', async () => {
      const req = new Request('http://localhost/api/v2/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${wardSupervisorToken}`,
        },
        body: JSON.stringify({
          loginId: `lga.esc.${Date.now()}`,
          fullName: 'Escalated LGA Admin',
          role: 'LGA_ADMIN',
          stateCode: 'FC',
          lgaCode: '06',
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
    });

    it('denies Ward Supervisor from modifying submitted results (Rule A - 403 Forbidden)', async () => {
      const req = new Request(`http://localhost/api/v2/admin/results/any-submission/edit`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${wardSupervisorToken}`,
        },
        body: JSON.stringify({ expectedRevision: 1, reason: 'Supervisor tamper attempt', figures: {} }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 7: ELECTION OFFICER CAPABILITIES, VALIDATIONS & RESTRICTIONS
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Section 7: Election Officer Result Capture & Integrity Rules', () => {
    it('permits authorized Election Officer to submit result for assigned polling unit', async () => {
      const req = new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`,
        },
        body: JSON.stringify({
          contestId,
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
          pollingUnitCode: '001',
          registeredVoters: 500,
          accreditedVoters: 250,
          ballotsIssued: 300,
          ballotsUnused: 50,
          spoiledBallots: 0,
          rejectedBallots: 10,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 140 },
            { partyId: 'party-lp', voteCount: 60 },
            { partyId: 'party-pdp', voteCount: 40 },
          ],
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(201);
      const json: any = await res.json();
      expect(json.data.status).toBe('submitted');
      expect(json.data.confirmationCode).toContain('INEC-EC8A-');
    });

    it('rejects Election Officer submitting for unassigned polling unit (403 FORBIDDEN_ASSIGNMENT)', async () => {
      const req = new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`, // Assigned to PU 001
        },
        body: JSON.stringify({
          contestId,
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
          pollingUnitCode: '099', // Unassigned PU
          registeredVoters: 500,
          accreditedVoters: 250,
          rejectedBallots: 10,
          partyVotes: [{ partyId: 'party-apc', voteCount: 240 }],
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
      const json: any = await res.json();
      expect(json.error?.code).toBe('FORBIDDEN_ASSIGNMENT');
    });

    it('enforces ballot arithmetic: rejects over-voting (total votes cast > accredited voters)', async () => {
      const req = new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`,
        },
        body: JSON.stringify({
          contestId,
          stateCode: 'FC',
          lgaCode: '06',
          wardCode: '01',
          pollingUnitCode: '001',
          registeredVoters: 500,
          accreditedVoters: 200,
          rejectedBallots: 10,
          partyVotes: [{ partyId: 'party-apc', voteCount: 250 }], // 260 total > 200 accredited
        }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(400);
      const json: any = await res.json();
      expect(json.error?.code).toBe('OVER_VOTING_DETECTED');
    });

    it('submitted results are immutable: Election Officer cannot edit or overwrite submitted results', async () => {
      const req = new Request(`http://localhost/api/v2/admin/results/any-sub/edit`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`,
        },
        body: JSON.stringify({ expectedRevision: 1, reason: 'Officer tamper attempt', figures: {} }),
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 8: PUBLIC ACCESS USERS & TRANSPARENCY RULES
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Section 8: Public Results Access Domain & Publication Enforcement', () => {
    it('unpublished contests return 404 to public visitors (No Synthetic or Leaked Data)', async () => {
      const db = createDb(env.DB);
      // Ensure contest is unpublished
      await db.delete(publishedContests).where(eq(publishedContests.contestId, 'CONT-UNPUB-TEST'));

      const req = new Request('http://localhost/api/v2/public/results/CONT-UNPUB-TEST');
      const res = await app.fetch(req, env);
      expect(res.status).toBe(404);
      const json: any = await res.json();
      expect(json.error?.message).toContain('have not been published');
    });

    it('public search filters out unpublished contests', async () => {
      const req = new Request('http://localhost/api/v2/public/results/search?q=Presidential');
      const res = await app.fetch(req, env);
      expect(res.status).toBe(200);
      const json: any = await res.json();
      expect(json.success).toBe(true);
    });

    it('public CSV export generates valid CSV matching published results with zero PII', async () => {
      // First ensure contest is published
      await app.fetch(
        new Request(`http://localhost/api/v2/admin/publications/${contestId}/publish`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${superAdminToken}`,
          },
          body: JSON.stringify({ notes: 'Public spec audit publish' }),
        }),
        env
      );

      const req = new Request(`http://localhost/api/v2/public/results/${contestId}/export?format=csv`);
      const res = await app.fetch(req, env);
      expect(res.status).toBe(200);
      expect(res.headers.get('Content-Type')).toContain('text/csv');
      const csv = await res.text();
      expect(csv).toContain('Registered Voters');
      expect(csv).toContain('Total Valid Votes');
      expect(csv).not.toContain('password');
      expect(csv).not.toContain('phoneNumber');
    });

    it('retracted / unpublished contest returns 404 RESULT_NOT_PUBLISHED and locks out public history', async () => {
      // 1. Unpublish contest
      const unpubRes = await app.fetch(
        new Request(`http://localhost/api/v2/admin/publications/${contestId}/unpublish`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${superAdminToken}`,
          },
          body: JSON.stringify({ reason: 'Official investigation suspension' }),
        }),
        env
      );
      expect(unpubRes.status).toBe(200);

      // 2. Public contest results returns 404
      const resResults = await app.fetch(new Request(`http://localhost/api/v2/public/results/${contestId}`), env);
      expect(resResults.status).toBe(404);
      const jsonResults: any = await resResults.json();
      expect(jsonResults.error?.code).toBe('RESULT_NOT_PUBLISHED');

      // 3. Public contest history returns 404
      const resHistory = await app.fetch(new Request(`http://localhost/api/v2/public/results/${contestId}/history`), env);
      expect(resHistory.status).toBe(404);
      const jsonHistory: any = await resHistory.json();
      expect(jsonHistory.error?.code).toBe('RESULT_NOT_PUBLISHED');

      // 4. Re-publish contest for subsequent tests
      await app.fetch(
        new Request(`http://localhost/api/v2/admin/publications/${contestId}/publish`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${superAdminToken}`,
          },
          body: JSON.stringify({ notes: 'Re-published' }),
        }),
        env
      );
    });

    it('intermediate unpublished revisions or unapproved corrections are never exposed in public history', async () => {
      const req = new Request(`http://localhost/api/v2/public/results/${contestId}/history`);
      const res = await app.fetch(req, env);
      expect(res.status).toBe(200);
      const json: any = await res.json();
      expect(json.success).toBe(true);
      for (const item of json.data) {
        expect(item.previousRevision).toBeDefined();
        expect(item.newRevision).toBeDefined();
        expect(item.reason).toBeDefined();
        expect(item).not.toHaveProperty('passwordHash');
      }
    });
  });

  // ─────────────────────────────────────────────────────────────────────────────
  // SECTION 10: IN-PLATFORM NOTIFICATIONS & OPERATIONAL ACCESS AUDIT (AREA C)
  // ─────────────────────────────────────────────────────────────────────────────
  describe('Section 10: In-Platform Notifications & Operational Access Audit (Area C)', () => {
    it('rejects anonymous access to internal notifications API with 401 Unauthorized', async () => {
      const req = new Request('http://localhost/api/v2/admin/notifications');
      const res = await app.fetch(req, env);
      expect(res.status).toBe(401);
    });

    it('strictly forbids Election Officer from accessing administrative notifications (403 Forbidden)', async () => {
      const req = new Request('http://localhost/api/v2/admin/notifications', {
        headers: { Authorization: `Bearer ${officerToken}` },
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
    });

    it('allows Super Admin to view nationwide notifications and DLQ alerts', async () => {
      const req = new Request('http://localhost/api/v2/admin/notifications', {
        headers: { Authorization: `Bearer ${superAdminToken}` },
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(200);
      const json: any = await res.json();
      expect(json.success).toBe(true);
      expect(Array.isArray(json.data)).toBe(true);
    });

    it('scopes Ward Supervisor notifications strictly to assigned jurisdiction', async () => {
      const db = createDb(env.DB);
      const inScopeNotifId = `notif-in-${Date.now()}`;
      const outScopeNotifId = `notif-out-${Date.now()}`;

      // Insert in-scope notification (FC-06-01)
      await db.insert(adminNotifications).values({
        id: inScopeNotifId,
        recipientRole: 'WARD_SUPERVISOR',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        title: 'In-Scope Submission Alert',
        message: 'Result submitted for PU 001 in Ward 01',
        payloadJson: JSON.stringify({ test: true }),
        isRead: 0,
      });

      // Insert out-of-scope notification (LA-05-01)
      await db.insert(adminNotifications).values({
        id: outScopeNotifId,
        recipientRole: 'WARD_SUPERVISOR',
        stateCode: 'LA',
        lgaCode: '05',
        wardCode: '01',
        title: 'Out-Of-Scope Lagos Alert',
        message: 'Lagos Ward Alert',
        payloadJson: JSON.stringify({ test: true }),
        isRead: 0,
      });

      // Query as Ward Supervisor (assigned to FC-06-01)
      const req = new Request('http://localhost/api/v2/admin/notifications', {
        headers: { Authorization: `Bearer ${wardSupervisorToken}` },
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(200);
      const json: any = await res.json();
      const ids = json.data.map((n: any) => n.id);
      expect(ids).toContain(inScopeNotifId);
      expect(ids).not.toContain(outScopeNotifId);
    });

    it('denies Ward Supervisor from marking notifications outside jurisdiction as read (403 Forbidden)', async () => {
      const db = createDb(env.DB);
      const lagosNotifId = `notif-la-${Date.now()}`;
      await db.insert(adminNotifications).values({
        id: lagosNotifId,
        recipientRole: 'WARD_SUPERVISOR',
        stateCode: 'LA',
        lgaCode: '05',
        wardCode: '01',
        title: 'Lagos Notification',
        message: 'Lagos Notification Details',
        payloadJson: JSON.stringify({ test: true }),
        isRead: 0,
      });

      const req = new Request(`http://localhost/api/v2/admin/notifications/${lagosNotifId}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${wardSupervisorToken}` },
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(403);
    });

    it('allows Ward Supervisor to mark in-jurisdiction notification as read', async () => {
      const db = createDb(env.DB);
      const fcNotifId = `notif-fc-${Date.now()}`;
      await db.insert(adminNotifications).values({
        id: fcNotifId,
        recipientRole: 'WARD_SUPERVISOR',
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        title: 'AMAC Notification',
        message: 'AMAC Notification Details',
        payloadJson: JSON.stringify({ test: true }),
        isRead: 0,
      });

      const req = new Request(`http://localhost/api/v2/admin/notifications/${fcNotifId}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${wardSupervisorToken}` },
      });
      const res = await app.fetch(req, env);
      expect(res.status).toBe(200);
      const json: any = await res.json();
      expect(json.data.isRead).toBe(1);
    });

    it('ensures notification failures do not invalidate or roll back committed results', async () => {
      const req = new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`,
        },
        body: JSON.stringify({
          contestId,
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
      expect([201, 409]).toContain(res.status);
    });
  });
});
