// backend/src/features/candidates/router.ts
// Phase 3 Candidate Management Endpoints (/api/v2/candidates)

import { Hono } from 'hono';
import { eq, and, or, desc, sql, like } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { requireSuperAdmin } from '../../middleware/rbac';
import { candidates, contests, parties, contestParties } from '../../database/schema/elections';

export const candidatesRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

candidatesRouter.use('*', authMiddleware);

/**
 * GET /api/v2/candidates
 * List candidates with filtering by contest, party, and name search
 */
candidatesRouter.get('/', async (c) => {
  const db = createDb(c.env.DB);

  const contestId = c.req.query('contestId')?.trim();
  const partyId = c.req.query('partyId')?.trim();
  const search = c.req.query('search')?.trim();
  const limit = Math.min(Number(c.req.query('limit')) || 50, 100);
  const offset = Number(c.req.query('offset')) || 0;

  const conditions = [];
  if (contestId) conditions.push(eq(candidates.contestId, contestId));
  if (partyId) conditions.push(eq(candidates.partyId, partyId));
  if (search) {
    conditions.push(
      sql`(${candidates.firstName} LIKE ${`%${search}%`} OR ${candidates.lastName} LIKE ${`%${search}%`} OR ${candidates.runningMateName} LIKE ${`%${search}%`})`
    );
  }

  const rows = await db
    .select({
      id: candidates.id,
      contestId: candidates.contestId,
      partyId: candidates.partyId,
      partyCode: parties.code,
      partyName: parties.name,
      contestName: contests.name,
      contestCode: contests.code,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      runningMateName: candidates.runningMateName,
      ballotOrder: candidates.ballotOrder,
      createdAt: candidates.createdAt,
    })
    .from(candidates)
    .innerJoin(parties, eq(candidates.partyId, parties.id))
    .innerJoin(contests, eq(candidates.contestId, contests.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(candidates.ballotOrder, candidates.lastName)
    .limit(limit)
    .offset(offset);

  return c.json({
    success: true,
    count: rows.length,
    data: rows,
  });
});

/**
 * GET /api/v2/candidates/:id
 * Retrieve candidate details by ID
 */
candidatesRouter.get('/:id', async (c) => {
  const candidateId = c.req.param('id');
  if (!candidateId) {
    return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'Candidate ID required.' } }, 400);
  }
  const db = createDb(c.env.DB);

  const [candidate] = await db
    .select({
      id: candidates.id,
      contestId: candidates.contestId,
      partyId: candidates.partyId,
      partyCode: parties.code,
      partyName: parties.name,
      contestName: contests.name,
      contestCode: contests.code,
      contestType: contests.contestType,
      geographicScope: contests.geographicScope,
      firstName: candidates.firstName,
      lastName: candidates.lastName,
      runningMateName: candidates.runningMateName,
      ballotOrder: candidates.ballotOrder,
      createdAt: candidates.createdAt,
    })
    .from(candidates)
    .innerJoin(parties, eq(candidates.partyId, parties.id))
    .innerJoin(contests, eq(candidates.contestId, contests.id))
    .where(eq(candidates.id, candidateId))
    .limit(1);

  if (!candidate) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Candidate not found.' } },
      404
    );
  }

  return c.json({
    success: true,
    data: candidate,
  });
});

/**
 * POST /api/v2/candidates
 * Register candidate for a party and contest. Restricted to SUPER_ADMIN.
 */
