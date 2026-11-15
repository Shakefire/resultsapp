// backend/src/features/results/router.ts
// Official Result Capture, Ballot Validation, Submission Integrity, Receipts & Super Admin Corrections

import { Hono } from 'hono';
import { eq, and, desc, sql, inArray } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import {
  requireSuperAdmin,
  enforceResultModificationRuleA,
  isSuperAdmin,
  hasGeographicAuthority,
} from '../../middleware/rbac';
import {
  resultSubmissions,
  submissionPartyVotes,
  resultCorrections,
} from '../../database/schema/results';
import { contests, elections, parties } from '../../database/schema/elections';
import { evidenceFiles } from '../../database/schema/evidence';
import { auditEvents, adminNotifications, idempotencyKeys } from '../../database/schema/audit';
import { pollingUnits } from '../../database/schema/geography';
import { CollationService } from '../collation/service';
import { PublicationService } from '../publication/service';

export const resultsRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// Enforce authentication across all results routes
resultsRouter.use('*', authMiddleware);

/**
 * Generates an INEC official format confirmation receipt code
 * e.g., "INEC-EC8A-8F2B7D9E-4392"
 */
function generateConfirmationCode(): string {
  const hexPart = crypto.randomUUID().substring(0, 8).toUpperCase();
  const digitPart = Math.floor(1000 + Math.random() * 9000);
  return `INEC-EC8A-${hexPart}-${digitPart}`;
}

/**
 * POST /api/v2/results
 * Official Result Submission by authorized Election Officers
 */
