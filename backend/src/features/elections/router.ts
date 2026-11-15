// backend/src/features/elections/router.ts
// Phase 3 Election Management Endpoints (/api/v2/elections)

import { Hono } from 'hono';
import { eq, desc, and, like } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { requireSuperAdmin } from '../../middleware/rbac';
import { elections, contests } from '../../database/schema/elections';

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
