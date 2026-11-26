// backend/src/features/elections/router.ts
// Phase 3 Election Management Endpoints (/api/v2/elections)

import { Hono } from 'hono';
import { eq, desc, and, like } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { requireSuperAdmin } from '../../middleware/rbac';
import { elections, contests } from '../../database/schema/elections';
import { userAssignments } from '../../database/schema/users';
import { states, lgas, wards } from '../../database/schema/geography';
import { resultSubmissions } from '../../database/schema/results';
import { sql } from 'drizzle-orm';

export const electionsRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// All election endpoints require valid authentication
electionsRouter.use('*', authMiddleware);

/**
 * GET /api/v2/elections
 * List and search elections
 */
electionsRouter.get('/', async (c) => {
  const db = createDb(c.env.DB);

  const search = c.req.query('search')?.trim();
  const status = c.req.query('status')?.trim();
  const electionType = c.req.query('electionType')?.trim();
  const limit = Math.min(Number(c.req.query('limit')) || 50, 100);
  const offset = Number(c.req.query('offset')) || 0;

  const conditions = [];
  if (status) {
    conditions.push(eq(elections.status, status as any));
  }
  if (electionType) {
    conditions.push(eq(elections.electionType, electionType as any));
  }
  if (search) {
    conditions.push(like(elections.name, `%${search}%`));
  }

  const rows = await db
    .select()
    .from(elections)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(elections.createdAt))
    .limit(limit)
    .offset(offset);

  return c.json({
    success: true,
    count: rows.length,
    data: rows,
  });
});

/**
 * POST /api/v2/elections
 * Create an election. Restricted to SUPER_ADMIN.
 */
electionsRouter.post('/', requireSuperAdmin(), async (c) => {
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

  const { code, name, electionType, opensAt, closesAt, status } = body;

  if (!code || !name) {
    return c.json(
      {
        success: false,
        error: { code: 'MISSING_FIELDS', message: 'Fields "code" and "name" are required.' },
      },
      400
    );
  }

  const validTypes = ['general', 'bye_election', 're_run', 'off_cycle'] as const;
  const effectiveType = electionType || 'general';
  if (!validTypes.includes(effectiveType)) {
    return c.json(
      {
        success: false,
        error: {
          code: 'INVALID_ELECTION_TYPE',
          message: `electionType must be one of: ${validTypes.join(', ')}`,
        },
      },
      400
    );
  }

  const validStatuses = ['draft', 'open', 'closed', 'archived'] as const;
  const effectiveStatus = status || 'draft';
  if (!validStatuses.includes(effectiveStatus)) {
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

  // Validate unique code
  const [existing] = await db
    .select()
    .from(elections)
    .where(eq(elections.code, code.trim().toUpperCase()))
    .limit(1);

  if (existing) {
    return c.json(
      {
        success: false,
        error: {
          code: 'ELECTION_CODE_EXISTS',
          message: `An election with code "${code}" already exists.`,
        },
      },
      409
    );
  }

  const electionId = `ELEC-${code.trim().toUpperCase()}`;

  await db.insert(elections).values({
    id: electionId,
    code: code.trim().toUpperCase(),
    name: name.trim(),
    electionType: effectiveType,
    status: effectiveStatus,
    opensAt: opensAt || null,
    closesAt: closesAt || null,
  });

  await authService.logAudit({
    actorId: caller.id,
    action: 'ELECTION_CREATED',
    entityType: 'election',
    entityId: electionId,
    reason: `Created election "${name}" with code ${code}`,
    afterJson: JSON.stringify({ id: electionId, code, name, electionType: effectiveType, status: effectiveStatus }),
  });

  return c.json(
    {
      success: true,
      message: 'Election created successfully.',
      data: {
        id: electionId,
        code: code.trim().toUpperCase(),
        name: name.trim(),
        electionType: effectiveType,
        status: effectiveStatus,
        opensAt: opensAt || null,
        closesAt: closesAt || null,
      },
    },
    201
  );
});

/**
 * GET /api/v2/elections/:id
 * View election details and list associated contests
 */
electionsRouter.get('/:id', async (c) => {
  const electionId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [election] = await db
    .select()
    .from(elections)
    .where(eq(elections.id, electionId))
    .limit(1);

  if (!election) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Election not found.' } },
      404
    );
  }

  const associatedContests = await db
    .select()
    .from(contests)
    .where(eq(contests.electionId, electionId))
    .orderBy(contests.name);

  return c.json({
    success: true,
    data: {
      ...election,
      contestsCount: associatedContests.length,
      contests: associatedContests,
    },
  });
});