resultsRouter.post('/', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const authService = c.get('authService');
  const db = createDb(c.env.DB);

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_JSON', message: 'Malformed JSON payload.' } },
      400
    );
  }

  const {
    contestId,
    stateCode: rawState,
    lgaCode: rawLga,
    wardCode: rawWard,
    pollingUnitCode: rawPu,
    registeredVoters,
    accreditedVoters,
    ballotsIssued,
    ballotsUnused,
    spoiledBallots,
    rejectedBallots,
    partyVotes,
    evidenceFileIds,
  } = body;

  const idempotencyKey = c.req.header('Idempotency-Key') || body.idempotencyKey;

  // 1. Validate required fields
  if (
    !contestId ||
    !rawState ||
    !rawLga ||
    !rawWard ||
    !rawPu ||
    registeredVoters === undefined ||
    accreditedVoters === undefined ||
    rejectedBallots === undefined ||
    !Array.isArray(partyVotes)
  ) {
    return c.json(
      {
        success: false,
        error: {
          code: 'MISSING_REQUIRED_FIELDS',
          message:
            'contestId, stateCode, lgaCode, wardCode, pollingUnitCode, registeredVoters, accreditedVoters, rejectedBallots, and partyVotes are required.',
        },
      },
      400
    );
  }

  const stateCode = String(rawState).trim().toUpperCase();
  const lgaCode = String(rawLga).trim().padStart(2, '0');
  const wardCode = String(rawWard).trim().padStart(2, '0');
  const pollingUnitCode = String(rawPu).trim().padStart(3, '0');

  // 2. Verify Contest & Election Lifecycle Status
  const [contest] = await db.select().from(contests).where(eq(contests.id, contestId)).limit(1);
  if (!contest) {
    return c.json(
      { success: false, error: { code: 'CONTEST_NOT_FOUND', message: `Contest '${contestId}' not found.` } },
      404
    );
  }

  const [election] = await db
    .select()
    .from(elections)
    .where(eq(elections.id, contest.electionId))
    .limit(1);

  if (!election || election.status !== 'open') {
    return c.json(
      {
        success: false,
        error: {
          code: 'ELECTION_NOT_OPEN',
          message: `Cannot submit results for contest '${contest.name}' because election '${contest.electionId}' is not currently open (status: ${election?.status || 'unknown'}).`,
        },
      },
      400
    );
  }

  // 3. Geographic & Election-Specific Assignment Authorization Check
  // Election Officer must have active assignment for this polling unit and election.
  // Super Admin is permitted for system testing.
  if (!isSuperAdmin(callerAssignments)) {
    const isAssigned = callerAssignments.some((a) => {
      if (!a.isActive) return false;
      if (a.role !== 'ELECTION_OFFICER') return false;
      if (a.electionId && a.electionId !== contest.electionId) return false;
      return (
        a.stateCode === stateCode &&
        a.lgaCode === lgaCode &&
        a.wardCode === wardCode &&
        a.pollingUnitCode === pollingUnitCode
      );
    });

    if (!isAssigned) {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_ASSIGNMENT',
            message: `Election Officer '${caller.loginId}' is not assigned to Polling Unit ${stateCode}-${lgaCode}-${wardCode}-${pollingUnitCode}.`,
          },
        },
        403
      );
    }
  }

  // 4. Verify Contest Geographic Jurisdiction covers this Polling Unit
  if (contest.geographicScope === 'state' && contest.stateCode !== stateCode) {
    return c.json(
      {
        success: false,
        error: {
          code: 'INVALID_JURISDICTION',
          message: `Contest '${contest.name}' is scoped to State '${contest.stateCode}', but PU is in State '${stateCode}'.`,
        },
      },
      400
    );
  } else if (
    contest.geographicScope === 'lga' &&
    (contest.stateCode !== stateCode || contest.lgaCode !== lgaCode)
  ) {
    return c.json(
      {
        success: false,
        error: {
          code: 'INVALID_JURISDICTION',
          message: `Contest '${contest.name}' is scoped to LGA '${contest.stateCode}-${contest.lgaCode}', but PU is in LGA '${stateCode}-${lgaCode}'.`,
        },
      },
      400
    );
  } else if (
    contest.geographicScope === 'ward' &&
    (contest.stateCode !== stateCode || contest.lgaCode !== lgaCode || contest.wardCode !== wardCode)
  ) {
    return c.json(
      {
        success: false,
        error: {
          code: 'INVALID_JURISDICTION',
          message: `Contest '${contest.name}' is scoped to Ward '${contest.stateCode}-${contest.lgaCode}-${contest.wardCode}'.`,
        },
      },
      400
    );
  }

  // 5. Vote Arithmetic Validation
  const regVoters = Number(registeredVoters);
  const accVoters = Number(accreditedVoters);
  const rejBallots = Number(rejectedBallots);

  if (regVoters < 0 || accVoters < 0 || rejBallots < 0) {
    return c.json(
      {
        success: false,
        error: { code: 'INVALID_VOTE_ARITHMETIC', message: 'Voter and ballot counts cannot be negative.' },
      },
      400
    );
  }

  // Rule: Accredited voters cannot exceed registered voters (if registered voters > 0)
  if (regVoters > 0 && accVoters > regVoters) {
    return c.json(
      {
        success: false,
        error: {
          code: 'INVALID_VOTE_ARITHMETIC',
          message: `Accredited voters (${accVoters}) cannot exceed registered voters (${regVoters}).`,
        },
      },
      400
    );
  }

  // Calculate total valid votes
  let totalValidVotes = 0;
  for (const pv of partyVotes) {
    const vc = Number(pv.voteCount);
    if (isNaN(vc) || vc < 0 || !Number.isInteger(vc)) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_VOTE_ARITHMETIC',
            message: `Vote count for party '${pv.partyId}' must be a non-negative integer.`,
          },
        },
        400
      );
    }
    totalValidVotes += vc;
  }

  const totalVotesCast = totalValidVotes + rejBallots;

  // Rule: Over-voting validation (total votes cast cannot exceed accredited voters)
  if (totalVotesCast > accVoters) {
    return c.json(
      {
        success: false,
        error: {
          code: 'OVER_VOTING_DETECTED',
          message: `Over-voting detected: total votes cast (${totalVotesCast}) exceeds accredited voters (${accVoters}).`,
        },
      },
      400
    );
  }

  // 6. Evidence File Integrity Verification
  if (Array.isArray(evidenceFileIds) && evidenceFileIds.length > 0) {
    const existingEv = await db
      .select()
      .from(evidenceFiles)
      .where(inArray(evidenceFiles.id, evidenceFileIds));
    if (existingEv.length !== evidenceFileIds.length) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_EVIDENCE_FILES',
            message: 'One or more attached evidence file IDs could not be found or verified.',
          },
        },
        400
      );
    }
  }

  // 7. Idempotency Key Handling
  if (idempotencyKey) {
    const [existingKey] = await db
      .select()
      .from(idempotencyKeys)
      .where(
        and(
          eq(idempotencyKeys.actorId, caller.id),
          eq(idempotencyKeys.operation, 'RESULT_SUBMIT'),
          eq(idempotencyKeys.idempotencyKey, idempotencyKey)
        )
      )
      .limit(1);

    if (existingKey && existingKey.responseJson) {
      const cached = JSON.parse(existingKey.responseJson);
      return c.json(cached, (existingKey.responseStatus as any) || 200);
    }
  }

  // 7. Check for existing active submission (Uniqueness Enforcement & Idempotent Retry)
  const existingSubmission = await db
    .select()
    .from(resultSubmissions)
    .where(
      and(
        eq(resultSubmissions.contestId, contestId),
        eq(resultSubmissions.stateCode, stateCode),
        eq(resultSubmissions.lgaCode, lgaCode),
        eq(resultSubmissions.wardCode, wardCode),
        eq(resultSubmissions.pollingUnitCode, pollingUnitCode),
        eq(resultSubmissions.isActive, 1)
      )
    )
    .limit(1);

  if (existingSubmission.length > 0) {
    const sub = existingSubmission[0];
    // Idempotent retry detection: If submitted by same user with same accredited & total valid votes
    if (
      sub.submittedBy === caller.id &&
      sub.accreditedVoters === accVoters &&
      sub.totalValidVotes === totalValidVotes &&
      sub.rejectedBallots === rejBallots
    ) {
      return c.json(
        {
          success: true,
          message: 'Idempotent retry: Existing submission acknowledged.',
          data: {
            submissionId: sub.id,
            confirmationCode: sub.confirmationCode,
            revision: sub.revision,
            status: sub.status,
            serverTimestamp: sub.serverTimestamp,
            delimitationCode: `${stateCode}-${lgaCode}-${wardCode}-${pollingUnitCode}`,
            totalValidVotes: sub.totalValidVotes,
            totalVotesCast: sub.totalVotesCast,
          },
        },
        200
      );
    }

    // Duplicate submission attempt (different figures or unauthorized duplicate)
    return c.json(
      {
        success: false,
        error: {
          code: 'CONFLICT_SUBMISSION_EXISTS',
          message: `A result has already been submitted for Contest '${contestId}' at Polling Unit ${stateCode}-${lgaCode}-${wardCode}-${pollingUnitCode} (Confirmation: ${sub.confirmationCode}). Only Super Admin may modify submitted results.`,
        },
      },
      409
    );
  }

  // 8. Generate Submission Identifiers & Snapshot
  const submissionId = `sub-${crypto.randomUUID()}`;
  const confirmationCode = generateConfirmationCode();
  const now = new Date().toISOString();
  const delimitationCode = `${stateCode}-${lgaCode}-${wardCode}-${pollingUnitCode}`;

  const figuresSnapshot = {
    registeredVoters: regVoters,
    accreditedVoters: accVoters,
    ballotsIssued: ballotsIssued !== undefined ? Number(ballotsIssued) : null,
    ballotsUnused: ballotsUnused !== undefined ? Number(ballotsUnused) : null,
    spoiledBallots: spoiledBallots !== undefined ? Number(spoiledBallots) : null,
    rejectedBallots: rejBallots,
    totalValidVotes,
    totalVotesCast,
    partyVotes,
  };
  const figuresJson = JSON.stringify(figuresSnapshot);

  // 9. Atomic Transactional Commit (D1 Batch)
  try {
    const batchOperations: any[] = [
      db.insert(resultSubmissions).values({
        id: submissionId,
        contestId,
        stateCode,
        lgaCode,
        wardCode,
        pollingUnitCode,
        submittedBy: caller.id,
        confirmationCode,
        revision: 1,
        isActive: 1,
        status: 'submitted',
        registeredVoters: regVoters,
        accreditedVoters: accVoters,
        ballotsIssued: ballotsIssued !== undefined ? Number(ballotsIssued) : null,
        ballotsUnused: ballotsUnused !== undefined ? Number(ballotsUnused) : null,
        spoiledBallots: spoiledBallots !== undefined ? Number(spoiledBallots) : null,
        rejectedBallots: rejBallots,
        totalValidVotes,
        totalVotesCast,
        figuresJson,
        serverTimestamp: now,
        createdAt: now,
        updatedAt: now,
      }),
      ...partyVotes.map((pv) =>
        db.insert(submissionPartyVotes).values({
          id: crypto.randomUUID(),
          submissionId,
          partyId: pv.partyId,
          candidateId: pv.candidateId || null,
          voteCount: Number(pv.voteCount),
          createdAt: now,
        })
      ),
      ...(Array.isArray(evidenceFileIds)
        ? evidenceFileIds.map((evId) =>
            db.update(evidenceFiles).set({ submissionId, contestId }).where(eq(evidenceFiles.id, evId))
          )
        : []),
      db.insert(auditEvents).values({
        id: crypto.randomUUID(),
        actorId: caller.id,
        action: 'RESULT_SUBMITTED',
        entityType: 'result_submission',
        entityId: submissionId,
        reason: `Official result submitted for contest ${contestId} at PU ${delimitationCode}`,
        afterJson: figuresJson,
        timestamp: now,
      }),
    ];

    if (idempotencyKey) {
      const responsePayload = {
        success: true,
        data: {
          submissionId,
          confirmationCode,
          revision: 1,
          status: 'submitted',
          serverTimestamp: now,
          delimitationCode,
          totalValidVotes,
          totalVotesCast,
        },
      };
      batchOperations.push(
        db
          .insert(idempotencyKeys)
          .values({
            actorId: caller.id,
            operation: 'RESULT_SUBMIT',
            idempotencyKey,
            requestHash: 'hash',
            responseStatus: 201,
            responseJson: JSON.stringify(responsePayload),
            createdAt: now,
            expiresAt: new Date(Date.now() + 86400000).toISOString(),
          })
          .onConflictDoUpdate({
            target: [idempotencyKeys.actorId, idempotencyKeys.operation, idempotencyKeys.idempotencyKey],
            set: {
              responseJson: JSON.stringify(responsePayload),
            },
          })
      );
    }

    await db.batch(batchOperations as any);
  } catch (dbErr: any) {
    if (dbErr.message?.includes('UNIQUE') || dbErr.message?.includes('uq_active_pu_contest_submission')) {
      return c.json(
        {
          success: false,
          error: {
            code: 'CONFLICT_SUBMISSION_EXISTS',
            message: `A result has already been submitted for this contest and polling unit.`,
          },
        },
        409
      );
    }
    throw dbErr;
  }

  // 9.1 Automatic Deterministic Collation Recalculation (Phase 6)
  try {
    const collationService = new CollationService(db);
    await collationService.recalculateContestAggregates(contestId, {
      triggerReason: 'RESULT_SUBMISSION',
      stateCode,
      lgaCode,
      wardCode,
    });
  } catch (collationErr: any) {
    console.warn('[Collation Warning] Collation recalculation failed, result commit preserved:', collationErr.message);
  }

  // 10. Resilient Administrative Notification Dispatch
  // Failures in notification delivery MUST NOT roll back or invalidate the committed result
  try {
    // 10.1 Internal notification ledger
    await db.insert(adminNotifications).values({
      id: crypto.randomUUID(),
      recipientRole: 'WARD_SUPERVISOR',
      stateCode,
      lgaCode,
      wardCode,
      submissionId,
      contestId,
      notificationType: 'RESULT_SUBMITTED',
      title: `Result Submitted: PU ${pollingUnitCode}`,
      message: `Official EC8A result submitted for contest ${contest.name} at station ${delimitationCode}. Confirmation: ${confirmationCode}`,
      payloadJson: JSON.stringify({ submissionId, confirmationCode, contestId, delimitationCode }),
      isRead: 0,
      createdAt: now,
    });

    // 10.2 Collation Alerts Queue Dispatch
    if (c.env.COLLATION_ALERTS_QUEUE && typeof c.env.COLLATION_ALERTS_QUEUE.send === 'function') {
      await c.env.COLLATION_ALERTS_QUEUE.send({
        type: 'RESULT_SUBMITTED',
        submissionId,
        contestId,
        delimitationCode,
        stateCode,
        lgaCode,
        wardCode,
        pollingUnitCode,
        totalVotesCast,
        totalValidVotes,
        submittedBy: caller.loginId,
        timestamp: now,
      });
    }
  } catch (notifyErr: any) {
    console.warn('[Notification Warning] Queue alert dispatch failed, but result commit is preserved:', notifyErr.message);
  }

  return c.json(
    {
      success: true,
      message: 'Official polling unit election result successfully submitted.',
      data: {
        submissionId,
        confirmationCode,
        revision: 1,
        status: 'submitted',
        serverTimestamp: now,
        delimitationCode,
        totalValidVotes,
        totalVotesCast,
      },
    },
    201
  );
});

