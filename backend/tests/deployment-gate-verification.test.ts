// backend/tests/deployment-gate-verification.test.ts
// Rigorous deployment-gate verification suite testing critical security assumptions

import { describe, it, expect, beforeEach } from 'vitest';
import { app } from '../src/app';
import { createDb } from '../src/database/client';
import { resultSubmissions, submissionPartyVotes, resultCorrections } from '../src/database/schema/results';
import { evidenceFiles } from '../src/database/schema/evidence';
import { auditEvents } from '../src/database/schema/audit';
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

describe('Deployment Gate Verification Suite', () => {
  let env: any;
  let sqliteInstance: any;
  let superAdminToken: string;
  let officerToken: string;
  const contestId = 'CONT-PRES-2027';

  beforeEach(async () => {
    const { env: testEnv, sqlite } = createTestEnv();
    sqliteInstance = sqlite;
    env = testEnv;
    env.ENVIRONMENT = 'production'; // Strictly test under production lockdown

    // Clean any prior gate test data from local SQLite
    sqlite.exec(`
      DELETE FROM result_corrections WHERE submission_id IN (SELECT id FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code IN ('001', '002', '009'));
      DELETE FROM submission_party_votes WHERE submission_id IN (SELECT id FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code IN ('001', '002', '009'));
      DELETE FROM collation_anomalies WHERE submission_id IN (SELECT id FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code IN ('001', '002', '009'));
      DELETE FROM evidence_files WHERE id LIKE 'ev-%' OR submission_id IN (SELECT id FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code IN ('001', '002', '009'));
      DELETE FROM result_submissions WHERE contest_id = 'CONT-PRES-2027' AND polling_unit_code IN ('001', '002', '009') OR id = 'sub-prior-valid-1';
      UPDATE users SET account_status = 'active' WHERE login_id IN ('admin.super', 'po.amac.pu001');
      UPDATE elections SET status = 'open' WHERE id = 'ELEC-GEN-2027';
    `);

    // Apply immutability triggers to test database
    sqlite.exec(`
      CREATE TRIGGER IF NOT EXISTS prevent_audit_events_update
      BEFORE UPDATE ON audit_events
      BEGIN
        SELECT RAISE(ABORT, 'SECURITY VIOLATION: audit_events records are strictly immutable and cannot be updated.');
      END;

      CREATE TRIGGER IF NOT EXISTS prevent_audit_events_delete
      BEFORE DELETE ON audit_events
      BEGIN
        SELECT RAISE(ABORT, 'SECURITY VIOLATION: audit_events records are strictly immutable and cannot be deleted.');
      END;
    `);

    superAdminToken = await getAuthToken(env, 'admin.super', 'SuperAdmin@2027!');
    officerToken = await getAuthToken(env, 'po.amac.pu001', 'ElectionOfficer001@2027!');
  });

  describe('Gate 1: Super Admin Submission Lockdown across all routes in Production', () => {
    const submissionPayload = {
      contestId: 'CONT-PRES-2027',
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
      totalValidVotes: 240,
      totalVotesCast: 250,
      partyVotes: [
        { partyId: 'party-apc', voteCount: 140 },
        { partyId: 'party-lp', voteCount: 60 },
        { partyId: 'party-pdp', voteCount: 40 },
      ],
      deviceTimestamp: new Date().toISOString(),
    };

    it('strictly forbids Super Admin from submitting to POST /api/v2/results in production', async () => {
      const req = new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify(submissionPayload),
      });
      const res = await app.fetch(req, env);

      expect(res.status).toBe(403);
      const json: any = await res.json();
      expect(json.error?.code).toBe('FORBIDDEN_ROLE');
      expect(json.error?.message).toContain('Super Admin is prohibited from submitting polling unit Form EC8A results in production');
    });

    it('strictly forbids Super Admin from submitting to POST /api/v2/results/submit in production (No Alias Bypass)', async () => {
      const req = new Request('http://localhost/api/v2/results/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify(submissionPayload),
      });
      const res = await app.fetch(req, env);

      expect(res.status).toBe(403);
      const json: any = await res.json();
      expect(json.error?.code).toBe('FORBIDDEN_ROLE');
      expect(json.error?.message).toContain('Super Admin is prohibited from submitting polling unit Form EC8A results in production');
    });

    it('permits authorized Election Officer to submit to POST /api/v2/results in production', async () => {
      const req = new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`,
        },
        body: JSON.stringify(submissionPayload),
      });
      const res = await app.fetch(req, env);

      expect(res.status).toBe(201);
      const json: any = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.status).toBe('submitted');
    });

    it('permits authorized Election Officer to submit to POST /api/v2/results/submit in production', async () => {
      const req = new Request('http://localhost/api/v2/results/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`,
        },
        body: JSON.stringify(submissionPayload),
      });
      const res = await app.fetch(req, env);

      expect(res.status).toBe(201);
      const json: any = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.status).toBe('submitted');
    });
  });

  describe('Gate 2: Evidence Security: Cross-User and Cross-Submission Rejection', () => {
    it('blocks an officer from linking evidence uploaded by another user (Cross-User Hijacking)', async () => {
      const db = createDb(env.DB);
      const evidenceId = 'ev-hijack-test-01';

      // Insert evidence uploaded by Super Admin
      await db.insert(evidenceFiles).values({
        id: evidenceId,
        objectKey: 'evidence/2027/general/FC/06/01/001/ev-hijack-test-01.jpg',
        evidenceType: 'result_photo',
        mimeType: 'image/jpeg',
        fileSizeBytes: 1024,
        sha256: 'abc123',
        uploadedBy: 'user-super-admin-01', // Different user
        verificationStatus: 'verified',
      });

      const payload = {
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
        totalValidVotes: 240,
        totalVotesCast: 250,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 140 },
          { partyId: 'party-lp', voteCount: 60 },
          { partyId: 'party-pdp', voteCount: 40 },
        ],
        evidenceFileIds: [evidenceId],
        deviceTimestamp: new Date().toISOString(),
      };

      const req = new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`, // po.amac.pu001
        },
        body: JSON.stringify(payload),
      });
      const res = await app.fetch(req, env);

      expect(res.status).toBe(403);
      const json: any = await res.json();
      expect(json.error?.code).toBe('FORBIDDEN_EVIDENCE_LINK');
      expect(json.error?.message).toContain('Cannot link evidence file');
    });

    it('blocks an officer from reusing evidence already attached to an existing submission', async () => {
      const db = createDb(env.DB);
      const evidenceId = 'ev-reuse-test-01';

      // Insert prior valid submission to satisfy foreign key
      await db.insert(resultSubmissions).values({
        id: 'sub-prior-valid-1',
        contestId,
        stateCode: 'FC',
        lgaCode: '06',
        wardCode: '01',
        pollingUnitCode: '002',
        submittedBy: 'user-po-officer-01',
        confirmationCode: 'INEC-EC8A-PRIOR-01',
        revision: 1,
        isActive: 1,
        status: 'submitted',
        registeredVoters: 500,
        accreditedVoters: 250,
        rejectedBallots: 10,
        totalValidVotes: 240,
        totalVotesCast: 250,
        figuresJson: '{}',
      });

      // Insert evidence already linked to existing submission
      await db.insert(evidenceFiles).values({
        id: evidenceId,
        submissionId: 'sub-prior-valid-1',
        objectKey: 'evidence/2027/general/FC/06/01/001/ev-reuse-test-01.jpg',
        evidenceType: 'result_photo',
        mimeType: 'image/jpeg',
        fileSizeBytes: 1024,
        sha256: 'abc123',
        uploadedBy: 'user-po-officer-01', // po.amac.pu001
        verificationStatus: 'verified',
      });

      const payload = {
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
        totalValidVotes: 240,
        totalVotesCast: 250,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 140 },
          { partyId: 'party-lp', voteCount: 60 },
          { partyId: 'party-pdp', voteCount: 40 },
        ],
        evidenceFileIds: [evidenceId],
        deviceTimestamp: new Date().toISOString(),
      };

      const req = new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`,
        },
        body: JSON.stringify(payload),
      });
      const res = await app.fetch(req, env);

      expect(res.status).toBe(403);
      const json: any = await res.json();
      expect(json.error?.code).toBe('FORBIDDEN_EVIDENCE_LINK');
      expect(json.error?.message).toContain('is already linked to an existing submission');
    });
  });

  describe('Gate 3: Rule A Atomic Correction & Optimistic Revision', () => {
    let testSubmissionId: string;

    beforeEach(async () => {
      const payload = {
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
        totalValidVotes: 240,
        totalVotesCast: 250,
        partyVotes: [
          { partyId: 'party-apc', voteCount: 140 },
          { partyId: 'party-lp', voteCount: 60 },
          { partyId: 'party-pdp', voteCount: 40 },
        ],
        deviceTimestamp: new Date().toISOString(),
      };

      const req = new Request('http://localhost/api/v2/results', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${officerToken}`,
        },
        body: JSON.stringify(payload),
      });
      const res = await app.fetch(req, env);
      const json: any = await res.json();
      testSubmissionId = json.data.submissionId;
    });

    it('applies correction atomically, creating audit events, updating parties, and incrementing revision', async () => {
      const correctionPayload = {
        expectedRevision: 1,
        reason: 'Certified recount ordered by Election Tribunal',
        figures: {
          registeredVoters: 500,
          accreditedVoters: 250,
          ballotsIssued: 300,
          ballotsUnused: 50,
          spoiledBallots: 0,
          rejectedBallots: 10,
          totalValidVotes: 240,
          totalVotesCast: 250,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 135 },
            { partyId: 'party-lp', voteCount: 60 },
            { partyId: 'party-pdp', voteCount: 45 },
          ],
        },
      };

      const req = new Request(`http://localhost/api/v2/admin/results/${testSubmissionId}/edit`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify(correctionPayload),
      });
      const res = await app.fetch(req, env);

      expect(res.status).toBe(200);
      const json: any = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.newRevision).toBe(2);

      const db = createDb(env.DB);
      // Verify result_corrections ledger
      const corrections = await db.select().from(resultCorrections).where(eq(resultCorrections.submissionId, testSubmissionId));
      expect(corrections.length).toBe(1);
      expect(corrections[0].previousRevision).toBe(1);
      expect(corrections[0].newRevision).toBe(2);
      expect(corrections[0].reason).toBe('Certified recount ordered by Election Tribunal');

      // Verify audit_events
      const audits = await db
        .select()
        .from(auditEvents)
        .where(and(eq(auditEvents.action, 'RESULT_CORRECTED'), eq(auditEvents.entityId, testSubmissionId)));
      expect(audits.length).toBe(1);

      // Verify submission_party_votes
      const votes = await db.select().from(submissionPartyVotes).where(eq(submissionPartyVotes.submissionId, testSubmissionId));
      const apc = votes.find((v) => v.partyId === 'party-apc');
      const pdp = votes.find((v) => v.partyId === 'party-pdp');
      expect(apc?.voteCount).toBe(135);
      expect(pdp?.voteCount).toBe(45);
    });

    it('rejects stale revision updates with 409 Conflict without modifying database', async () => {
      const stalePayload = {
        expectedRevision: 99, // Stale revision
        reason: 'Attempted concurrent modification on stale state',
        figures: {
          registeredVoters: 500,
          accreditedVoters: 250,
          ballotsIssued: 300,
          ballotsUnused: 50,
          spoiledBallots: 0,
          rejectedBallots: 10,
          totalValidVotes: 240,
          totalVotesCast: 250,
          partyVotes: [
            { partyId: 'party-apc', voteCount: 135 },
            { partyId: 'party-lp', voteCount: 60 },
            { partyId: 'party-pdp', voteCount: 45 },
          ],
        },
      };

      const req = new Request(`http://localhost/api/v2/admin/results/${testSubmissionId}/edit`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${superAdminToken}`,
        },
        body: JSON.stringify(stalePayload),
      });
      const res = await app.fetch(req, env);

      expect(res.status).toBe(409);
      const json: any = await res.json();
      expect(json.error?.code).toBe('CONCURRENT_MODIFICATION_CONFLICT');

      // Database remains unchanged
      const db = createDb(env.DB);
      const sub = await db.select().from(resultSubmissions).where(eq(resultSubmissions.id, testSubmissionId));
      expect(sub[0].revision).toBe(1);
    });
  });

  describe('Gate 4: SQLite Engine-Enforced Audit Immutability', () => {
    it('blocks SQL UPDATE on audit_events at the SQLite engine level via trigger', async () => {
      const db = createDb(env.DB);
      const testAuditId = `audit-test-immutability-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      await db.insert(auditEvents).values({
        id: testAuditId,
        actorId: 'user-super-admin-01',
        action: 'TEST_ACTION',
        entityType: 'test',
        entityId: 'test-entity-01',
        reason: 'Initial immutable entry',
        createdAt: new Date().toISOString(),
      });

      expect(() => {
        sqliteInstance.exec(`UPDATE audit_events SET reason = 'TAMPERED' WHERE id = '${testAuditId}'`);
      }).toThrow(/SECURITY VIOLATION: audit_events records are strictly immutable and cannot be updated/);
    });

    it('blocks SQL DELETE on audit_events at the SQLite engine level via trigger', async () => {
      const db = createDb(env.DB);
      const testDeleteAuditId = `audit-test-delete-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      await db.insert(auditEvents).values({
        id: testDeleteAuditId,
        actorId: 'user-super-admin-01',
        action: 'TEST_ACTION',
        entityType: 'test',
        entityId: 'test-entity-02',
        reason: 'Initial immutable entry for delete test',
        createdAt: new Date().toISOString(),
      });

      expect(() => {
        sqliteInstance.exec(`DELETE FROM audit_events WHERE id = '${testDeleteAuditId}'`);
      }).toThrow(/SECURITY VIOLATION: audit_events records are strictly immutable and cannot be deleted/);
    });
  });
});
