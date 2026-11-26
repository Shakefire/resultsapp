// backend/src/features/admin/router.ts
// Administrative Governance, Polling Unit Administration, and Role-Scoped Views (/api/v2/admin)

import { Hono } from 'hono';
import { desc, eq, and, sql, inArray } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import { authMiddleware, type AuthVariables } from '../../middleware/auth';
import {
  requireSuperAdmin,
  enforceResultModificationRuleA,
  isSuperAdmin,
} from '../../middleware/rbac';
import { auditEvents, adminNotifications } from '../../database/schema/audit';
import { states, lgas, wards, pollingUnits } from '../../database/schema/geography';
import { elections, contests, parties } from '../../database/schema/elections';
import { users, userAssignments } from '../../database/schema/users';
import { resultCorrections } from '../../database/schema/results';
import { collationAnomalies } from '../../database/schema/collation';
import { evidenceFiles } from '../../database/schema/evidence';
import { handleResultCorrection } from '../results/router';
import { adminPublicationsRouter } from '../publication/admin-router';
import { usersRouter } from '../users/router';
import { CollationService } from '../collation/service';

export const adminRouter = new Hono<{ Bindings: Env; Variables: AuthVariables }>();

adminRouter.use('*', authMiddleware);
adminRouter.route('/publications', adminPublicationsRouter);
adminRouter.route('/users', usersRouter);

/**
 * Assesses latitude and longitude coordinates for anomalies
 */
function assessCoordinates(lat: number | null, lon: number | null) {
  if (lat === null || lon === null) {
    return {
      hasCoordinates: false,
      coordinatesStatus: 'missing',
      hasCoordinateAnomaly: false,
    };
  }
  // Nigeria geographical bounds: ~4.0°N to 14.0°N, ~2.5°E to 15.0°E
  const isAnomaly =
    lat < 4.0 || lat > 14.0 || lon < 2.5 || lon > 15.0 || (lat === 0 && lon === 0);
  return {
    hasCoordinates: true,
    coordinatesStatus: isAnomaly ? 'anomaly' : 'geocoded',
    hasCoordinateAnomaly: isAnomaly,
  };
}

/**
 * GET /api/v2/admin/audit-logs
 * Tamper-evident security audit log query. Strictly SUPER_ADMIN only.
 */
adminRouter.get('/audit-logs', requireSuperAdmin(), async (c) => {
  const db = createDb(c.env.DB);

  const actorId = c.req.query('actorId');
  const action = c.req.query('action');
  const entityType = c.req.query('entityType');
  const limit = Math.min(Number(c.req.query('limit')) || 50, 100);
  const offset = Number(c.req.query('offset')) || 0;

  const conditions = [];
  if (actorId) conditions.push(eq(auditEvents.actorId, actorId));
  if (action) conditions.push(eq(auditEvents.action, action));
  if (entityType) conditions.push(eq(auditEvents.entityType, entityType));

  const logs = await db
    .select()
    .from(auditEvents)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(auditEvents.createdAt))
    .limit(limit)
    .offset(offset);

  return c.json({
    success: true,
    count: logs.length,
    data: logs,
  });
});

/**
 * GET /api/v2/admin/polling-units
 * Browse, search, and administer polling units with hierarchy filtering and assignment visibility
 */