/**
 * GET /api/v2/results
 * Lists results scoped to caller's active role & territory
 */
resultsRouter.get('/', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);

  const contestId = c.req.query('contestId')?.trim();
  const stateCode = c.req.query('stateCode')?.trim().toUpperCase();
  const lgaCode = c.req.query('lgaCode')?.trim();
  const wardCode = c.req.query('wardCode')?.trim();
  const pollingUnitCode = c.req.query('pollingUnitCode')?.trim();
  const limit = Math.min(Number(c.req.query('limit')) || 50, 200);
  const offset = Number(c.req.query('offset')) || 0;

  // Enforce territorial restrictions based on role
  const isSuper = isSuperAdmin(callerAssignments);
  const stateAdmin = callerAssignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
  const lgaAdmin = callerAssignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
  const wardSup = callerAssignments.find((a) => a.isActive && a.role === 'WARD_SUPERVISOR');
  const poOfficer = callerAssignments.find((a) => a.isActive && a.role === 'ELECTION_OFFICER');

  const conditions = [eq(resultSubmissions.isActive, 1)];

  if (!isSuper) {
    if (stateAdmin) {
      if (stateCode && stateCode !== stateAdmin.stateCode) {
        return c.json({ success: false, error: { code: 'FORBIDDEN', message: 'Outside assigned state.' } }, 403);
      }
      conditions.push(eq(resultSubmissions.stateCode, stateAdmin.stateCode!));
    } else if (lgaAdmin) {
      conditions.push(
        and(
          eq(resultSubmissions.stateCode, lgaAdmin.stateCode!),
          eq(resultSubmissions.lgaCode, lgaAdmin.lgaCode!)
        )!
      );
    } else if (wardSup) {
      conditions.push(
        and(
          eq(resultSubmissions.stateCode, wardSup.stateCode!),
          eq(resultSubmissions.lgaCode, wardSup.lgaCode!),
          eq(resultSubmissions.wardCode, wardSup.wardCode!)
        )!
      );
    } else if (poOfficer) {
      // Election Officer can only view submissions from own station or submitted by self
      conditions.push(
        and(
          eq(resultSubmissions.stateCode, poOfficer.stateCode!),
          eq(resultSubmissions.lgaCode, poOfficer.lgaCode!),
          eq(resultSubmissions.wardCode, poOfficer.wardCode!),
          eq(resultSubmissions.pollingUnitCode, poOfficer.pollingUnitCode!)
        )!
      );
    }
  } else {
    if (stateCode) conditions.push(eq(resultSubmissions.stateCode, stateCode));
    if (lgaCode) conditions.push(eq(resultSubmissions.lgaCode, lgaCode));
    if (wardCode) conditions.push(eq(resultSubmissions.wardCode, wardCode));
    if (pollingUnitCode) conditions.push(eq(resultSubmissions.pollingUnitCode, pollingUnitCode));
  }

  if (contestId) conditions.push(eq(resultSubmissions.contestId, contestId));

  const submissions = await db
    .select()
    .from(resultSubmissions)
    .where(and(...conditions))
    .orderBy(desc(resultSubmissions.serverTimestamp))
    .limit(limit)
    .offset(offset);

  const [countResult] = await db
    .select({ c: sql<number>`count(*)` })
    .from(resultSubmissions)
    .where(and(...conditions));

  return c.json({
    success: true,
    total: countResult?.c || 0,
    count: submissions.length,
    limit,
    offset,
    data: submissions,
  });
});