/**
 * PATCH /api/v2/elections/:id
 * Update permitted election details. Restricted to SUPER_ADMIN.
 */
electionsRouter.patch('/:id', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const electionId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [existing] = await db
    .select()
    .from(elections)
    .where(eq(elections.id, electionId))
    .limit(1);

  if (!existing) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Election not found.' } },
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

  const { name, electionType, opensAt, closesAt, status } = body;

  const updates: Record<string, any> = {};
  if (name !== undefined) updates.name = String(name).trim();
  if (opensAt !== undefined) updates.opensAt = opensAt;
  if (closesAt !== undefined) updates.closesAt = closesAt;

  if (electionType !== undefined) {
    const validTypes = ['general', 'bye_election', 're_run', 'off_cycle'];
    if (!validTypes.includes(electionType)) {
      return c.json(
        {
          success: false,
          error: {
            code: 'INVALID_ELECTION_TYPE',
            message: `electionType must be one of: ${validTypes.join(', ')}`,
          },
        },
        400
      );
    }
    updates.electionType = electionType;
  }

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

  await db
    .update(elections)
    .set(updates)
    .where(eq(elections.id, electionId));

  await authService.logAudit({
    actorId: caller.id,
    action: 'ELECTION_UPDATED',
    entityType: 'election',
    entityId: electionId,
    reason: `Updated election fields: ${Object.keys(updates).join(', ')}`,
    beforeJson: JSON.stringify(existing),
    afterJson: JSON.stringify({ ...existing, ...updates }),
  });

  const [updated] = await db
    .select()
    .from(elections)
    .where(eq(elections.id, electionId))
    .limit(1);

  return c.json({
    success: true,
    message: 'Election updated successfully.',
    data: updated,
  });
});

/**
 * GET /api/v2/elections/:id/contests
 * List contests for a specific election
 */
electionsRouter.get('/:id/contests', async (c) => {
  const electionId = c.req.param('id');
  const db = createDb(c.env.DB);

  const associatedContests = await db
    .select()
    .from(contests)
    .where(eq(contests.electionId, electionId))
    .orderBy(contests.name);

  return c.json({
    success: true,
    count: associatedContests.length,
    data: associatedContests,
  });
});

/**
 * PATCH /api/v2/elections/:id/status
 * Update election status (convenience route used by Flutter). Restricted to SUPER_ADMIN.
 */
electionsRouter.patch('/:id/status', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const electionId = c.req.param('id');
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

  const { status, reason } = body;
  const validStatuses = ['draft', 'open', 'closed', 'archived'];
  if (!validStatuses.includes(status)) {
    return c.json(
      {
        success: false,
        error: { code: 'INVALID_STATUS', message: `Status must be one of: ${validStatuses.join(', ')}` },
      },
      400
    );
  }

  const [existing] = await db.select().from(elections).where(eq(elections.id, electionId)).limit(1);
  if (!existing) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Election not found.' } }, 404);
  }

  await db.update(elections).set({ status }).where(eq(elections.id, electionId));

  await authService.logAudit({
    actorId: caller.id,
    action: 'ELECTION_STATUS_CHANGED',
    entityType: 'election',
    entityId: electionId,
    reason: reason || `Election status changed to ${status}`,
    beforeJson: JSON.stringify({ status: existing.status }),
    afterJson: JSON.stringify({ status }),
  });

  return c.json({
    success: true,
    message: `Election status changed to ${status}.`,
    data: { id: electionId, status },
  });
});

/**
 * POST /api/v2/elections/:id/contests
 * Create a new contest under this election. Restricted to SUPER_ADMIN.
 */
