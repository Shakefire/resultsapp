// backend/src/features/collation/router.ts
import { Hono } from 'hono';
import type { Env } from '../../types/env';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import { createDb } from '../../database/client';
import { CollationService } from './service';
import { hasRole, isSuperAdmin, hasGeographicAuthority } from '../../middleware/rbac';
import { collationAnomalies } from '../../database/schema/collation';
import { eq } from 'drizzle-orm';

export const collationRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

// All collation endpoints require authentication
collationRouter.use('*', authMiddleware);

/**
 * GET /api/v2/collation/overview
 * Role-scoped collation overview
 */
collationRouter.get('/overview', async (c) => {
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const data = await service.getOverview(callerAssignments);
    return c.json({
      success: true,
      data,
    });
  } catch (err: any) {
    return c.json(
      {
        success: false,
        error: { code: 'COLLATION_OVERVIEW_ERROR', message: err.message },
      },
      500
    );
  }
});

/**
 * GET /api/v2/collation/contests/:contestId
 * Aggregated figures for a specific contest, scoped to caller
 */
collationRouter.get('/contests/:contestId', async (c) => {
  const contestId = c.req.param('contestId');
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const aggregate = await service.getContestAggregate(contestId, callerAssignments);
    if (!aggregate) {
      return c.json(
        {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `No collation aggregate found for contest '${contestId}' within your assigned scope.`,
          },
        },
        404
      );
    }

    return c.json({
      success: true,
      data: aggregate,
    });
  } catch (err: any) {
    return c.json(
      {
        success: false,
        error: { code: 'COLLATION_AGGREGATE_ERROR', message: err.message },
      },
      500
    );
  }
});

/**
 * GET /api/v2/collation/contests/:contestId/breakdown
 * Hierarchical drill-down breakdown (National -> States, State -> LGAs, LGA -> Wards, Ward -> Polling Units)
 */
collationRouter.get('/contests/:contestId/breakdown', async (c) => {
  const contestId = c.req.param('contestId');
  const callerAssignments = c.get('assignments') || [];
  const stateCode = c.req.query('stateCode')?.toUpperCase();
  const lgaCode = c.req.query('lgaCode');
  const wardCode = c.req.query('wardCode');

  // Verify geographic authority
  if (!isSuperAdmin(callerAssignments)) {
    const target = {
      stateCode: stateCode || null,
      lgaCode: lgaCode || null,
      wardCode: wardCode || null,
    };

    // If querying specific state/lga/ward, user must have authority over it
    if (stateCode && !hasGeographicAuthority(callerAssignments, target)) {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_GEOGRAPHIC_SCOPE',
            message: `You do not have administrative authority to access collation records for state '${stateCode}'.`,
          },
        },
        403
      );
    }
  }

  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const breakdown = await service.getContestBreakdown(contestId, callerAssignments, {
      stateCode,
      lgaCode,
      wardCode,
    });

    return c.json({
      success: true,
      data: breakdown,
    });
  } catch (err: any) {
    if (err.message === 'FORBIDDEN_SCOPE') {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_GEOGRAPHIC_SCOPE',
            message: 'Access denied: outside your assigned administrative boundary.',
          },
        },
        403
      );
    }
    return c.json(
      {
        success: false,
        error: { code: 'COLLATION_BREAKDOWN_ERROR', message: err.message },
      },
      500
    );
  }
});

/**
 * GET /api/v2/collation/anomalies
 * Lists anomalies within caller's geographic scope
 */
collationRouter.get('/anomalies', async (c) => {
  const callerAssignments = c.get('assignments') || [];
  const contestId = c.req.query('contestId');
  const severity = c.req.query('severity');
  const isResolvedParam = c.req.query('isResolved');

  let isResolved: boolean | undefined = undefined;
  if (isResolvedParam === 'true' || isResolvedParam === '1') isResolved = true;
  if (isResolvedParam === 'false' || isResolvedParam === '0') isResolved = false;

  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const anomalies = await service.getAnomalies(callerAssignments, {
      contestId,
      severity,
      isResolved,
    });

    return c.json({
      success: true,
      count: anomalies.length,
      data: anomalies,
    });
  } catch (err: any) {
    return c.json(
      {
        success: false,
        error: { code: 'COLLATION_ANOMALIES_ERROR', message: err.message },
      },
      500
    );
  }
});

