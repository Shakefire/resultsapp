// backend/src/features/sync/router.ts
// Phase 5 Offline Synchronization, Cache Pre-population, and Batch Status Verification

import { Hono } from 'hono';
import { eq, and, inArray } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { isSuperAdmin } from '../../middleware/rbac';
import { elections, contests, parties } from '../../database/schema/elections';
import { userAssignments } from '../../database/schema/users';
import { resultSubmissions } from '../../database/schema/results';
import { pollingUnits, wards, lgas, states } from '../../database/schema/geography';

export const syncRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// All sync endpoints require authenticated session
syncRouter.use('*', authMiddleware);

/**
 * GET /api/v2/sync/pull
 * Pre-populates the Election Officer's mobile SQLite database with:
 * - Active duty assignments (with resolved geography names & delimitation codes)
 * - Open elections
 * - Active contests applicable to the assigned polling units
 * - Approved political parties
 */
syncRouter.get('/pull', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);

  // 1. Authoritative check: verify user is still active
  if (caller.accountStatus !== 'active') {
    return c.json(
      {
        success: false,
        error: {
          code: 'ACCOUNT_INACTIVE',
          message: 'User account is no longer active.',
        },
      },
      403
    );
  }

  // 2. Fetch Open Elections
  const openElections = await db
    .select()
    .from(elections)
    .where(eq(elections.status, 'open'))
    .orderBy(elections.createdAt);

  const openElectionIds = openElections.map((e) => e.id);

  // 3. Fetch Contests for open elections
  let activeContests: any[] = [];
  if (openElectionIds.length > 0) {
    activeContests = await db
      .select()
      .from(contests)
      .where(inArray(contests.electionId, openElectionIds));
  }

  // 4. Resolve Active Polling Unit Assignments for caller
  const activeAssignments = callerAssignments.filter((a) => a.isActive);

  // Enrich assignments with geography names if assigned to a polling unit
  const enrichedAssignments: any[] = [];
  for (const assign of activeAssignments) {
    let puName = 'Polling Unit';
    let wardName = 'Ward';
    let lgaName = 'LGA';
    let stateName = 'State';

    if (assign.stateCode && assign.lgaCode && assign.wardCode && assign.pollingUnitCode) {
      const [pu] = await db
        .select()
        .from(pollingUnits)
        .where(
          and(
            eq(pollingUnits.stateCode, assign.stateCode),
            eq(pollingUnits.lgaCode, assign.lgaCode),
            eq(pollingUnits.wardCode, assign.wardCode),
            eq(pollingUnits.code, assign.pollingUnitCode)
          )
        )
        .limit(1);
      if (pu) {
        puName = pu.name;
      }

      const [w] = await db
        .select()
        .from(wards)
        .where(and(eq(wards.stateCode, assign.stateCode), eq(wards.lgaCode, assign.lgaCode), eq(wards.code, assign.wardCode)))
        .limit(1);
      if (w) wardName = w.name;

      const [l] = await db
        .select()
        .from(lgas)
        .where(and(eq(lgas.stateCode, assign.stateCode), eq(lgas.code, assign.lgaCode)))
        .limit(1);
      if (l) lgaName = l.name;

      const [s] = await db
        .select()
        .from(states)
        .where(eq(states.code, assign.stateCode))
        .limit(1);
      if (s) stateName = s.name;
    }

    enrichedAssignments.push({
      id: assign.id,
      role: assign.role,
      electionId: assign.electionId,
      stateCode: assign.stateCode,
      stateName,
      lgaCode: assign.lgaCode,
      lgaName,
      wardCode: assign.wardCode,
      wardName,
      pollingUnitCode: assign.pollingUnitCode,
      pollingUnitName: puName,
      delimitationCode:
        assign.stateCode && assign.lgaCode && assign.wardCode && assign.pollingUnitCode
          ? `${assign.stateCode}-${assign.lgaCode}-${assign.wardCode}-${assign.pollingUnitCode}`
          : null,
      isActive: assign.isActive,
    });
  }

  // 5. Fetch Political Parties
  const politicalParties = await db.select().from(parties).orderBy(parties.code);

  return c.json({
    success: true,
    data: {
      serverTimestamp: new Date().toISOString(),
      user: {
        id: caller.id,
        loginId: caller.loginId,
        fullName: caller.fullName,
        accountStatus: caller.accountStatus,
      },
      assignments: enrichedAssignments,
      elections: openElections,
      contests: activeContests,
      parties: politicalParties,
    },
  });
});