/**
 * GET /api/v2/results/my-submissions
 * Returns submissions submitted by the caller (for Election Officer submission history & receipts)
 */
resultsRouter.get('/my-submissions', async (c) => {
  const caller = c.get('user');
  const db = createDb(c.env.DB);

  const mySubmissions = await db
    .select()
    .from(resultSubmissions)
    .where(eq(resultSubmissions.submittedBy, caller.id))
    .orderBy(desc(resultSubmissions.serverTimestamp));

  // Also collect associated evidence files for each submission
  const subIds = mySubmissions.map((s) => s.id);
  let evidenceMap = new Map<string, any[]>();

  if (subIds.length > 0) {
    const evRows = await db
      .select()
      .from(evidenceFiles)
      .where(inArray(evidenceFiles.submissionId, subIds));

    for (const ev of evRows) {
      if (ev.submissionId) {
        if (!evidenceMap.has(ev.submissionId)) {
          evidenceMap.set(ev.submissionId, []);
        }
        evidenceMap.get(ev.submissionId)!.push(ev);
      }
    }
  }

  const data = mySubmissions.map((sub) => ({
    ...sub,
    delimitationCode: `${sub.stateCode}-${sub.lgaCode}-${sub.wardCode}-${sub.pollingUnitCode}`,
    evidence: evidenceMap.get(sub.id) || [],
  }));

  return c.json({
    success: true,
    count: data.length,
    data,
  });
});