/**
 * POST /api/v2/collation/recalculate
 * Triggers re-aggregation for a contest across all levels
 */
collationRouter.post('/recalculate', async (c) => {
  const callerAssignments = c.get('assignments') || [];

  // Recalculation is an administrative operation
  const isAdmin = hasRole(callerAssignments, [
    'SUPER_ADMIN',
    'STATE_ADMIN',
    'LGA_ADMIN',
    'WARD_SUPERVISOR',
  ]);

  if (!isAdmin) {
    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Only administrative personnel can trigger collation recalculation.',
        },
      },
      403
    );
  }

  const body = await c.req.json().catch(() => ({}));
  const contestId = body.contestId;

  if (!contestId) {
    return c.json(
      {
        success: false,
        error: { code: 'MISSING_FIELD', message: 'contestId is required.' },
      },
      400
    );
  }

  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    await service.recalculateContestAggregates(contestId, {
      triggerReason: 'MANUAL_TRIGGER',
    });

    const updated = await service.getContestAggregate(contestId, callerAssignments);

    return c.json({
      success: true,
      message: `Collation aggregates successfully recalculated for contest '${contestId}'.`,
      data: updated,
    });
  } catch (err: any) {
    return c.json(
      {
        success: false,
        error: { code: 'RECALCULATION_FAILED', message: err.message },
      },
      500
    );
  }
});

/**
 * POST /api/v2/collation/anomalies/:id/resolve
 * Marks a collation anomaly as resolved
 */
collationRouter.post('/anomalies/:id/resolve', async (c) => {
  const anomalyId = c.req.param('id');
  const caller = c.get('user');
  const callerAssignments = c.get('assignments') || [];

  const isAdmin = hasRole(callerAssignments, [
    'SUPER_ADMIN',
    'STATE_ADMIN',
    'LGA_ADMIN',
    'WARD_SUPERVISOR',
  ]);

  if (!isAdmin) {
    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Only administrative personnel can resolve collation anomalies.',
        },
      },
      403
    );
  }

  const db = createDb(c.env.DB);
  const [anomaly] = await db
    .select()
    .from(collationAnomalies)
    .where(eq(collationAnomalies.id, anomalyId))
    .limit(1);

  if (!anomaly) {
    return c.json(
      {
        success: false,
        error: { code: 'NOT_FOUND', message: `Anomaly '${anomalyId}' not found.` },
      },
      404
    );
  }

  // Geographic Authority check
  if (!isSuperAdmin(callerAssignments)) {
    const target = {
      stateCode: anomaly.stateCode,
      lgaCode: anomaly.lgaCode,
      wardCode: anomaly.wardCode,
    };
    if (!hasGeographicAuthority(callerAssignments, target)) {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_GEOGRAPHIC_SCOPE',
            message: 'Cannot resolve anomalies outside your administrative jurisdiction.',
          },
        },
        403
      );
    }
  }

  const now = new Date().toISOString();
  await db
    .update(collationAnomalies)
    .set({
      isResolved: 1,
      resolvedBy: caller.id,
      resolvedAt: now,
    })
    .where(eq(collationAnomalies.id, anomalyId));

  return c.json({
    success: true,
    message: `Anomaly '${anomalyId}' successfully marked as resolved.`,
    data: {
      id: anomalyId,
      isResolved: 1,
      resolvedBy: caller.loginId,
      resolvedAt: now,
    },
  });
});

/**
 * GET /api/v2/collation/elections/:electionId
 * Aggregated figures across all contests in an election
 */
collationRouter.get('/elections/:electionId', async (c) => {
  const electionId = c.req.param('electionId');
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const data = await service.getElectionAggregate(electionId, callerAssignments);
    return c.json({ success: true, data });
  } catch (err: any) {
    return c.json(
      { success: false, error: { code: 'ELECTION_COLLATION_ERROR', message: err.message } },
      500
    );
  }
});

/**
 * GET /api/v2/collation/elections/:electionId/contests/:contestId
 * Aggregated figures for a specific contest in an election
 */
collationRouter.get('/elections/:electionId/contests/:contestId', async (c) => {
  const contestId = c.req.param('contestId');
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const aggregate = await service.getContestAggregate(contestId, callerAssignments);
    if (!aggregate) {
      return c.json(
        {
          success: false,
          error: {
            code: 'NOT_FOUND',
            message: `No collation aggregate found for contest '${contestId}' within your assigned scope.`,
          },
        },
        404
      );
    }
    return c.json({ success: true, data: aggregate });
  } catch (err: any) {
    return c.json(
      { success: false, error: { code: 'CONTEST_COLLATION_ERROR', message: err.message } },
      500
    );
  }
});

