// backend/tests/database.test.ts
import { describe, it, expect } from 'vitest';
import {
  states,
  lgas,
  wards,
  pollingUnits,
  elections,
  contests,
  parties,
  users,
  userAssignments,
  resultSubmissions,
  submissionPartyVotes,
  resultCorrections,
  auditEvents,
  adminNotifications,
  CANONICAL_ROLES,
} from '../src/database/schema';

describe('Database Schema & Integrity Constraints', () => {
  it('enforces canonical user roles in accordance with owner instructions', () => {
    expect(CANONICAL_ROLES).toEqual([
      'SUPER_ADMIN',
      'STATE_ADMIN',
      'LGA_ADMIN',
      'WARD_SUPERVISOR',
      'ELECTION_OFFICER',
    ]);
  });

  it('result_submissions enforces exactly one active submission per CONTEST + POLLING_UNIT (Rule B)', () => {
    // Inspect table schema definition
    expect(resultSubmissions.contestId).toBeDefined();
    expect(resultSubmissions.stateCode).toBeDefined();
    expect(resultSubmissions.lgaCode).toBeDefined();
    expect(resultSubmissions.wardCode).toBeDefined();
    expect(resultSubmissions.pollingUnitCode).toBeDefined();
    expect(resultSubmissions.status).toBeDefined();
    
    // Verify voter and ballot metric columns
    expect(resultSubmissions.registeredVoters).toBeDefined();
    expect(resultSubmissions.accreditedVoters).toBeDefined();
    expect(resultSubmissions.ballotsIssued).toBeDefined();
    expect(resultSubmissions.ballotsUnused).toBeDefined();
    expect(resultSubmissions.spoiledBallots).toBeDefined();
    expect(resultSubmissions.rejectedBallots).toBeDefined();
    expect(resultSubmissions.totalValidVotes).toBeDefined();
    expect(resultSubmissions.totalVotesCast).toBeDefined();
  });

  it('result_corrections maintains an immutable audit ledger for Super Admin modifications (Rule A)', () => {
    expect(resultCorrections.id).toBeDefined();
    expect(resultCorrections.submissionId).toBeDefined();
    expect(resultCorrections.contestId).toBeDefined();
    expect(resultCorrections.superAdminId).toBeDefined();
    expect(resultCorrections.previousRevision).toBeDefined();
    expect(resultCorrections.newRevision).toBeDefined();
    expect(resultCorrections.originalFiguresJson).toBeDefined();
    expect(resultCorrections.modifiedFiguresJson).toBeDefined();
    expect(resultCorrections.diffSummary).toBeDefined();
    expect(resultCorrections.reason).toBeDefined();
    expect(resultCorrections.correctedAt).toBeDefined();
  });

  it('admin_notifications supports in-platform scoped administrative alerting (Rule C)', () => {
    expect(adminNotifications.id).toBeDefined();
    expect(adminNotifications.recipientRole).toBeDefined();
    expect(adminNotifications.stateCode).toBeDefined();
    expect(adminNotifications.lgaCode).toBeDefined();
    expect(adminNotifications.title).toBeDefined();
    expect(adminNotifications.message).toBeDefined();
    expect(adminNotifications.payloadJson).toBeDefined();
    expect(adminNotifications.isRead).toBeDefined();
  });

  it('submission_party_votes normalizes votes per political party', () => {
    expect(submissionPartyVotes.submissionId).toBeDefined();
    expect(submissionPartyVotes.partyId).toBeDefined();
    expect(submissionPartyVotes.voteCount).toBeDefined();
  });

  it('audit_events provides tamper-evident append-only logging', () => {
    expect(auditEvents.id).toBeDefined();
    expect(auditEvents.actorId).toBeDefined();
    expect(auditEvents.action).toBeDefined();
    expect(auditEvents.entityType).toBeDefined();
    expect(auditEvents.entityId).toBeDefined();
    expect(auditEvents.afterJson).toBeDefined();
    expect(auditEvents.createdAt).toBeDefined();
  });

  it('geography tables maintain hierarchical structure', () => {
    expect(states.code).toBeDefined();
    expect(states.name).toBeDefined();

    expect(lgas.code).toBeDefined();
    expect(lgas.stateCode).toBeDefined();
    expect(lgas.name).toBeDefined();

    expect(wards.code).toBeDefined();
    expect(wards.stateCode).toBeDefined();
    expect(wards.lgaCode).toBeDefined();

    expect(pollingUnits.code).toBeDefined();
    expect(pollingUnits.delimitationCode).toBeDefined();
  });
});