adminRouter.get('/polling-units', async (c) => {
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);

  const reqState = c.req.query('stateCode')?.trim().toUpperCase();
  const reqLga = c.req.query('lgaCode') ? String(c.req.query('lgaCode')).padStart(2, '0') : null;
  const reqWard = c.req.query('wardCode') ? String(c.req.query('wardCode')).padStart(2, '0') : null;
  const search = c.req.query('search')?.trim();
  const electionId = c.req.query('electionId')?.trim();
  const limit = Math.min(Number(c.req.query('limit')) || 50, 200);
  const offset = Number(c.req.query('offset')) || 0;

  // 1. Enforce jurisdictional boundaries based on caller's role
  const isSuper = isSuperAdmin(callerAssignments);
  const stateAdmin = callerAssignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
  const lgaAdmin = callerAssignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
  const wardSup = callerAssignments.find((a) => a.isActive && a.role === 'WARD_SUPERVISOR');
  const poOfficer = callerAssignments.find((a) => a.isActive && a.role === 'ELECTION_OFFICER');

  const conditions = [];

  if (isSuper) {
    if (reqState) conditions.push(eq(pollingUnits.stateCode, reqState));
    if (reqLga) conditions.push(eq(pollingUnits.lgaCode, reqLga));
    if (reqWard) conditions.push(eq(pollingUnits.wardCode, reqWard));
  } else if (stateAdmin && stateAdmin.stateCode) {
    if (reqState && reqState !== stateAdmin.stateCode) {
      return c.json(
        {
          success: false,
          error: { code: 'FORBIDDEN', message: `Access denied. Restricted to assigned state "${stateAdmin.stateCode}".` },
        },
        403
      );
    }
    conditions.push(eq(pollingUnits.stateCode, stateAdmin.stateCode));
    if (reqLga) conditions.push(eq(pollingUnits.lgaCode, reqLga));
    if (reqWard) conditions.push(eq(pollingUnits.wardCode, reqWard));
  } else if (lgaAdmin && lgaAdmin.stateCode && lgaAdmin.lgaCode) {
    if (
      (reqState && reqState !== lgaAdmin.stateCode) ||
      (reqLga && reqLga !== lgaAdmin.lgaCode)
    ) {
      return c.json(
        {
          success: false,
          error: { code: 'FORBIDDEN', message: `Access denied. Restricted to LGA "${lgaAdmin.lgaCode}" in State "${lgaAdmin.stateCode}".` },
        },
        403
      );
    }
    conditions.push(
      and(eq(pollingUnits.stateCode, lgaAdmin.stateCode), eq(pollingUnits.lgaCode, lgaAdmin.lgaCode))
    );
    if (reqWard) conditions.push(eq(pollingUnits.wardCode, reqWard));
  } else if (wardSup && wardSup.stateCode && wardSup.lgaCode && wardSup.wardCode) {
    if (
      (reqState && reqState !== wardSup.stateCode) ||
      (reqLga && reqLga !== wardSup.lgaCode) ||
      (reqWard && reqWard !== wardSup.wardCode)
    ) {
      return c.json(
        {
          success: false,
          error: { code: 'FORBIDDEN', message: 'Access denied. Restricted to assigned ward jurisdiction.' },
        },
        403
      );
    }
    conditions.push(
      and(
        eq(pollingUnits.stateCode, wardSup.stateCode),
        eq(pollingUnits.lgaCode, wardSup.lgaCode),
        eq(pollingUnits.wardCode, wardSup.wardCode)
      )
    );
  } else if (poOfficer && poOfficer.stateCode && poOfficer.lgaCode && poOfficer.wardCode && poOfficer.pollingUnitCode) {
    conditions.push(
      and(
        eq(pollingUnits.stateCode, poOfficer.stateCode),
        eq(pollingUnits.lgaCode, poOfficer.lgaCode),
        eq(pollingUnits.wardCode, poOfficer.wardCode),
        eq(pollingUnits.code, poOfficer.pollingUnitCode)
      )
    );
  } else {
    return c.json(
      { success: false, error: { code: 'FORBIDDEN', message: 'No active jurisdictional assignment.' } },
      403
    );
  }

  if (search) {
    conditions.push(
      sql`(${pollingUnits.name} LIKE ${`%${search}%`} OR ${pollingUnits.delimitationCode} LIKE ${`%${search}%`})`
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const countRow = await db
    .select({ total: sql<number>`count(*)` })
    .from(pollingUnits)
    .where(whereClause);

  const total = countRow[0]?.total || 0;

  const rawUnits = await db
    .select()
    .from(pollingUnits)
    .where(whereClause)
    .orderBy(pollingUnits.delimitationCode)
    .limit(limit)
    .offset(offset);

  // If electionId is passed, find assigned election officers
  let officerMap: Map<string, Array<{ userId: string; fullName: string; loginId: string }>> = new Map();
  if (electionId && rawUnits.length > 0) {
    const puCodes = rawUnits.map((u) => u.code);
    const assignedOfficers = await db
      .select({
        pollingUnitCode: userAssignments.pollingUnitCode,
        userId: users.id,
        fullName: users.fullName,
        loginId: users.loginId,
      })
      .from(userAssignments)
      .innerJoin(users, eq(userAssignments.userId, users.id))
      .where(
        and(
          eq(userAssignments.role, 'ELECTION_OFFICER'),
          eq(userAssignments.isActive, 1),
          eq(userAssignments.electionId, electionId),
          inArray(userAssignments.pollingUnitCode, puCodes)
        )
      );

    for (const off of assignedOfficers) {
      if (off.pollingUnitCode) {
        if (!officerMap.has(off.pollingUnitCode)) {
          officerMap.set(off.pollingUnitCode, []);
        }
        officerMap.get(off.pollingUnitCode)!.push({
          userId: off.userId,
          fullName: off.fullName,
          loginId: off.loginId,
        });
      }
    }
  }

  const data = rawUnits.map((pu) => {
    const coordAudit = assessCoordinates(pu.latitude, pu.longitude);
    return {
      id: pu.delimitationCode || `${pu.stateCode}-${pu.lgaCode}-${pu.wardCode}-${pu.code}`,
      code: pu.code,
      name: pu.name,
      delimitationCode: pu.delimitationCode,
      stateCode: pu.stateCode,
      lgaCode: pu.lgaCode,
      wardCode: pu.wardCode,
      latitude: pu.latitude,
      longitude: pu.longitude,
      coordinatesStatus: coordAudit.coordinatesStatus,
      hasCoordinateAnomaly: coordAudit.hasCoordinateAnomaly,
      assignedOfficers: officerMap.get(pu.code) || [],
    };
  });

  return c.json({
    success: true,
    total,
    count: data.length,
    limit,
    offset,
    data,
  });
});

/**
 * GET /api/v2/admin/overview
 * Role-scoped administrative overview tailored to caller's active jurisdiction
 */
adminRouter.get('/overview', async (c) => {
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);

  // 1. SUPER_ADMIN Overview
  if (isSuperAdmin(callerAssignments)) {
    const [electionsCount] = await db.select({ c: sql<number>`count(*)` }).from(elections);
    const [activeElectionsCount] = await db
      .select({ c: sql<number>`count(*)` })
      .from(elections)
      .where(eq(elections.status, 'open'));
    const [contestsCount] = await db.select({ c: sql<number>`count(*)` }).from(contests);
    const [partiesCount] = await db.select({ c: sql<number>`count(*)` }).from(parties);
    const [pusCount] = await db.select({ c: sql<number>`count(*)` }).from(pollingUnits);
    const [usersCount] = await db.select({ c: sql<number>`count(*)` }).from(users);
    const [assignmentsCount] = await db
      .select({ c: sql<number>`count(*)` })
      .from(userAssignments)
      .where(eq(userAssignments.isActive, 1));
    const [auditCount] = await db.select({ c: sql<number>`count(*)` }).from(auditEvents);

    return c.json({
      success: true,
      role: 'SUPER_ADMIN',
      jurisdiction: { scope: 'national' },
      overview: {
        totalElections: electionsCount.c,
        activeElections: activeElectionsCount.c,
        totalContests: contestsCount.c,
        registeredParties: partiesCount.c,
        totalStates: 37,
        totalLgas: 774,
        totalWards: 8809,
        totalPollingUnits: pusCount.c,
        totalUsers: usersCount.c,
        totalActiveDutyAssignments: assignmentsCount.c,
        totalAuditEventsLogged: auditCount.c,
      },
    });
  }

  // 2. STATE_ADMIN Overview
  const stateAdmin = callerAssignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
  if (stateAdmin && stateAdmin.stateCode) {
    const [stateRow] = await db.select().from(states).where(eq(states.code, stateAdmin.stateCode)).limit(1);
    const [lgasCount] = await db
      .select({ c: sql<number>`count(*)` })
      .from(lgas)
      .where(eq(lgas.stateCode, stateAdmin.stateCode));
    const [wardsCount] = await db
      .select({ c: sql<number>`count(*)` })
      .from(wards)
      .where(eq(wards.stateCode, stateAdmin.stateCode));
    const [pusCount] = await db
      .select({ c: sql<number>`count(*)` })
      .from(pollingUnits)
      .where(eq(pollingUnits.stateCode, stateAdmin.stateCode));
    const [contestsCount] = await db
      .select({ c: sql<number>`count(*)` })
      .from(contests)
      .where(
        sql`(${contests.geographicScope} = 'national' OR ${contests.stateCode} = ${stateAdmin.stateCode})`
      );
    const [staffCount] = await db
      .select({ c: sql<number>`count(DISTINCT ${userAssignments.userId})` })
      .from(userAssignments)
      .where(and(eq(userAssignments.stateCode, stateAdmin.stateCode), eq(userAssignments.isActive, 1)));

    return c.json({
      success: true,
      role: 'STATE_ADMIN',
      jurisdiction: {
        scope: 'state',
        stateCode: stateAdmin.stateCode,
        stateName: stateRow?.name || stateAdmin.stateCode,
      },
      overview: {
        lgasInState: lgasCount.c,
        wardsInState: wardsCount.c,
        pollingUnitsInState: pusCount.c,
        applicableContests: contestsCount.c,
        assignedStaffInState: staffCount.c,
      },
    });
  }

  // 3. LGA_ADMIN Overview
  const lgaAdmin = callerAssignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
  if (lgaAdmin && lgaAdmin.stateCode && lgaAdmin.lgaCode) {
    const [lgaRow] = await db
      .select()
      .from(lgas)
      .where(and(eq(lgas.stateCode, lgaAdmin.stateCode), eq(lgas.code, lgaAdmin.lgaCode)))
      .limit(1);
    const [wardsCount] = await db
      .select({ c: sql<number>`count(*)` })
      .from(wards)
      .where(and(eq(wards.stateCode, lgaAdmin.stateCode), eq(wards.code, lgaAdmin.lgaCode)));
    const [pusCount] = await db
      .select({ c: sql<number>`count(*)` })
      .from(pollingUnits)
      .where(
        and(eq(pollingUnits.stateCode, lgaAdmin.stateCode), eq(pollingUnits.lgaCode, lgaAdmin.lgaCode))
      );
    const [staffCount] = await db
      .select({ c: sql<number>`count(DISTINCT ${userAssignments.userId})` })
      .from(userAssignments)
      .where(
        and(
          eq(userAssignments.stateCode, lgaAdmin.stateCode),
          eq(userAssignments.lgaCode, lgaAdmin.lgaCode),
          eq(userAssignments.isActive, 1)
        )
      );

    return c.json({
      success: true,
      role: 'LGA_ADMIN',
      jurisdiction: {
        scope: 'lga',
        stateCode: lgaAdmin.stateCode,
        lgaCode: lgaAdmin.lgaCode,
        lgaName: lgaRow?.name || lgaAdmin.lgaCode,
      },
      overview: {
        wardsInLga: wardsCount.c,
        pollingUnitsInLga: pusCount.c,
        assignedStaffInLga: staffCount.c,
      },
    });
  }

  // 4. WARD_SUPERVISOR Overview
  const wardSup = callerAssignments.find((a) => a.isActive && a.role === 'WARD_SUPERVISOR');
  if (wardSup && wardSup.stateCode && wardSup.lgaCode && wardSup.wardCode) {
    const [wardRow] = await db
      .select()
      .from(wards)
      .where(
        and(
          eq(wards.stateCode, wardSup.stateCode),
          eq(wards.lgaCode, wardSup.lgaCode),
          eq(wards.code, wardSup.wardCode)
        )
      )
      .limit(1);
    const [pusCount] = await db
      .select({ c: sql<number>`count(*)` })
      .from(pollingUnits)
      .where(
        and(
          eq(pollingUnits.stateCode, wardSup.stateCode),
          eq(pollingUnits.lgaCode, wardSup.lgaCode),
          eq(pollingUnits.wardCode, wardSup.wardCode)
        )
      );
    const [officersCount] = await db
      .select({ c: sql<number>`count(DISTINCT ${userAssignments.userId})` })
      .from(userAssignments)
      .where(
        and(
          eq(userAssignments.stateCode, wardSup.stateCode),
          eq(userAssignments.lgaCode, wardSup.lgaCode),
          eq(userAssignments.wardCode, wardSup.wardCode),
          eq(userAssignments.role, 'ELECTION_OFFICER'),
          eq(userAssignments.isActive, 1)
        )
      );

    return c.json({
      success: true,
      role: 'WARD_SUPERVISOR',
      jurisdiction: {
        scope: 'ward',
        stateCode: wardSup.stateCode,
        lgaCode: wardSup.lgaCode,
        wardCode: wardSup.wardCode,
        wardName: wardRow?.name || wardSup.wardCode,
      },
      overview: {
        pollingUnitsInWard: pusCount.c,
        assignedElectionOfficers: officersCount.c,
      },
    });
  }

  // 5. ELECTION_OFFICER Overview
  const poOfficer = callerAssignments.find((a) => a.isActive && a.role === 'ELECTION_OFFICER');
  if (poOfficer && poOfficer.stateCode && poOfficer.lgaCode && poOfficer.wardCode && poOfficer.pollingUnitCode) {
    const [puRow] = await db
      .select()
      .from(pollingUnits)
      .where(
        and(
          eq(pollingUnits.stateCode, poOfficer.stateCode),
          eq(pollingUnits.lgaCode, poOfficer.lgaCode),
          eq(pollingUnits.wardCode, poOfficer.wardCode),
          eq(pollingUnits.code, poOfficer.pollingUnitCode)
        )
      )
      .limit(1);

    const coordAudit = puRow ? assessCoordinates(puRow.latitude, puRow.longitude) : null;

    return c.json({
      success: true,
      role: 'ELECTION_OFFICER',
      jurisdiction: {
        scope: 'polling_unit',
        stateCode: poOfficer.stateCode,
        lgaCode: poOfficer.lgaCode,
        wardCode: poOfficer.wardCode,
        pollingUnitCode: poOfficer.pollingUnitCode,
      },
      assignedPollingUnit: puRow
        ? {
            id: puRow.delimitationCode || `${puRow.stateCode}-${puRow.lgaCode}-${puRow.wardCode}-${puRow.code}`,
            name: puRow.name,
            delimitationCode: puRow.delimitationCode,
            latitude: puRow.latitude,
            longitude: puRow.longitude,
            coordinatesStatus: coordAudit?.coordinatesStatus,
            hasCoordinateAnomaly: coordAudit?.hasCoordinateAnomaly,
          }
        : null,
    });
  }

  return c.json(
    { success: false, error: { code: 'NO_ASSIGNMENT', message: 'No active duty assignment found.' } },
    403
  );
});

