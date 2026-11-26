// backend/src/features/parties/router.ts
// Political Parties Master Registry Endpoints (/api/v2/parties)

import { Hono } from 'hono';
import { eq, and, like, or } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { requireSuperAdmin } from '../../middleware/rbac';
import { parties, contestParties, contests } from '../../database/schema/elections';

export const partiesRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

/**
 * GET /api/v2/parties
 * List registered political parties (Public reference data)
 */
partiesRouter.get('/', async (c) => {
  const db = createDb(c.env.DB);

  const search = c.req.query('search')?.trim();
  const activeOnly = c.req.query('active') !== 'false';

  const conditions = [];
  if (activeOnly) {
    conditions.push(eq(parties.isActive, 1));
  }
  if (search) {
    conditions.push(like(parties.name, `%${search}%`));
  }

  const rows = await db
    .select()
    .from(parties)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(parties.displayOrder, parties.code);

  return c.json({
    success: true,
    count: rows.length,
    data: rows,
  });
});

/**
 * GET /api/v2/parties/:id
 * View party details and participating contests
 */
partiesRouter.get('/:id', async (c) => {
  const targetParam = c.req.param('id');
  if (!targetParam) {
    return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'Party ID or code required.' } }, 400);
  }
  const db = createDb(c.env.DB);

  const [party] = await db
    .select()
    .from(parties)
    .where(or(eq(parties.id, targetParam), eq(parties.code, targetParam.toUpperCase())))
    .limit(1);

  if (!party) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Political party not found.' } },
      404
    );
  }

  const activeContests = await db
    .select({
      contestId: contests.id,
      contestCode: contests.code,
      contestName: contests.name,
      contestType: contests.contestType,
      geographicScope: contests.geographicScope,
      stateCode: contests.stateCode,
    })
    .from(contestParties)
    .innerJoin(contests, eq(contestParties.contestId, contests.id))
    .where(and(eq(contestParties.partyId, party.id), eq(contestParties.isActive, 1)));

  return c.json({
    success: true,
    data: {
      ...party,
      activeContestsCount: activeContests.length,
      contests: activeContests,
    },
  });
});

/**
 * POST /api/v2/parties
 * Register a new political party. Restricted to SUPER_ADMIN.
 */
partiesRouter.post('/', authMiddleware, requireSuperAdmin(), async (c) => {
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

  const { code, name, registrationCode, displayOrder } = body;

  if (!code || !name) {
    return c.json(
      {
        success: false,
        error: { code: 'MISSING_FIELDS', message: 'Fields "code" and "name" are required.' },
      },
      400
    );
  }

  const partyCode = code.trim().toUpperCase();

  const [existing] = await db
    .select()
    .from(parties)
    .where(eq(parties.code, partyCode))
    .limit(1);

  if (existing) {
    return c.json(
      {
        success: false,
        error: { code: 'PARTY_EXISTS', message: `Party with code "${partyCode}" already exists.` },
      },
      409
    );
  }

  const partyId = `party-${partyCode.toLowerCase()}`;

  await db.insert(parties).values({
    id: partyId,
    code: partyCode,
    name: name.trim(),
    registrationCode: registrationCode ? String(registrationCode).trim() : null,
    displayOrder: Number(displayOrder) || 99,
    isActive: 1,
  });

  await authService.logAudit({
    actorId: caller.id,
    action: 'PARTY_REGISTERED',
    entityType: 'party',
    entityId: partyId,
    reason: `Registered political party ${partyCode} (${name})`,
  });

  return c.json(
    {
      success: true,
      message: 'Political party registered successfully.',
      data: {
        id: partyId,
        code: partyCode,
        name: name.trim(),
        registrationCode: registrationCode || null,
        isActive: 1,
      },
    },
    201
  );
});

/**
 * PATCH /api/v2/parties/:id
 * Update political party details. Restricted to SUPER_ADMIN.
 */
partiesRouter.patch('/:id', authMiddleware, requireSuperAdmin(), async (c) => {
  const caller = c.get('user');
  const authService = c.get('authService');
  const targetParam = c.req.param('id');
  if (!targetParam) {
    return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'Party ID or code required.' } }, 400);
  }
  const db = createDb(c.env.DB);

  const [existing] = await db
    .select()
    .from(parties)
    .where(or(eq(parties.id, targetParam), eq(parties.code, targetParam.toUpperCase())))
    .limit(1);

  if (!existing) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: 'Political party not found.' } },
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

  const { name, code, registrationCode, isActive, displayOrder } = body;
  const updates: Record<string, any> = {};

  if (name !== undefined) updates.name = String(name).trim();
  if (code !== undefined) updates.code = String(code).trim().toUpperCase();
  if (registrationCode !== undefined) updates.registrationCode = registrationCode ? String(registrationCode).trim() : null;
  if (isActive !== undefined) updates.isActive = isActive ? 1 : 0;
  if (displayOrder !== undefined) updates.displayOrder = Number(displayOrder);

  if (Object.keys(updates).length === 0) {
    return c.json(
      { success: false, error: { code: 'NO_UPDATES', message: 'No valid update fields provided.' } },
      400
    );
  }

  // If changing code, verify uniqueness
  if (updates.code && updates.code !== existing.code) {
    const [dup] = await db.select().from(parties).where(eq(parties.code, updates.code)).limit(1);
    if (dup && dup.id !== existing.id) {
      return c.json(
        { success: false, error: { code: 'PARTY_EXISTS', message: `Party with code "${updates.code}" already exists.` } },
        409
      );
    }
  }

  await db
    .update(parties)
    .set(updates)
    .where(eq(parties.id, existing.id));

  await authService.logAudit({
    actorId: caller.id,
    action: 'PARTY_UPDATED',
    entityType: 'party',
    entityId: existing.id,
    reason: `Updated party fields: ${Object.keys(updates).join(', ')}`,
    beforeJson: JSON.stringify(existing),
    afterJson: JSON.stringify({ ...existing, ...updates }),
  });

  const [updated] = await db
    .select()
    .from(parties)
    .where(eq(parties.id, existing.id))
    .limit(1);

  return c.json({
    success: true,
    message: 'Political party updated successfully.',
    data: updated,
  });
});