/**
 * GET /api/v2/results/:id
 * Retrieves single result submission details, party votes, evidence, and correction history
 */
resultsRouter.get('/:id', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);
  const submissionId = c.req.param('id');

  const [submission] = await db
    .select()
    .from(resultSubmissions)
    .where(eq(resultSubmissions.id, submissionId))
    .limit(1);

  if (!submission) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Submission '${submissionId}' not found.` } },
      404
    );
  }

  // Authorization check: Caller must have territorial jurisdiction over the submission's PU
  if (
    !isSuperAdmin(callerAssignments) &&
    submission.submittedBy !== caller.id &&
    !hasGeographicAuthority(callerAssignments, {
      stateCode: submission.stateCode,
      lgaCode: submission.lgaCode,
      wardCode: submission.wardCode,
      pollingUnitCode: submission.pollingUnitCode,
    })
  ) {
    return c.json(
      { success: false, error: { code: 'FORBIDDEN', message: 'Unauthorized to view this submission.' } },
      403
    );
  }

  // Party breakdown
  const partyVotesList = await db
    .select({
      partyId: submissionPartyVotes.partyId,
      candidateId: submissionPartyVotes.candidateId,
      voteCount: submissionPartyVotes.voteCount,
      partyCode: parties.code,
      partyName: parties.name,
    })
    .from(submissionPartyVotes)
    .leftJoin(parties, eq(submissionPartyVotes.partyId, parties.id))
    .where(eq(submissionPartyVotes.submissionId, submissionId));

  // Attached evidence files
  const evidenceList = await db
    .select()
    .from(evidenceFiles)
    .where(eq(evidenceFiles.submissionId, submissionId));

  // Corrections history if revised
  const correctionsList = await db
    .select()
    .from(resultCorrections)
    .where(eq(resultCorrections.submissionId, submissionId))
    .orderBy(desc(resultCorrections.correctedAt));

  return c.json({
    success: true,
    data: {
      ...submission,
      delimitationCode: `${submission.stateCode}-${submission.lgaCode}-${submission.wardCode}-${submission.pollingUnitCode}`,
      partyVotes: partyVotesList,
      evidence: evidenceList,
      corrections: correctionsList,
    },
  });
});

/**
 * POST /api/v2/results/:id/correct
 * Authoritative Business Rule A Enforcement Endpoint:
 * ONLY SUPER_ADMIN is authorized to edit or correct an already submitted result.
 * All lower roles receive strict 403 FORBIDDEN_RESULT_MODIFICATION.
 */
resultsRouter.post('/:id/correct', enforceResultModificationRuleA, async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const db = createDb(c.env.DB);
  const submissionId = c.req.param('id');

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_JSON', message: 'Malformed JSON payload.' } },
      400
    );
  }

  const { reason, incidentReference, figures } = body;

  if (!reason || typeof reason !== 'string' || reason.trim().length === 0) {
    return c.json(
      {
        success: false,
        error: { code: 'REASON_REQUIRED', message: 'Super Admin correction requires a documented reason.' },
      },
      400
    );
  }

  if (!figures || typeof figures !== 'object') {
    return c.json(
      { success: false, error: { code: 'FIGURES_REQUIRED', message: 'Corrected figures object is required.' } },
      400
    );
  }

  const [current] = await db
    .select()
    .from(resultSubmissions)
    .where(eq(resultSubmissions.id, submissionId))
    .limit(1);

  if (!current) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Submission '${submissionId}' not found.` } },
      404
    );
  }

  // Validate arithmetic on new figures
  const newReg = figures.registeredVoters !== undefined ? Number(figures.registeredVoters) : current.registeredVoters;
  const newAcc = figures.accreditedVoters !== undefined ? Number(figures.accreditedVoters) : current.accreditedVoters;
  const newRej = figures.rejectedBallots !== undefined ? Number(figures.rejectedBallots) : current.rejectedBallots;

  let newValid = 0;
  if (Array.isArray(figures.partyVotes)) {
    for (const pv of figures.partyVotes) {
      newValid += Number(pv.voteCount || 0);
    }
  } else {
    newValid = current.totalValidVotes;
  }

  const newTotalCast = newValid + newRej;

  if (newTotalCast > newAcc) {
    return c.json(
      {
        success: false,
        error: {
          code: 'OVER_VOTING_DETECTED',
          message: `Corrected figures over-voting: total votes cast (${newTotalCast}) exceeds accredited voters (${newAcc}).`,
        },
      },
      400
    );
  }

  const previousRevision = current.revision;
  const newRevision = current.revision + 1;
  const now = new Date().toISOString();

  // Optimistic Concurrency Control Check: client can specify expectedRevision
  if (body.expectedRevision !== undefined && Number(body.expectedRevision) !== previousRevision) {
    return c.json(
      {
        success: false,
        error: {
          code: 'CONCURRENT_MODIFICATION_CONFLICT',
          message: `Conflict: Expected revision ${body.expectedRevision}, but current revision is ${previousRevision}. Another administrator may have updated this result.`,
        },
      },
      409
    );
  }

  const originalFiguresJson = current.figuresJson;
  const modifiedFiguresJson = JSON.stringify({
    registeredVoters: newReg,
    accreditedVoters: newAcc,
    ballotsIssued: figures.ballotsIssued ?? current.ballotsIssued,
    ballotsUnused: figures.ballotsUnused ?? current.ballotsUnused,
    spoiledBallots: figures.spoiledBallots ?? current.spoiledBallots,
    rejectedBallots: newRej,
    totalValidVotes: newValid,
    totalVotesCast: newTotalCast,
    partyVotes: figures.partyVotes ?? [],
  });

  const diffSummary = `Revision ${previousRevision} -> ${newRevision}: Valid votes ${current.totalValidVotes} -> ${newValid}; Total cast ${current.totalVotesCast} -> ${newTotalCast}; Accredited ${current.accreditedVoters} -> ${newAcc}`;

  const correctionId = crypto.randomUUID();

  // Atomic Transactional Correction Batch
  const correctionBatch: any[] = [
    // 1. Insert into result_corrections ledger
    db.insert(resultCorrections).values({
      id: correctionId,
      submissionId,
      contestId: current.contestId,
      superAdminId: caller.id,
      previousRevision,
      newRevision,
      originalFiguresJson,
      modifiedFiguresJson,
      diffSummary,
      reason: reason.trim(),
      incidentReference: incidentReference?.trim() || null,
      correctedAt: now,
    }),
    // 2. Update result_submissions with optimistic concurrency lock on previousRevision
    db
      .update(resultSubmissions)
      .set({
        revision: newRevision,
        registeredVoters: newReg,
        accreditedVoters: newAcc,
        ballotsIssued: figures.ballotsIssued ?? current.ballotsIssued,
        ballotsUnused: figures.ballotsUnused ?? current.ballotsUnused,
        spoiledBallots: figures.spoiledBallots ?? current.spoiledBallots,
        rejectedBallots: newRej,
        totalValidVotes: newValid,
        totalVotesCast: newTotalCast,
        figuresJson: modifiedFiguresJson,
        updatedAt: now,
      })
      .where(and(eq(resultSubmissions.id, submissionId), eq(resultSubmissions.revision, previousRevision))),
    // 3. Log to security audit trail
    db.insert(auditEvents).values({
      id: crypto.randomUUID(),
      actorId: caller.id,
      action: 'RESULT_CORRECTED',
      entityType: 'result_submission',
      entityId: submissionId,
      reason: `Super Admin correction (Rev ${newRevision}): ${reason}`,
      beforeJson: originalFiguresJson,
      afterJson: modifiedFiguresJson,
      timestamp: now,
    }),
  ];

  // 4. Update party votes if provided
  if (Array.isArray(figures.partyVotes)) {
    for (const pv of figures.partyVotes) {
      correctionBatch.push(
        db
          .update(submissionPartyVotes)
          .set({ voteCount: Number(pv.voteCount) })
          .where(
            and(
              eq(submissionPartyVotes.submissionId, submissionId),
              eq(submissionPartyVotes.partyId, pv.partyId)
            )
          )
      );
    }
  }

  const batchResults = await db.batch(correctionBatch as any);
  const updateRes: any = batchResults[1];
  if (updateRes?.meta?.changes === 0) {
    return c.json(
      {
        success: false,
        error: {
          code: 'CONCURRENT_MODIFICATION_CONFLICT',
          message: `Concurrency conflict: Result submission was modified by another operation.`,
        },
      },
      409
    );
  }

  // 5. Automatic Deterministic Collation Recalculation (Phase 6)
  try {
    const collationService = new CollationService(db);
    await collationService.recalculateContestAggregates(current.contestId, {
      triggerReason: 'SUPER_ADMIN_CORRECTION',
      stateCode: current.stateCode,
      lgaCode: current.lgaCode,
      wardCode: current.wardCode,
    });
  } catch (collationErr: any) {
    console.warn('[Collation Warning] Collation recalculation failed on correction:', collationErr.message);
  }

  // 6. Public Result Transparency Record (Phase 7)
  try {
    const pubService = new PublicationService(db);
    await pubService.recordCorrection(current.contestId, {
      correctionId,
      previousRevision,
      newRevision,
      summaryDiff: diffSummary,
      reason: reason.trim(),
      correctedBy: caller.loginId,
      snapshotFiguresJson: modifiedFiguresJson,
    });
  } catch (pubErr: any) {
    console.warn('[Publication Warning] Recording publication history failed:', pubErr.message);
  }

  return c.json({
    success: true,
    message: 'Super Admin result correction successfully applied and committed to audit trail.',
    data: {
      correctionId,
      submissionId,
      previousRevision,
      newRevision,
      diffSummary,
      reason,
      incidentReference,
      correctedBy: caller.loginId,
      correctedAt: now,
    },
  });
});