/**
 * POST /api/v2/admin/results/:id/edit and PATCH /api/v2/admin/results/:id/edit
 * Authoritative Business Rule A Enforcement Endpoint:
 * ONLY SUPER_ADMIN is authorized to edit or correct an already submitted result.
 * All lower roles receive strict 403 FORBIDDEN_RESULT_MODIFICATION.
 */
adminRouter.post('/results/:id/edit', enforceResultModificationRuleA, handleResultCorrection);
adminRouter.patch('/results/:id/edit', enforceResultModificationRuleA, handleResultCorrection);

/**
 * GET /api/v2/admin/results/:id/corrections
 * Retrieves full audit revision history for a submitted result
 */
adminRouter.get('/results/:id/corrections', requireSuperAdmin(), async (c) => {
  const db = createDb(c.env.DB);
  const submissionId = c.req.param('id');
  if (!submissionId) {
    return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'Result ID required' } }, 400);
  }
  const corrections = await db
    .select()
    .from(resultCorrections)
    .where(eq(resultCorrections.submissionId, submissionId))
    .orderBy(desc(resultCorrections.correctedAt));
  return c.json({ success: true, count: corrections.length, data: corrections });
});

/**
 * GET /api/v2/admin/collation/jobs
 * Audit background collation jobs. SUPER_ADMIN only.
 */