electionsRouter.post('/:id/contests', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const electionId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [election] = await db.select().from(elections).where(eq(elections.id, electionId)).limit(1);
  if (!election) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Election not found.' } }, 404);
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

  const { code, name, contestType, geographicScope, stateCode, lgaCode, wardCode, status } = body;

  if (!code || !name || !contestType || !geographicScope) {
    return c.json(
      {
        success: false,
        error: {
          code: 'MISSING_FIELDS',
          message: 'Fields code, name, contestType, and geographicScope are required.',
        },
      },
      400
    );
  }

  // Geographic validation
  const normState = stateCode ? stateCode.toUpperCase() : null;
  const normLga = lgaCode ? String(lgaCode).padStart(2, '0') : null;
  const normWard = wardCode ? String(wardCode).padStart(2, '0') : null;

  if (geographicScope === 'national') {
    if (normState || normLga || normWard) {
      return c.json(
        {
          success: false,
          error: { code: 'INVALID_JURISDICTION', message: 'National contests cannot have state, LGA, or ward codes.' },
        },
        400
      );
    }
  } else if (geographicScope === 'state') {
    if (!normState || normLga || normWard) {
      return c.json(
        {
          success: false,
          error: { code: 'INVALID_JURISDICTION', message: 'State contests require stateCode only.' },
        },
        400
      );
    }
    const [st] = await db.select().from(states).where(eq(states.code, normState)).limit(1);
    if (!st) {
      return c.json(
        { success: false, error: { code: 'INVALID_GEOGRAPHY', message: `State ${normState} does not exist.` } },
        400
      );
    }
  }

  // Check code uniqueness
  const contestCode = code.trim().toUpperCase();
  const [existing] = await db.select().from(contests).where(eq(contests.code, contestCode)).limit(1);
  if (existing) {
    return c.json(
      { success: false, error: { code: 'CONTEST_EXISTS', message: `Contest with code "${contestCode}" already exists.` } },
      409
    );
  }

  const contestId = `CONT-${contestCode}`;
  await db.insert(contests).values({
    id: contestId,
    electionId,
    code: contestCode,
    name: name.trim(),
    contestType,
    geographicScope,
    stateCode: normState,
    lgaCode: normLga,
    wardCode: normWard,
    status: status || 'draft',
  });

  await authService.logAudit({
    actorId: caller.id,
    action: 'CONTEST_CREATED',
    entityType: 'contest',
    entityId: contestId,
    reason: `Created contest "${name}" (${contestCode}) under election ${electionId}`,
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
        stateCode: normState,
        status: status || 'draft',
      },
    },
    201
  );
});

/**
 * GET /api/v2/elections/:id/assignments
 * List administrative assignments for this election
 */
electionsRouter.get('/:id/assignments', async (c) => {
  const electionId = c.req.param('id');
  const db = createDb(c.env.DB);

  const rows = await db
    .select()
    .from(userAssignments)
    .where(and(eq(userAssignments.electionId, electionId), eq(userAssignments.isActive, 1)))
    .orderBy(userAssignments.role, userAssignments.createdAt);

  return c.json({
    success: true,
    count: rows.length,
    data: rows,
  });
});

/**
 * DELETE /api/v2/elections/:id
 * Delete election with data integrity enforcement. Restricted to SUPER_ADMIN.
 */
electionsRouter.delete('/:id', requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const electionId = c.req.param('id');
  const db = createDb(c.env.DB);

  const [election] = await db.select().from(elections).where(eq(elections.id, electionId)).limit(1);
  if (!election) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Election not found.' } }, 404);
  }

  // Data Integrity: Check for existing submissions associated with any contests in this election
  const electionContests = await db.select({ id: contests.id }).from(contests).where(eq(contests.electionId, electionId));
  if (electionContests.length > 0) {
    const contestIds = electionContests.map((c) => c.id);
    const existingSubmissions = await db
      .select({ id: resultSubmissions.id })
      .from(resultSubmissions)
      .where(sql`${resultSubmissions.contestId} IN (${sql.join(contestIds.map((id) => sql`${id}`), sql`, `)})`)
      .limit(1);

    if (existingSubmissions.length > 0) {
      return c.json(
        {
          success: false,
          error: {
            code: 'CANNOT_DELETE_ELECTION_WITH_RESULTS',
            message: 'Cannot delete election with existing result submissions. Use status "archived" instead.',
          },
        },
        409
      );
    }
  }

  // If no submissions exist, remove election
  await db.delete(elections).where(eq(elections.id, electionId));

  await authService.logAudit({
    actorId: caller.id,
    action: 'ELECTION_DELETED',
    entityType: 'election',
    entityId: electionId,
    reason: `Deleted election ${electionId} (${election.name})`,
  });

  return c.json({
    success: true,
    message: 'Election successfully deleted.',
  });
});
