// backend/src/features/publication/admin-router.ts
// Administrative Publication Management (/api/v2/admin/publications)

import { Hono } from 'hono';
import { eq, desc } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { isSuperAdmin, hasGeographicAuthority } from '../../middleware/rbac';
import { PublicationService } from './service';
import { contests } from '../../database/schema/elections';

export const adminPublicationsRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

adminPublicationsRouter.use('*', authMiddleware);

/**
 * GET /api/v2/admin/publications
 * Lists publication status across all contests with collation coverage and metrics.
 */
adminPublicationsRouter.get('/', async (c) => {
  const db = createDb(c.env.DB);
  const pubService = new PublicationService(db);
  const electionId = c.req.query('electionId');

  try {
    const list = await pubService.listPublications(electionId);
    return c.json({
      success: true,
      count: list.length,
      data: list,
    });
  } catch (err: any) {
    return c.json(
      { success: false, error: { code: 'PUBLICATION_LIST_FAILED', message: err.message } },
      500
    );
  }
});

/**
 * POST /api/v2/admin/publications/:contestId/publish
 * Authorizes and publishes a contest result.
 * Restricted to SUPER_ADMIN (any contest) or STATE_ADMIN (contests within their state).
 */
adminPublicationsRouter.post('/:contestId/publish', async (c) => {
  const caller = c.get('user');
  const assignments = c.get('assignments');
  const authService = c.get('authService');
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');

  const [contest] = await db
    .select()
    .from(contests)
    .where(eq(contests.id, contestId))
    .limit(1);

  if (!contest) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Contest '${contestId}' not found.` } },
      404
    );
  }

  // Geographic / Role check
  if (!isSuperAdmin(assignments)) {
    if (contest.geographicScope === 'national') {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_NATIONAL_PUBLICATION',
            message: 'Only SUPER_ADMIN is authorized to publish national contests.',
          },
        },
        403
      );
    }

    if (!contest.stateCode || !hasGeographicAuthority(assignments, { stateCode: contest.stateCode })) {
      return c.json(
        {
          success: false,
          error: {
            code: 'GEOGRAPHIC_SCOPE_FORBIDDEN',
            message: 'You lack administrative authority to publish results for this contest.',
          },
        },
        403
      );
    }
  }

  let body: any = {};
  try {
    body = await c.req.json();
  } catch {
    // Body is optional
  }

  const pubService = new PublicationService(db);
  try {
    const result = await pubService.publishContest(contestId, caller.id, body.notes);

    // Audit log
    await authService.logAudit({
      actorId: caller.id,
      action: 'CONTEST_PUBLISHED',
      entityType: 'contest',
      entityId: contestId,
      reason: `Contest '${contest.name}' officially published by ${caller.loginId}`,
      afterJson: JSON.stringify(result),
    });

    return c.json({
      success: true,
      message: `Contest '${contest.name}' has been successfully published.`,
      data: result,
    });
  } catch (err: any) {
    const code = err.message.startsWith('NO_COLLATED_RESULTS')
      ? 'NO_COLLATED_RESULTS'
      : 'PUBLICATION_FAILED';
    const status = code === 'NO_COLLATED_RESULTS' ? 400 : 500;
    return c.json({ success: false, error: { code, message: err.message } }, status);
  }
});

/**
 * POST /api/v2/admin/publications/:contestId/unpublish
 * Retracts / unpublishes a contest with mandatory justification reason.
 */
adminPublicationsRouter.post('/:contestId/unpublish', async (c) => {
  const caller = c.get('user');
  const assignments = c.get('assignments');
  const authService = c.get('authService');
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');

  const [contest] = await db
    .select()
    .from(contests)
    .where(eq(contests.id, contestId))
    .limit(1);

  if (!contest) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Contest '${contestId}' not found.` } },
      404
    );
  }

  // Geographic / Role check
  if (!isSuperAdmin(assignments)) {
    if (contest.geographicScope === 'national') {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_NATIONAL_UNPUBLICATION',
            message: 'Only SUPER_ADMIN is authorized to unpublish national contests.',
          },
        },
        403
      );
    }

    if (!contest.stateCode || !hasGeographicAuthority(assignments, { stateCode: contest.stateCode })) {
      return c.json(
        {
          success: false,
          error: {
            code: 'GEOGRAPHIC_SCOPE_FORBIDDEN',
            message: 'You lack administrative authority to unpublish results for this contest.',
          },
        },
        403
      );
    }
  }

  let body: any = {};
  try {
    body = await c.req.json();
  } catch {
    return c.json(
      { success: false, error: { code: 'INVALID_JSON', message: 'Malformed JSON payload.' } },
      400
    );
  }

  const { reason } = body;
  if (!reason || typeof reason !== 'string' || reason.trim().length === 0) {
    return c.json(
      {
        success: false,
        error: { code: 'REASON_REQUIRED', message: 'Unpublishing requires an official documented reason.' },
      },
      400
    );
  }

  const pubService = new PublicationService(db);
  try {
    const result = await pubService.unpublishContest(contestId, caller.id, reason);

    // Audit log
    await authService.logAudit({
      actorId: caller.id,
      action: 'CONTEST_UNPUBLISHED',
      entityType: 'contest',
      entityId: contestId,
      reason: `Contest '${contest.name}' unpublished by ${caller.loginId}. Reason: ${reason}`,
      afterJson: JSON.stringify(result),
    });

    return c.json({
      success: true,
      message: `Contest '${contest.name}' has been retracted and unpublished.`,
      data: result,
    });
  } catch (err: any) {
    const code = err.message.startsWith('NOT_PUBLISHED') ? 'NOT_PUBLISHED' : 'UNPUBLISH_FAILED';
    const status = code === 'NOT_PUBLISHED' ? 400 : 500;
    return c.json({ success: false, error: { code, message: err.message } }, status);
  }
});

/**
 * GET /api/v2/admin/publications/:contestId/history
 * Returns the publication and transparency history for the contest.
 */
adminPublicationsRouter.get('/:contestId/history', async (c) => {
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');
  const pubService = new PublicationService(db);

  try {
    const history = await pubService.getContestHistory(contestId);
    return c.json({
      success: true,
      contestId,
      count: history.length,
      data: history,
    });
  } catch (err: any) {
    return c.json(
      { success: false, error: { code: 'HISTORY_FETCH_FAILED', message: err.message } },
      500
    );
  }
});