adminRouter.get('/collation/jobs', requireSuperAdmin(), async (c) => {
  const db = createDb(c.env.DB);
  const service = new CollationService(db);
  const limit = Math.min(Number(c.req.query('limit')) || 50, 100);
  const offset = Number(c.req.query('offset')) || 0;
  const status = c.req.query('status');

  const jobs = await service.getCollationJobs(limit, offset, status);
  return c.json({ success: true, count: jobs.length, data: jobs });
});

/**
 * GET /api/v2/admin/collation/jobs/:id
 * Retrieve details of a specific collation job. SUPER_ADMIN only.
 */
adminRouter.get('/collation/jobs/:id', requireSuperAdmin(), async (c) => {
  const db = createDb(c.env.DB);
  const service = new CollationService(db);
  const jobId = c.req.param('id');
  if (!jobId) {
    return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'Job ID required' } }, 400);
  }

  const job = await service.getCollationJobById(jobId);
  if (!job) {
    return c.json(
      { success: false, error: { code: 'NOT_FOUND', message: `Job '${jobId}' not found.` } },
      404
    );
  }
  return c.json({ success: true, data: job });
});

/**
 * GET /api/v2/admin/collation/anomalies
 * Lists collation anomalies with geographic authority filtering.
 */
adminRouter.get('/collation/anomalies', async (c) => {
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  const contestId = c.req.query('contestId');
  const severity = c.req.query('severity');
  const isResolvedParam = c.req.query('isResolved');
  let isResolved: boolean | undefined = undefined;
  if (isResolvedParam === 'true' || isResolvedParam === '1') isResolved = true;
  if (isResolvedParam === 'false' || isResolvedParam === '0') isResolved = false;

  const anomalies = await service.getAnomalies(callerAssignments, { contestId, severity, isResolved });
  return c.json({ success: true, count: anomalies.length, data: anomalies });
});