/**
 * GET /api/v2/collation/elections/:electionId/completeness
 * Election-level reporting progress & completeness tracking
 */
collationRouter.get('/elections/:electionId/completeness', async (c) => {
  const electionId = c.req.param('electionId');
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const data = await service.getElectionCompleteness(electionId, callerAssignments);
    return c.json({ success: true, data });
  } catch (err: any) {
    return c.json(
      { success: false, error: { code: 'COMPLETENESS_ERROR', message: err.message } },
      500
    );
  }
});

/**
 * GET /api/v2/collation/contests/:contestId/completeness
 * Contest-level reporting progress & completeness tracking
 */
collationRouter.get('/contests/:contestId/completeness', async (c) => {
  const contestId = c.req.param('contestId');
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const data = await service.getContestCompleteness(contestId, callerAssignments);
    return c.json({ success: true, data });
  } catch (err: any) {
    return c.json(
      { success: false, error: { code: 'COMPLETENESS_ERROR', message: err.message } },
      500
    );
  }
});

/**
 * GET /api/v2/collation/national
 * National aggregate figures (SUPER_ADMIN only)
 */
collationRouter.get('/national', async (c) => {
  const contestId = c.req.query('contestId');
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const data = await service.getNationalAggregate(callerAssignments, contestId);
    return c.json({ success: true, data });
  } catch (err: any) {
    if (err.message === 'FORBIDDEN_SCOPE') {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_GEOGRAPHIC_SCOPE',
            message: 'National collation aggregates are restricted to SUPER_ADMIN.',
          },
        },
        403
      );
    }
    return c.json(
      { success: false, error: { code: 'NATIONAL_COLLATION_ERROR', message: err.message } },
      500
    );
  }
});

/**
 * GET /api/v2/collation/states/:stateId
 * State aggregate figures
 */
collationRouter.get('/states/:stateId', async (c) => {
  const stateId = c.req.param('stateId').toUpperCase();
  const contestId = c.req.query('contestId');
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const data = await service.getLevelAggregate('state', stateId, callerAssignments, contestId);
    return c.json({ success: true, data });
  } catch (err: any) {
    if (err.message === 'FORBIDDEN_SCOPE') {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_GEOGRAPHIC_SCOPE',
            message: `You do not have administrative authority to access collation records for state '${stateId}'.`,
          },
        },
        403
      );
    }
    return c.json(
      { success: false, error: { code: 'STATE_COLLATION_ERROR', message: err.message } },
      500
    );
  }
});

/**
 * GET /api/v2/collation/lgas/:lgaId
 * LGA aggregate figures
 */
collationRouter.get('/lgas/:lgaId', async (c) => {
  const lgaId = c.req.param('lgaId');
  const contestId = c.req.query('contestId');
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const data = await service.getLevelAggregate('lga', lgaId, callerAssignments, contestId);
    return c.json({ success: true, data });
  } catch (err: any) {
    if (err.message === 'FORBIDDEN_SCOPE') {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_GEOGRAPHIC_SCOPE',
            message: `You do not have administrative authority to access collation records for LGA '${lgaId}'.`,
          },
        },
        403
      );
    }
    return c.json(
      { success: false, error: { code: 'LGA_COLLATION_ERROR', message: err.message } },
      500
    );
  }
});

/**
 * GET /api/v2/collation/wards/:wardId
 * Ward aggregate figures
 */
collationRouter.get('/wards/:wardId', async (c) => {
  const wardId = c.req.param('wardId');
  const contestId = c.req.query('contestId');
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  try {
    const data = await service.getLevelAggregate('ward', wardId, callerAssignments, contestId);
    return c.json({ success: true, data });
  } catch (err: any) {
    if (err.message === 'FORBIDDEN_SCOPE') {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_GEOGRAPHIC_SCOPE',
            message: `You do not have administrative authority to access collation records for ward '${wardId}'.`,
          },
        },
        403
      );
    }
    return c.json(
      { success: false, error: { code: 'WARD_COLLATION_ERROR', message: err.message } },
      500
    );
  }
});
