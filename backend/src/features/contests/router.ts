// backend/src/features/contests/router.ts
// Phase 3 Contest Management, Jurisdiction & Participation Endpoints (/api/v2/contests)

import { Hono } from 'hono';
import { eq, and, or, desc, sql, like } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { requireSuperAdmin } from '../../middleware/rbac';
import {
  contests,
  elections,
  parties,
  candidates,
  contestParties,
} from '../../database/schema/elections';
import { states, lgas, wards, pollingUnits } from '../../database/schema/geography';

export const contestsRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

contestsRouter.use('*', authMiddleware);

/**
 * GET /api/v2/contests
 * List contests with multi-parameter filtering
 */
contestsRouter.get('/', async (c) => {
  const db = createDb(c.env.DB);

  const electionId = c.req.query('electionId')?.trim();
  const contestType = c.req.query('contestType')?.trim();
  const geographicScope = c.req.query('geographicScope')?.trim();
  const stateCode = c.req.query('stateCode')?.trim().toUpperCase();
  const status = c.req.query('status')?.trim();
  const limit = Math.min(Number(c.req.query('limit')) || 50, 100);
  const offset = Number(c.req.query('offset')) || 0;

  const conditions = [];
  if (electionId) conditions.push(eq(contests.electionId, electionId));
  if (contestType) conditions.push(eq(contests.contestType, contestType as any));
  if (geographicScope) conditions.push(eq(contests.geographicScope, geographicScope as any));
  if (stateCode) conditions.push(eq(contests.stateCode, stateCode));
  if (status) conditions.push(eq(contests.status, status as any));

  const rows = await db
    .select()
    .from(contests)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(contests.createdAt))
    .limit(limit)
    .offset(offset);

  return c.json({
    success: true,
    count: rows.length,
    data: rows,
  });
});

/**
 * POST /api/v2/contests
 * Create a new contest under an existing election. Restricted to SUPER_ADMIN.
 */