/**
 * GET /api/v2/admin/collation/anomalies/:id
 * Retrieve a specific anomaly by ID with geographic permission check.
 */
adminRouter.get('/collation/anomalies/:id', async (c) => {
  const callerAssignments = c.get('assignments') || [];
  const db = createDb(c.env.DB);
  const service = new CollationService(db);
  const anomalyId = c.req.param('id');
  if (!anomalyId) {
    return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'Anomaly ID required' } }, 400);
  }

  try {
    const anomaly = await service.getAnomalyById(anomalyId, callerAssignments);
    if (!anomaly) {
      return c.json(
        { success: false, error: { code: 'NOT_FOUND', message: `Anomaly '${anomalyId}' not found.` } },
        404
      );
    }
    return c.json({ success: true, data: anomaly });
  } catch (err: any) {
    if (err.message === 'FORBIDDEN_SCOPE') {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_GEOGRAPHIC_SCOPE',
            message: 'Access denied: outside your administrative boundary.',
          },
        },
        403
      );
    }
    return c.json({ success: false, error: { code: 'ANOMALY_ERROR', message: err.message } }, 500);
  }
});

/**
 * GET /api/v2/admin/collation/dlq
 * Dead-Letter Queue status & failed collation jobs inspection. SUPER_ADMIN only.
 */