candidatesRouter.post('/', requireSuperAdmin(), async (c) => {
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

  const { contestId, partyId, firstName, lastName, runningMateName, ballotOrder } = body;

  if (!contestId || !partyId || !firstName || !lastName) {
    return c.json(
      {
        success: false,
        error: {
          code: 'MISSING_FIELDS',
          message: 'Fields contestId, partyId, firstName, and lastName are required.',
        },
      },
      400
    );
  }

  // 1. Verify contest exists
  const [contest] = await db.select().from(contests).where(eq(contests.id, contestId)).limit(1);
  if (!contest) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Contest "${contestId}" not found.` } },
      404
    );
  }

  // 2. Verify party exists (by ID or code)
  const [party] = await db
    .select()
    .from(parties)
    .where(or(eq(parties.id, partyId), eq(parties.code, partyId.toUpperCase())))
    .limit(1);
  if (!party) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Party "${partyId}" not found.` } },
      404
    );
  }

  // 3. Ensure no candidate already registered for this party in this contest
  const [existing] = await db
    .select()
    .from(candidates)
    .where(and(eq(candidates.contestId, contestId), eq(candidates.partyId, party.id)))
    .limit(1);

  if (existing) {
    return c.json(
      {
        success: false,
        error: {
          code: 'CANDIDATE_ALREADY_EXISTS',
          message: `A candidate (${existing.firstName} ${existing.lastName}) is already registered for ${party.code} in this contest.`,
        },
      },
      409
    );
  }

  const candidateId = `CAND-${contestId.replace('CONT-', '')}-${party.code.toUpperCase()}`;

  // Atomically insert candidate, link in contest_parties, and write audit event
  await db.batch([
    db.insert(candidates).values({
      id: candidateId,
      contestId,
      partyId: party.id,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      runningMateName: runningMateName ? String(runningMateName).trim() : null,
      ballotOrder: Number(ballotOrder) || 0,
    }),
    db
      .insert(contestParties)
      .values({
        contestId,
        partyId: party.id,
        candidateId,
        isActive: 1,
      })
      .onConflictDoUpdate({
        target: [contestParties.contestId, contestParties.partyId],
        set: { candidateId, isActive: 1 },
      }),
  ]);

  await authService.logAudit({
    actorId: caller.id,
    action: 'CANDIDATE_REGISTERED',
    entityType: 'candidate',
    entityId: candidateId,
    reason: `Registered candidate ${firstName} ${lastName} for party ${party.code} in contest ${contestId}`,
  });

  return c.json(
    {
      success: true,
      message: 'Candidate registered successfully.',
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
 * PATCH /api/v2/candidates/:id
 * Update candidate details. Restricted to SUPER_ADMIN.
 */
candidatesRouter.patch('/:id', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const candidateId = c.req.param('id');
  if (!candidateId) {
    return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'Candidate ID required.' } }, 400);
  }
  const db = createDb(c.env.DB);

  const [existing] = await db
    .select()
    .from(candidates)
    .where(eq(candidates.id, candidateId))
    .limit(1);

  if (!existing) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Candidate not found.' } },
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

  const { firstName, lastName, runningMateName, ballotOrder } = body;
  const updates: Record<string, any> = {};

  if (firstName !== undefined) updates.firstName = String(firstName).trim();
  if (lastName !== undefined) updates.lastName = String(lastName).trim();
  if (runningMateName !== undefined) updates.runningMateName = runningMateName ? String(runningMateName).trim() : null;
  if (ballotOrder !== undefined) updates.ballotOrder = Number(ballotOrder);

  if (Object.keys(updates).length === 0) {
    return c.json(
      { success: false, error: { code: 'NO_UPDATES', message: 'No valid update fields provided.' } },
      400
    );
  }

  await db
    .update(candidates)
    .set(updates)
    .where(eq(candidates.id, candidateId));

  await authService.logAudit({
    actorId: caller.id,
    action: 'CANDIDATE_UPDATED',
    entityType: 'candidate',
    entityId: candidateId,
    reason: `Updated candidate fields: ${Object.keys(updates).join(', ')}`,
    beforeJson: JSON.stringify(existing),
    afterJson: JSON.stringify({ ...existing, ...updates }),
  });

  const [updated] = await db
    .select()
    .from(candidates)
    .where(eq(candidates.id, candidateId))
    .limit(1);

  return c.json({
    success: true,
    message: 'Candidate updated successfully.',
    data: updated,
  });
});

/**
 * DELETE /api/v2/candidates/:id
 * Remove candidate from contest. Restricted to SUPER_ADMIN.
 */
candidatesRouter.delete('/:id', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const candidateId = c.req.param('id');
  if (!candidateId) {
    return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'Candidate ID required.' } }, 400);
  }
  const db = createDb(c.env.DB);

  const [existing] = await db
    .select()
    .from(candidates)
    .where(eq(candidates.id, candidateId))
    .limit(1);

  if (!existing) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Candidate not found.' } },
      404
    );
  }

  // Unlink candidate from contest_parties and delete from candidates
  await db.batch([
    db
      .update(contestParties)
      .set({ candidateId: null })
      .where(and(eq(contestParties.contestId, existing.contestId), eq(contestParties.partyId, existing.partyId))),
    db.delete(candidates).where(eq(candidates.id, candidateId)),
  ]);

  await authService.logAudit({
    actorId: caller.id,
    action: 'CANDIDATE_REMOVED',
    entityType: 'candidate',
    entityId: candidateId,
    reason: `Removed candidate ${existing.firstName} ${existing.lastName} from contest ${existing.contestId}`,
  });

  return c.json({
    success: true,
    message: 'Candidate successfully removed.',
  });
});