contestsRouter.post('/', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const db = createDb(c.env.DB);

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_REQUEST', message: 'Body must be valid JSON.' } },
      400
    );
  }

  const {
    electionId,
    code,
    name,
    contestType,
    geographicScope,
    stateCode,
    lgaCode,
    wardCode,
    status,
  } = body;

  if (!electionId || !code || !name || !contestType || !geographicScope) {
    return c.json(
      {
        success: false,
        error: {
          code: 'MISSING_FIELDS',
          message: 'Fields electionId, code, name, contestType, and geographicScope are required.',
        },
      },
      400
    );
  }

  // 1. Verify election exists
  const [election] = await db
    .select()
    .from(elections)
    .where(eq(elections.id, electionId))
    .limit(1);

  if (!election) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Election "${electionId}" does not exist.` } },
      404
    );
  }

  // 2. Validate contestType
  const validContestTypes = [
    'presidential',
    'gubernatorial',
    'senatorial',
    'house_of_reps',
    'state_assembly',
    'chairmanship',
    'councillorship',
  ] as const;

  if (!validContestTypes.includes(contestType)) {
    return c.json(
      {
        success: false,
        error: {
          code: 'INVALID_CONTEST_TYPE',
          message: `contestType must be one of: ${validContestTypes.join(', ')}`,
        },
      },
      400
    );
  }

  // 3. Validate geographic scope & geography hierarchy
  const cleanState = stateCode ? stateCode.trim().toUpperCase() : null;
  const cleanLga = lgaCode ? String(lgaCode).padStart(2, '0') : null;
  const cleanWard = wardCode ? String(wardCode).padStart(2, '0') : null;

  if (geographicScope === 'national') {
    if (cleanState || cleanLga || cleanWard) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_GEOGRAPHIC_SCOPE',
            message: 'National contests (Presidential) must not have state, LGA, or ward codes specified.',
          },
        },
        400
      );
    }
  } else if (geographicScope === 'state') {
    if (!cleanState) {
      return c.json(
        {
          success: false,
          error: {
            code: 'MISSING_STATE_CODE',
            message: 'Statewide contests (Gubernatorial) require a valid stateCode.',
          },
        },
        400
      );
    }
    const [stateExists] = await db
      .select()
      .from(states)
      .where(eq(states.code, cleanState))
      .limit(1);
    if (!stateExists) {
      return c.json(
        { success: false, error: { code: 'INVALID_STATE', message: `State "${cleanState}" does not exist in master geography.` } },
        400
      );
    }
  } else if (geographicScope === 'lga') {
    if (!cleanState || !cleanLga) {
      return c.json(
        {
          success: false,
          error: {
            code: 'MISSING_LGA_SCOPE',
            message: 'LGA-level contests (Chairmanship) require stateCode and lgaCode.',
          },
        },
        400
      );
    }
    const [lgaExists] = await db
      .select()
      .from(lgas)
      .where(and(eq(lgas.stateCode, cleanState), eq(lgas.code, cleanLga)))
      .limit(1);
    if (!lgaExists) {
      return c.json(
        { success: false, error: { code: 'INVALID_LGA', message: `LGA "${cleanLga}" does not exist in state "${cleanState}".` } },
        400
      );
    }
  } else if (geographicScope === 'ward') {
    if (!cleanState || !cleanLga || !cleanWard) {
      return c.json(
        {
          success: false,
          error: {
            code: 'MISSING_WARD_SCOPE',
            message: 'Ward-level contests (Councillorship) require stateCode, lgaCode, and wardCode.',
          },
        },
        400
      );
    }
    const [wardExists] = await db
      .select()
      .from(wards)
      .where(
        and(
          eq(wards.stateCode, cleanState),
          eq(wards.lgaCode, cleanLga),
          eq(wards.code, cleanWard)
        )
      )
      .limit(1);
    if (!wardExists) {
      return c.json(
        { success: false, error: { code: 'INVALID_WARD', message: `Ward "${cleanWard}" does not exist in LGA "${cleanLga}", State "${cleanState}".` } },
        400
      );
    }
  }

  // 4. Validate unique code
  const contestCode = code.trim().toUpperCase();
  const [existingCode] = await db
    .select()
    .from(contests)
    .where(eq(contests.code, contestCode))
    .limit(1);

  if (existingCode) {
    return c.json(
      {
        success: false,
        error: { code: 'CONTEST_CODE_EXISTS', message: `A contest with code "${contestCode}" already exists.` },
      },
      409
    );
  }

  const contestId = `CONT-${contestCode}`;
  const effectiveStatus = status || 'draft';

  await db.insert(contests).values({
    id: contestId,
    electionId,
    code: contestCode,
    name: name.trim(),
    contestType,
    geographicScope,
    stateCode: cleanState,
    lgaCode: cleanLga,
    wardCode: cleanWard,
    status: effectiveStatus,
  });

  await authService.logAudit({
    actorId: caller.id,
    action: 'CONTEST_CREATED',
    entityType: 'contest',
    entityId: contestId,
    reason: `Created contest "${name}" (${contestType}) under election ${electionId}`,
    afterJson: JSON.stringify({
      id: contestId,
      electionId,
      code: contestCode,
      name,
      contestType,
      geographicScope,
      stateCode: cleanState,
      lgaCode: cleanLga,
      wardCode: cleanWard,
      status: effectiveStatus,
    }),
  });

  return c.json(
    {
      success: true,
      message: 'Contest created successfully.',
      data: {
        id: contestId,
        electionId,
        code: contestCode,
        name: name.trim(),
        contestType,
        geographicScope,
        stateCode: cleanState,
        lgaCode: cleanLga,
        wardCode: cleanWard,
        status: effectiveStatus,
      },
    },
    201
  );
});

/**
 * GET /api/v2/contests/:id
 * View contest details, participating parties count, candidates count
 */
contestsRouter.get('/:id', async (c) => {
  const contestId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [contest] = await db
    .select()
    .from(contests)
    .where(eq(contests.id, contestId))
    .limit(1);

  if (!contest) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Contest not found.' } },
      404
    );
  }

  const [election] = await db
    .select()
    .from(elections)
    .where(eq(elections.id, contest.electionId))
    .limit(1);

  const partiesCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(contestParties)
    .where(and(eq(contestParties.contestId, contestId), eq(contestParties.isActive, 1)));

  const candidatesCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(candidates)
    .where(eq(candidates.contestId, contestId));

  return c.json({
    success: true,
    data: {
      ...contest,
      election: election || null,
      participatingPartiesCount: partiesCount[0]?.count || 0,
      candidatesCount: candidatesCount[0]?.count || 0,
    },
  });
});

/**
 * PATCH /api/v2/contests/:id
 * Update permitted contest details. Restricted to SUPER_ADMIN.
 */
contestsRouter.patch('/:id', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const contestId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [existing] = await db
    .select()
    .from(contests)
    .where(eq(contests.id, contestId))
    .limit(1);

  if (!existing) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Contest not found.' } },
      404
    );
  }

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_REQUEST', message: 'Body must be valid JSON.' } },
      400
    );
  }

  const { name, status } = body;
  const updates: Record<string, any> = {};

  if (name !== undefined) updates.name = String(name).trim();
  if (status !== undefined) {
    const validStatuses = ['draft', 'open', 'closed', 'archived'];
    if (!validStatuses.includes(status)) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_STATUS',
            message: `status must be one of: ${validStatuses.join(', ')}`,
          },
        },
        400
      );
    }
    updates.status = status;
  }

  if (Object.keys(updates).length === 0) {
    return c.json(
      { success: false, error: { code: 'NO_UPDATES', message: 'No valid update fields provided.' } },
      400
    );
  }

  await db.update(contests).set(updates).where(eq(contests.id, contestId));

  await authService.logAudit({
    actorId: caller.id,
    action: 'CONTEST_UPDATED',
    entityType: 'contest',
    entityId: contestId,
    reason: `Updated contest fields: ${Object.keys(updates).join(', ')}`,
    beforeJson: JSON.stringify(existing),
    afterJson: JSON.stringify({ ...existing, ...updates }),
  });

  const [updated] = await db
    .select()
    .from(contests)
    .where(eq(contests.id, contestId))
    .limit(1);

  return c.json({
    success: true,
    message: 'Contest updated successfully.',
    data: updated,
  });
});

/**
 * GET /api/v2/contests/:id/eligible-polling-units
 * Paginated list of all polling units eligible to submit results for this contest
 * based strictly on its geographic scope and delimitation hierarchy.
 */
contestsRouter.get('/:id/eligible-polling-units', async (c) => {
  const contestId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [contest] = await db
    .select()
    .from(contests)
    .where(eq(contests.id, contestId))
    .limit(1);

  if (!contest) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Contest not found.' } },
      404
    );
  }

  const search = c.req.query('search')?.trim();
  const limit = Math.min(Number(c.req.query('limit')) || 50, 200);
  const offset = Number(c.req.query('offset')) || 0;

  const conditions = [];

  // Determine jurisdictional boundary filter
  if (contest.geographicScope === 'national') {
    // All polling units eligible
  } else if (contest.geographicScope === 'state' && contest.stateCode) {
    conditions.push(eq(pollingUnits.stateCode, contest.stateCode));
  } else if (contest.geographicScope === 'lga' && contest.stateCode && contest.lgaCode) {
    conditions.push(
      and(eq(pollingUnits.stateCode, contest.stateCode), eq(pollingUnits.lgaCode, contest.lgaCode))
    );
  } else if (
    contest.geographicScope === 'ward' &&
    contest.stateCode &&
    contest.lgaCode &&
    contest.wardCode
  ) {
    conditions.push(
      and(
        eq(pollingUnits.stateCode, contest.stateCode),
        eq(pollingUnits.lgaCode, contest.lgaCode),
        eq(pollingUnits.wardCode, contest.wardCode)
      )
    );
  }

  if (search) {
    conditions.push(like(pollingUnits.name, `%${search}%`));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const countResult = await db
    .select({ total: sql<number>`count(*)` })
    .from(pollingUnits)
    .where(whereClause);

  const total = countResult[0]?.total || 0;

  const eligiblePus = await db
    .select()
    .from(pollingUnits)
    .where(whereClause)
    .orderBy(pollingUnits.delimitationCode)
    .limit(limit)
    .offset(offset);

  return c.json({
    success: true,
    contestId: contest.id,
    geographicScope: contest.geographicScope,
    jurisdiction: {
      stateCode: contest.stateCode,
      lgaCode: contest.lgaCode,
      wardCode: contest.wardCode,
    },
    totalEligible: total,
    count: eligiblePus.length,
    limit,
    offset,
    data: eligiblePus,
  });
});

/**
 * GET /api/v2/contests/:id/parties
 * List participating political parties in this contest
 */
contestsRouter.get('/:id/parties', async (c) => {
  const contestId = c.req.param('id');
  const db = createDb(c.env.DB);

  const rows = await db
    .select({
      contestId: contestParties.contestId,
      partyId: contestParties.partyId,
      candidateId: contestParties.candidateId,
      isActive: contestParties.isActive,
      partyCode: parties.code,
      partyName: parties.name,
      displayOrder: parties.displayOrder,
    })
    .from(contestParties)
    .innerJoin(parties, eq(contestParties.partyId, parties.id))
    .where(eq(contestParties.contestId, contestId))
    .orderBy(parties.displayOrder, parties.code);

  return c.json({
    success: true,
    count: rows.length,
    data: rows,
  });
});

/**
 * POST /api/v2/contests/:id/parties
 * Register party participation in a contest. Restricted to SUPER_ADMIN.
 */
contestsRouter.post('/:id/parties', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const contestId = c.req.param('id');
  const db = createDb(c.env.DB);

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_REQUEST', message: 'Body must be valid JSON.' } },
      400
    );
  }

  const { partyId } = body;
  if (!partyId) {
    return c.json(
      { success: false, error: { code: 'MISSING_FIELD', message: 'Field "partyId" is required.' } },
      400
    );
  }

  // Verify contest exists
  const [contest] = await db.select().from(contests).where(eq(contests.id, contestId)).limit(1);
  if (!contest) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Contest not found.' } }, 404);
  }

  // Verify party exists
  const [party] = await db.select().from(parties).where(eq(parties.id, partyId)).limit(1);
  if (!party) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Party not found.' } }, 404);
  }

  // Insert or reactivate in contest_parties
  const [existing] = await db
    .select()
    .from(contestParties)
    .where(and(eq(contestParties.contestId, contestId), eq(contestParties.partyId, partyId)))
    .limit(1);

  if (existing) {
    if (!existing.isActive) {
      await db
        .update(contestParties)
        .set({ isActive: 1 })
        .where(and(eq(contestParties.contestId, contestId), eq(contestParties.partyId, partyId)));
    }
  } else {
    await db.insert(contestParties).values({
      contestId,
      partyId,
      isActive: 1,
    });
  }

  await authService.logAudit({
    actorId: caller.id,
    action: 'CONTEST_PARTY_ADDED',
    entityType: 'contest_party',
    entityId: `${contestId}:${partyId}`,
    reason: `Added party ${party.code} (${party.name}) to contest ${contestId}`,
  });

  return c.json(
    {
      success: true,
      message: `Party ${party.code} added to contest.`,
      data: {
        contestId,
        partyId,
        partyCode: party.code,
        partyName: party.name,
        isActive: true,
      },
    },
    201
  );
});

/**
 * DELETE /api/v2/contests/:id/parties/:partyId
 * Deactivate party participation in a contest. Restricted to SUPER_ADMIN.
 */
contestsRouter.delete('/:id/parties/:partyId', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const contestId = c.req.param('id');
  const partyId = c.req.param('partyId');
  const db = createDb(c.env.DB);

  const [existing] = await db
    .select()
    .from(contestParties)
    .where(and(eq(contestParties.contestId, contestId), eq(contestParties.partyId, partyId)))
    .limit(1);

  if (!existing) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Party is not associated with this contest.' } },
      404
    );
  }

  await db
    .update(contestParties)
    .set({ isActive: 0 })
    .where(and(eq(contestParties.contestId, contestId), eq(contestParties.partyId, partyId)));

  await authService.logAudit({
    actorId: caller.id,
    action: 'CONTEST_PARTY_DEACTIVATED',
    entityType: 'contest_party',
    entityId: `${contestId}:${partyId}`,
    reason: `Deactivated party participation in contest ${contestId}`,
  });

  return c.json({
    success: true,
    message: 'Party participation deactivated.',
  });
});

/**
 * GET /api/v2/contests/:id/candidates
 * List registered candidates in a contest
 */
contestsRouter.get('/:id/candidates', async (c) => {
  const contestId = c.req.param('id');
  const db = createDb(c.env.DB);

  const rows = await db
    .select({
      id: candidates.id,
      contestId: candidates.contestId,
      partyId: candidates.partyId,
      partyCode: parties.code,
      partyName: parties.name,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      runningMateName: candidates.runningMateName,
      ballotOrder: candidates.ballotOrder,
      createdAt: candidates.createdAt,
    })
    .from(candidates)
    .innerJoin(parties, eq(candidates.partyId, parties.id))
    .where(eq(candidates.contestId, contestId))
    .orderBy(candidates.ballotOrder, candidates.lastName);

  return c.json({
    success: true,
    count: rows.length,
    data: rows,
  });
});

/**
 * POST /api/v2/contests/:id/candidates
 * Register candidate for a party in a contest. Restricted to SUPER_ADMIN.
 */
contestsRouter.post('/:id/candidates', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const contestId = c.req.param('id');
  const db = createDb(c.env.DB);

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_REQUEST', message: 'Body must be valid JSON.' } },
      400
    );
  }

  const { partyId, firstName, lastName, runningMateName, ballotOrder } = body;

  if (!partyId || !firstName || !lastName) {
    return c.json(
      {
        success: false,
        error: {
          code: 'MISSING_FIELDS',
          message: 'Fields partyId, firstName, and lastName are required.',
        },
      },
      400
    );
  }

  // 1. Verify contest exists
  const [contest] = await db.select().from(contests).where(eq(contests.id, contestId)).limit(1);
  if (!contest) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Contest not found.' } }, 404);
  }

  // 2. Verify party exists
  const [party] = await db.select().from(parties).where(eq(parties.id, partyId)).limit(1);
  if (!party) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Party not found.' } }, 404);
  }

  // 3. Ensure party is registered in contest_parties
  const [participation] = await db
    .select()
    .from(contestParties)
    .where(and(eq(contestParties.contestId, contestId), eq(contestParties.partyId, partyId)))
    .limit(1);

  if (!participation || !participation.isActive) {
    await db
      .insert(contestParties)
      .values({ contestId, partyId, isActive: 1 })
      .onConflictDoUpdate({
        target: [contestParties.contestId, contestParties.partyId],
        set: { isActive: 1 },
      });
  }

  // 4. Ensure no candidate already registered for this party in this contest
  const [existingCandidate] = await db
    .select()
    .from(candidates)
    .where(and(eq(candidates.contestId, contestId), eq(candidates.partyId, partyId)))
    .limit(1);

  if (existingCandidate) {
    return c.json(
      {
        success: false,
        error: {
          code: 'CANDIDATE_ALREADY_EXISTS',
          message: `A candidate (${existingCandidate.firstName} ${existingCandidate.lastName}) is already registered for ${party.code} in this contest.`,
        },
      },
      409
    );
  }

  const candidateId = `CAND-${contestId.replace('CONT-', '')}-${party.code.toUpperCase()}`;

  await db.insert(candidates).values({
    id: candidateId,
    contestId,
    partyId,
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    runningMateName: runningMateName ? String(runningMateName).trim() : null,
    ballotOrder: Number(ballotOrder) || 0,
  });

  // Link candidate in contestParties
  await db
    .update(contestParties)
    .set({ candidateId })
    .where(and(eq(contestParties.contestId, contestId), eq(contestParties.partyId, partyId)));

  await authService.logAudit({
    actorId: caller.id,
    action: 'CANDIDATE_REGISTERED',
    entityType: 'candidate',
    entityId: candidateId,
    reason: `Registered candidate ${firstName} ${lastName} (${party.code}) for contest ${contestId}`,
  });

  return c.json(
    {
      success: true,
      message: 'Candidate successfully registered.',
      data: {
        id: candidateId,
        contestId,
        partyId,
        partyCode: party.code,
        partyName: party.name,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        runningMateName: runningMateName ? String(runningMateName).trim() : null,
        ballotOrder: Number(ballotOrder) || 0,
      },
    },
    201
  );
});

/**
 * GET /api/v2/contests/:id/participants
 * List participating political parties and their candidate in this contest
 */
contestsRouter.get('/:id/participants', async (c) => {
  const contestId = c.req.param('id');
  const db = createDb(c.env.DB);

  const rows = await db
    .select({
      contestId: contestParties.contestId,
      partyId: contestParties.partyId,
      candidateId: contestParties.candidateId,
      isActive: contestParties.isActive,
      partyCode: parties.code,
      partyName: parties.name,
      displayOrder: parties.displayOrder,
      candidateFirstName: candidates.firstName,
      candidateLastName: candidates.lastName,
      candidateRunningMate: candidates.runningMateName,
      ballotOrder: candidates.ballotOrder,
    })
    .from(contestParties)
    .innerJoin(parties, eq(contestParties.partyId, parties.id))
    .leftJoin(candidates, eq(contestParties.candidateId, candidates.id))
    .where(eq(contestParties.contestId, contestId))
    .orderBy(parties.displayOrder, parties.code);

  return c.json({
    success: true,
    count: rows.length,
    data: rows,
  });
});

/**
 * POST /api/v2/contests/:id/participants
 * Register or update contest participation for a party. Restricted to SUPER_ADMIN.
 */
contestsRouter.post('/:id/participants', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const contestId = c.req.param('id');
  const db = createDb(c.env.DB);

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_REQUEST', message: 'Body must be valid JSON.' } },
      400
    );
  }

  const { partyId, candidateId } = body;
  if (!partyId) {
    return c.json(
      { success: false, error: { code: 'MISSING_FIELD', message: 'Field "partyId" is required.' } },
      400
    );
  }

  const [contest] = await db.select().from(contests).where(eq(contests.id, contestId)).limit(1);
  if (!contest) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Contest not found.' } }, 404);
  }

  const [party] = await db
    .select()
    .from(parties)
    .where(or(eq(parties.id, partyId), eq(parties.code, partyId.toUpperCase())))
    .limit(1);
  if (!party) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Party not found.' } }, 404);
  }

  if (candidateId) {
    const [cand] = await db.select().from(candidates).where(eq(candidates.id, candidateId)).limit(1);
    if (!cand) {
      return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Candidate not found.' } }, 404);
    }
  }

  await db
    .insert(contestParties)
    .values({
      contestId,
      partyId: party.id,
      candidateId: candidateId || null,
      isActive: 1,
    })
    .onConflictDoUpdate({
      target: [contestParties.contestId, contestParties.partyId],
      set: {
        isActive: 1,
        ...(candidateId ? { candidateId } : {}),
      },
    });

  await authService.logAudit({
    actorId: caller.id,
    action: 'CONTEST_PARTICIPANT_ADDED',
    entityType: 'contest_party',
    entityId: `${contestId}:${partyId}`,
    reason: `Configured party ${party.code} in contest ${contestId}`,
  });

  return c.json(
    {
      success: true,
      message: 'Contest participant configured successfully.',
      data: {
        contestId,
        partyId,
        candidateId: candidateId || null,
        isActive: 1,
      },
    },
    201
  );
});

/**
 * PATCH /api/v2/contests/:id/participants/:partyId
 * Update contest participation. Restricted to SUPER_ADMIN.
 */
contestsRouter.patch('/:id/participants/:partyId', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const contestId = c.req.param('id');
  const partyParam = c.req.param('partyId');
  const db = createDb(c.env.DB);

  const [party] = await db
    .select()
    .from(parties)
    .where(or(eq(parties.id, partyParam), eq(parties.code, partyParam.toUpperCase())))
    .limit(1);
  const targetPartyId = party ? party.id : partyParam;

  let body: any;
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_REQUEST', message: 'Body must be valid JSON.' } },
      400
    );
  }

  const { isActive, candidateId } = body;
  const updates: Record<string, any> = {};
  if (isActive !== undefined) updates.isActive = isActive ? 1 : 0;
  if (candidateId !== undefined) updates.candidateId = candidateId;

  if (Object.keys(updates).length === 0) {
    return c.json(
      { success: false, error: { code: 'NO_UPDATES', message: 'No valid update fields provided.' } },
      400
    );
  }

  await db
    .update(contestParties)
    .set(updates)
    .where(and(eq(contestParties.contestId, contestId), eq(contestParties.partyId, targetPartyId)));

  await authService.logAudit({
    actorId: caller.id,
    action: 'CONTEST_PARTICIPANT_UPDATED',
    entityType: 'contest_party',
    entityId: `${contestId}:${targetPartyId}`,
    reason: `Updated participant fields: ${Object.keys(updates).join(', ')}`,
  });

  return c.json({
    success: true,
    message: 'Contest participant updated.',
  });
});

/**
 * DELETE /api/v2/contests/:id/participants/:partyId
 * Deactivate contest participant. Restricted to SUPER_ADMIN.
 */
contestsRouter.delete('/:id/participants/:partyId', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const contestId = c.req.param('id');
  const partyParam = c.req.param('partyId');
  const db = createDb(c.env.DB);

  const [party] = await db
    .select()
    .from(parties)
    .where(or(eq(parties.id, partyParam), eq(parties.code, partyParam.toUpperCase())))
    .limit(1);
  const targetPartyId = party ? party.id : partyParam;

  await db
    .update(contestParties)
    .set({ isActive: 0 })
    .where(and(eq(contestParties.contestId, contestId), eq(contestParties.partyId, targetPartyId)));

  await authService.logAudit({
    actorId: caller.id,
    action: 'CONTEST_PARTICIPANT_REMOVED',
    entityType: 'contest_party',
    entityId: `${contestId}:${targetPartyId}`,
    reason: `Deactivated participation in contest ${contestId}`,
  });

  return c.json({
    success: true,
    message: 'Contest participant deactivated.',
  });
});