adminRouter.get('/collation/dlq', requireSuperAdmin(), async (c) => {
  const db = createDb(c.env.DB);
  const service = new CollationService(db);

  const failedJobs = await service.getCollationJobs(50, 0, 'failed');
  return c.json({
    success: true,
    data: {
      dlqQueueName: 'electoral-collation-dlq-v2-staging',
      status: failedJobs.length > 0 ? 'attention_required' : 'healthy',
      failedJobsCount: failedJobs.length,
      failedJobs,
    },
  });
});

/**
 * GET /api/v2/admin/operations/status
 * Comprehensive operational visibility into services, queues, DLQ, background jobs, anomalies, and health.
 * Restricted to SUPER_ADMIN.
 */
adminRouter.get('/operations/status', requireSuperAdmin(), async (c) => {
  const db = createDb(c.env.DB);
  const collationService = new CollationService(db);

  // 1. Service bindings status
  const d1Healthy = Boolean(c.env.DB);
  const r2Healthy = Boolean(c.env.EVIDENCE && typeof c.env.EVIDENCE.get === 'function');
  const kvHealthy = Boolean(c.env.SESSIONS && typeof c.env.SESSIONS.get === 'function');
  const queueHealthy = Boolean(c.env.COLLATION_ALERTS_QUEUE && typeof c.env.COLLATION_ALERTS_QUEUE.send === 'function');
  const dlqHealthy = Boolean(c.env.COLLATION_DLQ && typeof c.env.COLLATION_DLQ.send === 'function');

  // 2. Collation jobs & DLQ metrics
  const failedJobs = await collationService.getCollationJobs(50, 0, 'failed');
  const runningJobs = await collationService.getCollationJobs(50, 0, 'processing');

  // 3. Collation anomalies count
  const [anomalyCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(collationAnomalies)
    .where(eq(collationAnomalies.isResolved, 0));

  // 4. Recent audit events count
  const [auditCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(auditEvents);

  // 5. Evidence files count
  const [evidenceCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(evidenceFiles);

  return c.json({
    success: true,
    data: {
      timestamp: new Date().toISOString(),
      services: {
        d1: d1Healthy ? 'healthy' : 'unhealthy',
        r2: r2Healthy ? 'healthy' : 'unhealthy',
        kv: kvHealthy ? 'healthy' : 'unhealthy',
        queue: queueHealthy ? 'healthy' : 'unhealthy',
        dlq: dlqHealthy ? 'healthy' : 'unhealthy',
      },
      operations: {
        openAnomaliesCount: Number(anomalyCount?.count || 0),
        failedJobsCount: failedJobs.length,
        runningJobsCount: runningJobs.length,
        totalAuditEventsCount: Number(auditCount?.count || 0),
        totalEvidenceFilesCount: Number(evidenceCount?.count || 0),
      },
      recentFailedJobs: failedJobs.slice(0, 5),
    },
  });
});

/**
 * GET /api/v2/admin/notifications
 * Administrative in-platform notification query.
 * Strictly scoped by caller's role and geographic jurisdiction.
 */
adminRouter.get('/notifications', async (c) => {
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);

  // If user only has ELECTION_OFFICER (no admin/supervisor role), deny access
  const hasAdminOrSupervisorRole = callerAssignments.some((a) =>
    a.isActive && ['SUPER_ADMIN', 'STATE_ADMIN', 'LGA_ADMIN', 'WARD_SUPERVISOR'].includes(a.role)
  );
  if (!hasAdminOrSupervisorRole) {
    return c.json(
      {
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Administrative notification access is restricted to supervisors and administrators.',
        },
      },
      403
    );
  }

  const unreadOnly = c.req.query('unreadOnly') === 'true' || c.req.query('unreadOnly') === '1';
  const notificationType = c.req.query('type')?.trim();
  const limit = Math.min(Number(c.req.query('limit')) || 50, 100);
  const offset = Number(c.req.query('offset')) || 0;

  const conditions = [];
  if (unreadOnly) {
    conditions.push(eq(adminNotifications.isRead, 0));
  }
  if (notificationType) {
    conditions.push(eq(adminNotifications.notificationType, notificationType));
  }

  // Geographic scoping based on caller's highest role
  if (!isSuperAdmin(callerAssignments)) {
    const stateAdmin = callerAssignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
    const lgaAdmin = callerAssignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
    const wardSupervisor = callerAssignments.find((a) => a.isActive && a.role === 'WARD_SUPERVISOR');

    if (stateAdmin) {
      conditions.push(
        sql`(${adminNotifications.stateCode} = ${stateAdmin.stateCode} OR ${adminNotifications.stateCode} IS NULL)`
      );
    } else if (lgaAdmin) {
      conditions.push(
        sql`(${adminNotifications.stateCode} = ${lgaAdmin.stateCode} AND (${adminNotifications.lgaCode} = ${lgaAdmin.lgaCode} OR ${adminNotifications.lgaCode} IS NULL))`
      );
    } else if (wardSupervisor) {
      conditions.push(
        sql`(${adminNotifications.stateCode} = ${wardSupervisor.stateCode} AND ${adminNotifications.lgaCode} = ${wardSupervisor.lgaCode} AND (${adminNotifications.wardCode} = ${wardSupervisor.wardCode} OR ${adminNotifications.wardCode} IS NULL))`
      );
    }
  }

  const notifications = await db
    .select()
    .from(adminNotifications)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(adminNotifications.createdAt))
    .limit(limit)
    .offset(offset);

  return c.json({
    success: true,
    count: notifications.length,
    data: notifications,
  });
});