/**
 * POST /api/v2/sync/revalidate
 * Lightweight revalidation check to verify if an officer's assignment,
 * target election, and contest are still valid before local submission.
 */
syncRouter.post('/revalidate', async (c) => {
  const caller = c.get('user');
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ success: false, error: { code: 'INVALID_JSON', message: 'Malformed JSON payload.' } }, 400);
  }

  const { contestId, stateCode, lgaCode, wardCode, pollingUnitCode } = body;

  if (caller.accountStatus !== 'active') {
    return c.json(
      { success: false, valid: false, reason: 'ACCOUNT_SUSPENDED', message: 'User account is suspended.' },
      403
    );
  }

  // Check assignment
  if (!isSuperAdmin(callerAssignments)) {
    const isAssigned = callerAssignments.some((a) => {
      if (!a.isActive) return false;
      if (a.role !== 'ELECTION_OFFICER') return false;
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
          valid: false,
          reason: 'ASSIGNMENT_REVOKED',
          message: 'Officer assignment has been revoked or is no longer active for this Polling Unit.',
        },
        403
      );
    }
  }

  // Check contest & election
  if (contestId) {
    const [contest] = await db.select().from(contests).where(eq(contests.id, contestId)).limit(1);
    if (!contest || contest.status === 'archived' || contest.status === 'closed') {
      return c.json(
        { success: false, valid: false, reason: 'CONTEST_INACTIVE', message: 'Contest is not active.' },
        400
      );
    }

    const [election] = await db.select().from(elections).where(eq(elections.id, contest.electionId)).limit(1);
    if (!election || election.status !== 'open') {
      return c.json(
        { success: false, valid: false, reason: 'ELECTION_NOT_OPEN', message: 'Election is closed or inactive.' },
        400
      );
    }
  }

  return c.json({
    success: true,
    valid: true,
    serverTimestamp: new Date().toISOString(),
  });
});

/**
 * POST /api/v2/sync/status
 * Queries server status for a batch of Polling Unit results (by contest & delimitation code).
 */
syncRouter.post('/status', async (c) => {
  const db = createDb(c.env.DB);
  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ success: false, error: { code: 'INVALID_JSON', message: 'Malformed JSON payload.' } }, 400);
  }

  const items = body.items;
  if (!Array.isArray(items)) {
    return c.json({ success: false, error: { code: 'INVALID_ITEMS', message: 'items array is required.' } }, 400);
  }

  const results: any[] = [];
  for (const item of items) {
    const { contestId, stateCode, lgaCode, wardCode, pollingUnitCode } = item;
    if (!contestId || !stateCode || !lgaCode || !wardCode || !pollingUnitCode) continue;

    const [existing] = await db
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

    if (existing) {
      results.push({
        contestId,
        delimitationCode: `${stateCode}-${lgaCode}-${wardCode}-${pollingUnitCode}`,
        status: 'submitted',
        submissionId: existing.id,
        confirmationCode: existing.confirmationCode,
        revision: existing.revision,
        serverTimestamp: existing.serverTimestamp,
      });
    } else {
      results.push({
        contestId,
        delimitationCode: `${stateCode}-${lgaCode}-${wardCode}-${pollingUnitCode}`,
        status: 'not_submitted',
      });
    }
  }

  return c.json({
    success: true,
    data: {
      serverTimestamp: new Date().toISOString(),
      items: results,
    },
  });
});