/**
 * PATCH /api/v2/admin/notifications/:id/read
 * Marks a notification as read.
 */
adminRouter.patch('/notifications/:id/read', async (c) => {
  const callerAssignments = c.get('assignments');
  const db = createDb(c.env.DB);
  const id = c.req.param('id');

  const [existing] = await db
    .select()
    .from(adminNotifications)
    .where(eq(adminNotifications.id, id))
    .limit(1);

  if (!existing) {
    return c.json(
      {
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `Notification '${id}' not found.`,
        },
      },
      404
    );
  }

  // Geographic authorization check
  if (!isSuperAdmin(callerAssignments)) {
    const hasAuthority = callerAssignments.some((a) => {
      if (!a.isActive) return false;
      if (a.role === 'STATE_ADMIN') {
        return !existing.stateCode || a.stateCode === existing.stateCode;
      }
      if (a.role === 'LGA_ADMIN') {
        return (
          (!existing.stateCode || a.stateCode === existing.stateCode) &&
          (!existing.lgaCode || a.lgaCode === existing.lgaCode)
        );
      }
      if (a.role === 'WARD_SUPERVISOR') {
        return (
          (!existing.stateCode || a.stateCode === existing.stateCode) &&
          (!existing.lgaCode || a.lgaCode === existing.lgaCode) &&
          (!existing.wardCode || a.wardCode === existing.wardCode)
        );
      }
      return false;
    });

    if (!hasAuthority) {
      return c.json(
        {
          success: false,
          error: {
            code: 'FORBIDDEN_SCOPE',
            message: 'You do not have authority to manage notifications outside your jurisdiction.',
          },
        },
        403
      );
    }
  }

  await db
    .update(adminNotifications)
    .set({ isRead: 1 })
    .where(eq(adminNotifications.id, id));

  return c.json({
    success: true,
    data: {
      id,
      isRead: 1,
    },
  });
});
