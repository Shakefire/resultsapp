// backend/src/features/public/router.ts
// Public Results Publication and Transparency Portal Endpoints (/api/v2/public and /api/v2/public/results)
// Strict server-side publication enforcement, zero PII exposure, transparent revision logs, and geographic filtering.

import { Hono } from 'hono';
import { eq, and, desc, sql, like, inArray } from 'drizzle-orm';
import type { Env } from '../../types/env';
import { createDb } from '../../database/client';
import {
  publishedContests,
  publishedResultHistory,
  contests,
  elections,
  parties,
  aggregatedResults,
  resultSubmissions,
  submissionPartyVotes,
  pollingUnits,
  evidenceFiles,
} from '../../database/schema';

export const publicRouter = new Hono<{ Bindings: Env }>();

const CACHE_HEADER_VALUE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=60';
const NO_CACHE_HEADER_VALUE = 'no-cache, no-store, must-revalidate';

// Lightweight in-memory rate limiting map for edge instances (120 req / minute)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

// Rate limiting & cache-control middleware for all public results endpoints
publicRouter.use('*', async (c, next) => {
  const clientIp =
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-real-ip') ||
    c.req.header('x-forwarded-for')?.split(',')[0].trim() ||
    'public-anonymous-client';

  const now = Date.now();
  let rateRecord = rateLimitMap.get(clientIp);

  if (!rateRecord || now > rateRecord.resetAt) {
    rateRecord = { count: 1, resetAt: now + 60000 };
    rateLimitMap.set(clientIp, rateRecord);
  } else {
    rateRecord.count += 1;
  }

  // Periodic cleanup of stale rate-limiting entries
  if (rateLimitMap.size > 2000) {
    for (const [key, val] of rateLimitMap.entries()) {
      if (now > val.resetAt) rateLimitMap.delete(key);
    }
  }

  const limit = 120;
  const remaining = Math.max(0, limit - rateRecord.count);
  const resetSeconds = Math.ceil(rateRecord.resetAt / 1000);

  c.header('X-RateLimit-Limit', limit.toString());
  c.header('X-RateLimit-Remaining', remaining.toString());
  c.header('X-RateLimit-Reset', resetSeconds.toString());

  const isTest = c.env.ENVIRONMENT === 'test';
  if (!isTest && rateRecord.count > limit) {
    c.header('Cache-Control', NO_CACHE_HEADER_VALUE);
    return c.json(
      {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Rate limit exceeded. Please throttle your requests to the public results portal.',
        },
      },
      429
    );
  }

  await next();

  // Set default public cache header if not already set to no-cache
  if (!c.res.headers.get('Cache-Control')) {
    c.header('Cache-Control', CACHE_HEADER_VALUE);
  }
});

/**
 * Helper to verify that a contest is officially published.
 * Returns the publication record if published, otherwise returns null.
 */
async function getPublishedContest(db: ReturnType<typeof createDb>, contestId: string) {
  const [pub] = await db
    .select({
      id: publishedContests.id,
      contestId: publishedContests.contestId,
      electionId: publishedContests.electionId,
      status: publishedContests.status,
      publishedAt: publishedContests.publishedAt,
      hasCorrections: publishedContests.hasCorrections,
      correctionCount: publishedContests.correctionCount,
      lastCorrectionAt: publishedContests.lastCorrectionAt,
      notes: publishedContests.notes,
      contestName: contests.name,
      contestCode: contests.code,
      contestLevel: contests.geographicScope,
      stateCode: contests.stateCode,
    })
    .from(publishedContests)
    .innerJoin(contests, eq(publishedContests.contestId, contests.id))
    .where(
      and(
        eq(publishedContests.contestId, contestId),
        eq(publishedContests.status, 'published')
      )
    )
    .limit(1);

  return pub || null;
}

// ─────────────────────────────────────────────────────────────────────────────
// HANDLERS
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Lists elections that have at least one officially published contest.
 */
async function listPublishedElectionsHandler(c: any) {
  const db = createDb(c.env.DB);

  const published = await db
    .select({
      electionId: publishedContests.electionId,
      title: elections.name,
      electionType: elections.electionType,
      date: elections.opensAt,
      count: sql<number>`count(${publishedContests.id})`.as('pub_count'),
    })
    .from(publishedContests)
    .innerJoin(elections, eq(publishedContests.electionId, elections.id))
    .where(eq(publishedContests.status, 'published'))
    .groupBy(publishedContests.electionId, elections.name, elections.electionType, elections.opensAt);

  const data = published.map((e) => ({
    id: e.electionId,
    title: e.title,
    electionType: e.electionType,
    date: e.date,
    publishedContestsCount: Number(e.count),
  }));

  return c.json({
    success: true,
    count: data.length,
    data,
  });
}

/**
 * Lists published contests, optionally filtered by electionId.
 */
async function listPublishedContestsHandler(c: any, explicitElectionId?: string) {
  const db = createDb(c.env.DB);
  const electionId = explicitElectionId || c.req.query('electionId');

  const conditions = [eq(publishedContests.status, 'published')];
  if (electionId) {
    conditions.push(eq(publishedContests.electionId, electionId));
  }

  const rows = await db
    .select({
      id: contests.id,
      electionId: contests.electionId,
      name: contests.name,
      code: contests.code,
      level: contests.geographicScope,
      stateCode: contests.stateCode,
      publishedAt: publishedContests.publishedAt,
      hasCorrections: publishedContests.hasCorrections,
      correctionCount: publishedContests.correctionCount,
      lastCorrectionAt: publishedContests.lastCorrectionAt,
      electionTitle: elections.name,
      electionType: elections.electionType,
      electionDate: elections.opensAt,
    })
    .from(publishedContests)
    .innerJoin(contests, eq(publishedContests.contestId, contests.id))
    .innerJoin(elections, eq(contests.electionId, elections.id))
    .where(and(...conditions))
    .orderBy(contests.geographicScope, contests.name);

  // Attach top-level rollup metrics
  const data = [];
  for (const row of rows) {
    const [agg] = await db
      .select()
      .from(aggregatedResults)
      .where(
        and(
          eq(aggregatedResults.contestId, row.id),
          eq(
            aggregatedResults.level,
            row.level === 'national' ? 'national' : 'state'
          )
        )
      )
      .limit(1);

    data.push({
      ...row,
      hasCorrections: row.hasCorrections === 1,
      totalPollingUnits: agg?.totalPollingUnits || 0,
      submittedPollingUnits: agg?.submittedPollingUnits || 0,
      coveragePercentage: agg?.coveragePercentage || 0,
      totalValidVotes: agg?.totalValidVotes || 0,
      totalVotesCast: agg?.totalVotesCast || 0,
    });
  }

  return c.json({
    success: true,
    count: data.length,
    data,
  });
}

/**
 * Authoritative aggregated result for a published contest.
 * Returns 404 RESULT_NOT_PUBLISHED if unpublished.
 */
async function getContestResultsHandler(c: any, contestId: string) {
  const db = createDb(c.env.DB);

  const pub = await getPublishedContest(db, contestId);
  if (!pub) {
    c.header('Cache-Control', NO_CACHE_HEADER_VALUE);
    return c.json(
      {
        success: false,
        error: {
          code: 'RESULT_NOT_PUBLISHED',
          message: 'Official results for this contest have not been published.',
        },
      },
      404
    );
  }

  const level = (c.req.query('level') || (pub.contestLevel === 'national' ? 'national' : 'state')).toLowerCase();
  const stateCode = c.req.query('stateCode')?.toUpperCase();
  const lgaCode = c.req.query('lgaCode')?.toUpperCase();
  const wardCode = c.req.query('wardCode')?.toUpperCase();

  const conditions = [
    eq(aggregatedResults.contestId, contestId),
    eq(aggregatedResults.level, level as any),
  ];

  if (level === 'national') {
    conditions.push(eq(aggregatedResults.entityCode, 'NATIONAL'));
  } else if (level === 'state' && stateCode) {
    conditions.push(eq(aggregatedResults.entityCode, stateCode));
  } else if (level === 'lga' && stateCode && lgaCode) {
    conditions.push(eq(aggregatedResults.entityCode, `${stateCode}-${lgaCode}`));
  } else if (level === 'ward' && stateCode && lgaCode && wardCode) {
    conditions.push(eq(aggregatedResults.entityCode, `${stateCode}-${lgaCode}-${wardCode}`));
  }

  const [agg] = await db
    .select()
    .from(aggregatedResults)
    .where(and(...conditions))
    .limit(1);

  if (!agg) {
    return c.json(
      {
        success: false,
        error: {
          code: 'AGGREGATE_NOT_FOUND',
          message: `Aggregated data not found for contest '${contestId}' at level '${level}'.`,
        },
      },
      404
    );
  }

  let partyVotes: any[] = [];
  try {
    partyVotes = agg.partyVotesJson ? JSON.parse(agg.partyVotesJson) : [];
  } catch {
    partyVotes = [];
  }

  const turnoutPercentage =
    agg.registeredVoters > 0
      ? Math.round((agg.accreditedVoters / agg.registeredVoters) * 10000) / 100
      : 0.0;

  return c.json({
    success: true,
    data: {
      contest: {
        id: pub.contestId,
        name: pub.contestName,
        code: pub.contestCode,
        level: pub.contestLevel,
        hasCorrections: pub.hasCorrections === 1,
        correctionCount: pub.correctionCount,
        lastCorrectionAt: pub.lastCorrectionAt,
        publishedAt: pub.publishedAt,
      },
      aggregate: {
        level: agg.level,
        entityCode: agg.entityCode,
        entityName: agg.entityName,
        stateCode: agg.stateCode,
        lgaCode: agg.lgaCode,
        wardCode: agg.wardCode,
        registeredVoters: agg.registeredVoters,
        accreditedVoters: agg.accreditedVoters,
        ballotsIssued: agg.ballotsIssued,
        ballotsUnused: agg.ballotsUnused,
        spoiledBallots: agg.spoiledBallots,
        rejectedBallots: agg.rejectedBallots,
        totalValidVotes: agg.totalValidVotes,
        totalVotesCast: agg.totalVotesCast,
        turnoutPercentage,
        reportingCoverage: {
          totalPollingUnits: agg.totalPollingUnits,
          submittedPollingUnits: agg.submittedPollingUnits,
          outstandingPollingUnits: agg.outstandingPollingUnits,
          coveragePercentage: agg.coveragePercentage,
        },
        partyVotes,
        recalculatedAt: agg.recalculatedAt,
      },
    },
  });
}

/**
 * Transparency revision log for corrections to published results.
 */
async function getContestHistoryHandler(c: any, contestId: string) {
  const db = createDb(c.env.DB);

  const pub = await getPublishedContest(db, contestId);
  if (!pub) {
    c.header('Cache-Control', NO_CACHE_HEADER_VALUE);
    return c.json(
      {
        success: false,
        error: {
          code: 'RESULT_NOT_PUBLISHED',
          message: 'Official results for this contest have not been published.',
        },
      },
      404
    );
  }

  const history = await db
    .select({
      id: publishedResultHistory.id,
      previousRevision: publishedResultHistory.previousRevision,
      newRevision: publishedResultHistory.newRevision,
      summaryDiff: publishedResultHistory.summaryDiff,
      reason: publishedResultHistory.reason,
      correctedBy: publishedResultHistory.correctedBy,
      correctedAt: publishedResultHistory.correctedAt,
    })
    .from(publishedResultHistory)
    .where(eq(publishedResultHistory.contestId, contestId))
    .orderBy(desc(publishedResultHistory.createdAt));

  return c.json({
    success: true,
    contestId,
    contestName: pub.contestName,
    hasCorrections: pub.hasCorrections === 1,
    count: history.length,
    data: history,
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// ROUTES: /api/v2/public/...
// ─────────────────────────────────────────────────────────────────────────────

/**
 * GET /api/v2/public/elections
 * Lists elections that have at least one officially published contest.
 */
publicRouter.get('/elections', listPublishedElectionsHandler);
publicRouter.get('/results/elections', listPublishedElectionsHandler);

/**
 * GET /api/v2/public/elections/:electionId
 * Fetches single published election details.
 */
publicRouter.get('/elections/:electionId', async (c) => {
  const db = createDb(c.env.DB);
  const electionId = c.req.param('electionId');

  const [election] = await db
    .select()
    .from(elections)
    .where(eq(elections.id, electionId))
    .limit(1);

  if (!election) {
    c.header('Cache-Control', NO_CACHE_HEADER_VALUE);
    return c.json(
      {
        success: false,
        error: { code: 'NOT_FOUND', message: `Election '${electionId}' not found.` },
      },
      404
    );
  }

  const [pubCount] = await db
    .select({ count: sql<number>`count(*)` })
    .from(publishedContests)
    .where(
      and(
        eq(publishedContests.electionId, electionId),
        eq(publishedContests.status, 'published')
      )
    );

  const publishedContestsCount = Number(pubCount?.count || 0);
  if (publishedContestsCount === 0) {
    c.header('Cache-Control', NO_CACHE_HEADER_VALUE);
    return c.json(
      {
        success: false,
        error: {
          code: 'ELECTION_NOT_PUBLISHED',
          message: `Election '${electionId}' does not have any published contest results.`,
        },
      },
      404
    );
  }

  return c.json({
    success: true,
    data: {
      id: election.id,
      title: election.name,
      electionType: election.electionType,
      date: election.opensAt,
      publishedContestsCount,
    },
  });
});

/**
 * GET /api/v2/public/elections/:electionId/contests
 * Lists published contests specifically belonging to an election.
 */
publicRouter.get('/elections/:electionId/contests', async (c) => {
  const electionId = c.req.param('electionId');
  return listPublishedContestsHandler(c, electionId);
});

/**
 * GET /api/v2/public/contests
 * Lists all published contests across all elections.
 */
publicRouter.get('/contests', async (c) => listPublishedContestsHandler(c));
publicRouter.get('/results/contests', async (c) => listPublishedContestsHandler(c));

/**
 * GET /api/v2/public/contests/:contestId/results
 * Authoritative aggregated result for a published contest.
 */
publicRouter.get('/contests/:contestId/results', async (c) => {
  return getContestResultsHandler(c, c.req.param('contestId'));
});

/**
 * GET /api/v2/public/contests/:contestId/history
 * Transparency revision log for corrections to published results.
 */
publicRouter.get('/contests/:contestId/history', async (c) => {
  return getContestHistoryHandler(c, c.req.param('contestId'));
});

/**
 * GET /api/v2/public/results/summary (and /summary)
 * Overview of published election outcomes across all active contests.
 */
async function summaryHandler(c: any) {
  const db = createDb(c.env.DB);

  const publishedList = await db
    .select({
      contestId: publishedContests.contestId,
      contestName: contests.name,
      contestLevel: contests.geographicScope,
      electionTitle: elections.name,
      hasCorrections: publishedContests.hasCorrections,
      publishedAt: publishedContests.publishedAt,
    })
    .from(publishedContests)
    .innerJoin(contests, eq(publishedContests.contestId, contests.id))
    .innerJoin(elections, eq(contests.electionId, elections.id))
    .where(eq(publishedContests.status, 'published'));

  const summaries = [];
  let totalVotesCounted = 0;

  for (const p of publishedList) {
    const [topAgg] = await db
      .select()
      .from(aggregatedResults)
      .where(
        and(
          eq(aggregatedResults.contestId, p.contestId),
          eq(
            aggregatedResults.level,
            p.contestLevel === 'national' ? 'national' : 'state'
          )
        )
      )
      .limit(1);

    let partyVotes: any[] = [];
    try {
      partyVotes = topAgg?.partyVotesJson ? JSON.parse(topAgg.partyVotesJson) : [];
    } catch {
      partyVotes = [];
    }

    const totalValid = topAgg?.totalValidVotes || 0;
    const totalCast = topAgg?.totalVotesCast || 0;
    totalVotesCounted += totalCast;

    const leader = partyVotes.length > 0 ? partyVotes[0] : null;

    summaries.push({
      contestId: p.contestId,
      contestName: p.contestName,
      electionTitle: p.electionTitle,
      level: p.contestLevel,
      hasCorrections: p.hasCorrections === 1,
      publishedAt: p.publishedAt,
      coveragePercentage: topAgg?.coveragePercentage || 0,
      submittedPollingUnits: topAgg?.submittedPollingUnits || 0,
      totalPollingUnits: topAgg?.totalPollingUnits || 0,
      totalValidVotes: totalValid,
      totalVotesCast: totalCast,
      leader: leader
        ? {
            partyCode: leader.partyCode,
            candidateName: leader.candidateName,
            voteCount: leader.voteCount,
            percentage: leader.percentage,
          }
        : null,
    });
  }

  return c.json({
    success: true,
    data: {
      totalPublishedContests: publishedList.length,
      totalVotesCounted,
      contests: summaries,
    },
  });
}

publicRouter.get('/results/summary', summaryHandler);
publicRouter.get('/summary', summaryHandler);

/**
 * GET /api/v2/public/results/geography (and /geography)
 * Geographic filtering restricted exclusively to published territories.
 */
async function geographyHandler(c: any) {
  const db = createDb(c.env.DB);
  const electionId = c.req.query('electionId');
  const contestId = c.req.query('contestId');
  const stateCode = c.req.query('stateCode')?.toUpperCase();
  const lgaCode = c.req.query('lgaCode')?.toUpperCase();

  // 1. Identify published contest IDs
  const pubConditions = [eq(publishedContests.status, 'published')];
  if (electionId) pubConditions.push(eq(publishedContests.electionId, electionId));
  if (contestId) pubConditions.push(eq(publishedContests.contestId, contestId));

  const pubs = await db
    .select({ contestId: publishedContests.contestId })
    .from(publishedContests)
    .where(and(...pubConditions));

  const pubContestIds = pubs.map((p) => p.contestId);
  if (pubContestIds.length === 0) {
    return c.json({
      success: true,
      count: 0,
      data: [],
    });
  }

  // 2. Query published geography by level
  if (stateCode && lgaCode) {
    // Return published wards in this LGA
    const rows = await db
      .select({
        wardCode: aggregatedResults.wardCode,
        wardName: aggregatedResults.entityName,
        stateCode: aggregatedResults.stateCode,
        lgaCode: aggregatedResults.lgaCode,
        totalPollingUnits: sql<number>`SUM(${aggregatedResults.totalPollingUnits})`,
        submittedPollingUnits: sql<number>`SUM(${aggregatedResults.submittedPollingUnits})`,
        coveragePercentage: sql<number>`ROUND(AVG(${aggregatedResults.coveragePercentage}), 2)`,
      })
      .from(aggregatedResults)
      .where(
        and(
          inArray(aggregatedResults.contestId, pubContestIds),
          eq(aggregatedResults.level, 'ward'),
          eq(aggregatedResults.stateCode, stateCode),
          eq(aggregatedResults.lgaCode, lgaCode)
        )
      )
      .groupBy(
        aggregatedResults.wardCode,
        aggregatedResults.entityName,
        aggregatedResults.stateCode,
        aggregatedResults.lgaCode
      )
      .orderBy(aggregatedResults.entityName);

    return c.json({
      success: true,
      level: 'ward',
      stateCode,
      lgaCode,
      count: rows.length,
      data: rows,
    });
  } else if (stateCode) {
    // Return published LGAs in this State
    const rows = await db
      .select({
        lgaCode: aggregatedResults.lgaCode,
        lgaName: aggregatedResults.entityName,
        stateCode: aggregatedResults.stateCode,
        totalPollingUnits: sql<number>`SUM(${aggregatedResults.totalPollingUnits})`,
        submittedPollingUnits: sql<number>`SUM(${aggregatedResults.submittedPollingUnits})`,
        coveragePercentage: sql<number>`ROUND(AVG(${aggregatedResults.coveragePercentage}), 2)`,
      })
      .from(aggregatedResults)
      .where(
        and(
          inArray(aggregatedResults.contestId, pubContestIds),
          eq(aggregatedResults.level, 'lga'),
          eq(aggregatedResults.stateCode, stateCode)
        )
      )
      .groupBy(
        aggregatedResults.lgaCode,
        aggregatedResults.entityName,
        aggregatedResults.stateCode
      )
      .orderBy(aggregatedResults.entityName);

    return c.json({
      success: true,
      level: 'lga',
      stateCode,
      count: rows.length,
      data: rows,
    });
  } else {
    // Return published States
    const rows = await db
      .select({
        stateCode: aggregatedResults.entityCode,
        stateName: aggregatedResults.entityName,
        totalPollingUnits: sql<number>`SUM(${aggregatedResults.totalPollingUnits})`,
        submittedPollingUnits: sql<number>`SUM(${aggregatedResults.submittedPollingUnits})`,
        coveragePercentage: sql<number>`ROUND(AVG(${aggregatedResults.coveragePercentage}), 2)`,
      })
      .from(aggregatedResults)
      .where(
        and(
          inArray(aggregatedResults.contestId, pubContestIds),
          eq(aggregatedResults.level, 'state')
        )
      )
      .groupBy(aggregatedResults.entityCode, aggregatedResults.entityName)
      .orderBy(aggregatedResults.entityName);

    return c.json({
      success: true,
      level: 'state',
      count: rows.length,
      data: rows,
    });
  }
}

publicRouter.get('/results/geography', geographyHandler);
publicRouter.get('/geography', geographyHandler);

/**
 * GET /api/v2/public/results/search (and /search)
 * Search across published contests and published polling-unit station returns.
 * Invariant: Never searches or returns unpublished submissions. Zero PII exposure.
 */
async function searchHandler(c: any) {
  const db = createDb(c.env.DB);
  const q = c.req.query('q')?.trim();
  const electionId = c.req.query('electionId');
  const contestId = c.req.query('contestId');
  const limit = Math.min(Math.max(1, Number(c.req.query('limit')) || 20), 100);
  const offset = Math.max(0, Number(c.req.query('offset')) || 0);

  if (!q || q.length < 2) {
    return c.json(
      {
        success: false,
        error: { code: 'INVALID_QUERY', message: 'Search query must be at least 2 characters.' },
      },
      400
    );
  }

  // 1. Identify published contest IDs
  const pubConditions = [eq(publishedContests.status, 'published')];
  if (electionId) pubConditions.push(eq(publishedContests.electionId, electionId));
  if (contestId) pubConditions.push(eq(publishedContests.contestId, contestId));

  const pubs = await db
    .select({ contestId: publishedContests.contestId })
    .from(publishedContests)
    .where(and(...pubConditions));

  const pubContestIds = pubs.map((p) => p.contestId);
  if (pubContestIds.length === 0) {
    return c.json({
      success: true,
      query: q,
      count: 0,
      data: {
        contests: [],
        pollingUnits: [],
      },
    });
  }

  const term = `%${q}%`;

  // 2. Matching published contests
  const matchingContests = await db
    .select({
      id: contests.id,
      electionId: contests.electionId,
      name: contests.name,
      code: contests.code,
      level: contests.geographicScope,
      stateCode: contests.stateCode,
      publishedAt: publishedContests.publishedAt,
    })
    .from(publishedContests)
    .innerJoin(contests, eq(publishedContests.contestId, contests.id))
    .where(
      and(
        inArray(publishedContests.contestId, pubContestIds),
        sql`(${contests.name} LIKE ${term} OR ${contests.code} LIKE ${term})`
      )
    )
    .limit(limit);

  // 3. Matching published polling unit submissions (Strict privacy: zero PII)
  const puConditions = [
    inArray(resultSubmissions.contestId, pubContestIds),
    eq(resultSubmissions.isActive, 1),
    eq(resultSubmissions.status, 'submitted'),
    sql`(${resultSubmissions.pollingUnitCode} LIKE ${term} OR ${pollingUnits.name} LIKE ${term} OR ${pollingUnits.delimitationCode} LIKE ${term})`,
  ];

  const matchingPus = await db
    .select({
      pollingUnitCode: resultSubmissions.pollingUnitCode,
      pollingUnitName: pollingUnits.name,
      delimitationCode: pollingUnits.delimitationCode,
      stateCode: resultSubmissions.stateCode,
      lgaCode: resultSubmissions.lgaCode,
      wardCode: resultSubmissions.wardCode,
      contestId: resultSubmissions.contestId,
      revision: resultSubmissions.revision,
      registeredVoters: resultSubmissions.registeredVoters,
      accreditedVoters: resultSubmissions.accreditedVoters,
      totalValidVotes: resultSubmissions.totalValidVotes,
      totalVotesCast: resultSubmissions.totalVotesCast,
      confirmationCode: resultSubmissions.confirmationCode,
      serverTimestamp: resultSubmissions.serverTimestamp,
    })
    .from(resultSubmissions)
    .innerJoin(
      pollingUnits,
      and(
        eq(resultSubmissions.stateCode, pollingUnits.stateCode),
        eq(resultSubmissions.lgaCode, pollingUnits.lgaCode),
        eq(resultSubmissions.wardCode, pollingUnits.wardCode),
        eq(resultSubmissions.pollingUnitCode, pollingUnits.code)
      )
    )
    .where(and(...puConditions))
    .orderBy(resultSubmissions.pollingUnitCode)
    .limit(limit)
    .offset(offset);

  return c.json({
    success: true,
    query: q,
    count: matchingContests.length + matchingPus.length,
    data: {
      contests: matchingContests,
      pollingUnits: matchingPus,
    },
  });
}

publicRouter.get('/results/search', searchHandler);
publicRouter.get('/search', searchHandler);

/**
 * GET /api/v2/public/results/:contestId
 * Authoritative aggregated result for a published contest.
 */
publicRouter.get('/results/:contestId', async (c) => {
  return getContestResultsHandler(c, c.req.param('contestId'));
});

/**
 * GET /api/v2/public/results/:contestId/breakdown
 * Hierarchical breakdown of published aggregates.
 * National -> States; State -> LGAs; LGA -> Wards.
 */
publicRouter.get('/results/:contestId/breakdown', async (c) => {
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');

  const pub = await getPublishedContest(db, contestId);
  if (!pub) {
    c.header('Cache-Control', NO_CACHE_HEADER_VALUE);
    return c.json(
      {
        success: false,
        error: {
          code: 'RESULT_NOT_PUBLISHED',
          message: 'Official results for this contest have not been published.',
        },
      },
      404
    );
  }

  const stateCode = c.req.query('stateCode')?.toUpperCase();
  const lgaCode = c.req.query('lgaCode')?.toUpperCase();
  const limit = Math.min(Number(c.req.query('limit')) || 50, 100);
  const offset = Number(c.req.query('offset')) || 0;

  let targetLevel: 'state' | 'lga' | 'ward' = 'state';
  const conditions = [eq(aggregatedResults.contestId, contestId)];

  if (stateCode && lgaCode) {
    targetLevel = 'ward';
    conditions.push(eq(aggregatedResults.level, 'ward'));
    conditions.push(eq(aggregatedResults.stateCode, stateCode));
    conditions.push(eq(aggregatedResults.lgaCode, lgaCode));
  } else if (stateCode) {
    targetLevel = 'lga';
    conditions.push(eq(aggregatedResults.level, 'lga'));
    conditions.push(eq(aggregatedResults.stateCode, stateCode));
  } else {
    targetLevel = 'state';
    conditions.push(eq(aggregatedResults.level, 'state'));
  }

  const rows = await db
    .select()
    .from(aggregatedResults)
    .where(and(...conditions))
    .orderBy(aggregatedResults.entityName)
    .limit(limit)
    .offset(offset);

  const [countResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(aggregatedResults)
    .where(and(...conditions));

  const total = Number(countResult?.count || 0);

  const data = rows.map((r) => {
    let partyVotes: any[] = [];
    try {
      partyVotes = r.partyVotesJson ? JSON.parse(r.partyVotesJson) : [];
    } catch {
      partyVotes = [];
    }
    const turnoutPercentage =
      r.registeredVoters > 0
        ? Math.round((r.accreditedVoters / r.registeredVoters) * 10000) / 100
        : 0.0;

    return {
      id: r.id,
      level: r.level,
      entityCode: r.entityCode,
      entityName: r.entityName,
      stateCode: r.stateCode,
      lgaCode: r.lgaCode,
      wardCode: r.wardCode,
      registeredVoters: r.registeredVoters,
      accreditedVoters: r.accreditedVoters,
      totalValidVotes: r.totalValidVotes,
      totalVotesCast: r.totalVotesCast,
      rejectedBallots: r.rejectedBallots,
      turnoutPercentage,
      totalPollingUnits: r.totalPollingUnits,
      submittedPollingUnits: r.submittedPollingUnits,
      coveragePercentage: r.coveragePercentage,
      partyVotes,
    };
  });

  return c.json({
    success: true,
    level: targetLevel,
    count: data.length,
    total,
    offset,
    limit,
    data,
  });
});

/**
 * GET /api/v2/public/results/:contestId/polling-units
 * Searchable, paginated polling-unit level station returns.
 * Privacy Invariant: Strictly excludes all PII, phone numbers, passwords, and officer user IDs.
 */
publicRouter.get('/results/:contestId/polling-units', async (c) => {
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');

  const pub = await getPublishedContest(db, contestId);
  if (!pub) {
    c.header('Cache-Control', NO_CACHE_HEADER_VALUE);
    return c.json(
      {
        success: false,
        error: {
          code: 'RESULT_NOT_PUBLISHED',
          message: 'Official results for this contest have not been published.',
        },
      },
      404
    );
  }

  const stateCode = c.req.query('stateCode')?.toUpperCase();
  const lgaCode = c.req.query('lgaCode')?.toUpperCase();
  const wardCode = c.req.query('wardCode')?.toUpperCase();
  const search = c.req.query('search')?.trim();
  const limit = Math.min(Number(c.req.query('limit')) || 50, 200);
  const offset = Number(c.req.query('offset')) || 0;
  const includePending = c.req.query('includePending') === 'true' || c.req.query('includePending') === '1';

  if (includePending && stateCode && lgaCode && wardCode) {
    // Return all polling units in the ward, showing received vs pending
    const puConditions = [
      eq(pollingUnits.stateCode, stateCode),
      eq(pollingUnits.lgaCode, lgaCode),
      eq(pollingUnits.wardCode, wardCode),
    ];

    if (search) {
      puConditions.push(
        sql`(${pollingUnits.code} LIKE ${'%' + search + '%'} OR ${pollingUnits.name} LIKE ${'%' + search + '%'} OR ${pollingUnits.delimitationCode} LIKE ${'%' + search + '%'})`
      );
    }

    const rows = await db
      .select({
        pollingUnitCode: pollingUnits.code,
        pollingUnitName: pollingUnits.name,
        delimitationCode: pollingUnits.delimitationCode,
        stateCode: pollingUnits.stateCode,
        lgaCode: pollingUnits.lgaCode,
        wardCode: pollingUnits.wardCode,
        submissionId: resultSubmissions.id,
        revision: resultSubmissions.revision,
        registeredVoters: resultSubmissions.registeredVoters,
        accreditedVoters: resultSubmissions.accreditedVoters,
        ballotsIssued: resultSubmissions.ballotsIssued,
        ballotsUnused: resultSubmissions.ballotsUnused,
        spoiledBallots: resultSubmissions.spoiledBallots,
        rejectedBallots: resultSubmissions.rejectedBallots,
        totalValidVotes: resultSubmissions.totalValidVotes,
        totalVotesCast: resultSubmissions.totalVotesCast,
        confirmationCode: resultSubmissions.confirmationCode,
        serverTimestamp: resultSubmissions.serverTimestamp,
      })
      .from(pollingUnits)
      .leftJoin(
        resultSubmissions,
        and(
          eq(resultSubmissions.contestId, contestId),
          eq(resultSubmissions.stateCode, pollingUnits.stateCode),
          eq(resultSubmissions.lgaCode, pollingUnits.lgaCode),
          eq(resultSubmissions.wardCode, pollingUnits.wardCode),
          eq(resultSubmissions.pollingUnitCode, pollingUnits.code),
          eq(resultSubmissions.isActive, 1),
          eq(resultSubmissions.status, 'submitted')
        )
      )
      .where(and(...puConditions))
      .orderBy(pollingUnits.code)
      .limit(limit)
      .offset(offset);

    const subIds = rows.map((r) => r.submissionId).filter(Boolean) as string[];
    const partyVotesMap = new Map<string, any[]>();
    const evidenceMap = new Map<string, any[]>();

    if (subIds.length > 0) {
      const pvRows = await db
        .select({
          submissionId: submissionPartyVotes.submissionId,
          partyCode: parties.code,
          partyName: parties.name,
          voteCount: submissionPartyVotes.voteCount,
        })
        .from(submissionPartyVotes)
        .innerJoin(parties, eq(submissionPartyVotes.partyId, parties.id))
        .where(inArray(submissionPartyVotes.submissionId, subIds));

      for (const pv of pvRows) {
        if (!partyVotesMap.has(pv.submissionId)) {
          partyVotesMap.set(pv.submissionId, []);
        }
        partyVotesMap.get(pv.submissionId)!.push({
          partyCode: pv.partyCode,
          partyName: pv.partyName,
          voteCount: pv.voteCount,
        });
      }

      const evRows = await db
        .select({
          id: evidenceFiles.id,
          submissionId: evidenceFiles.submissionId,
          evidenceType: evidenceFiles.evidenceType,
          mimeType: evidenceFiles.mimeType,
          fileSizeBytes: evidenceFiles.fileSizeBytes,
          sha256: evidenceFiles.sha256,
          createdAt: evidenceFiles.createdAt,
        })
        .from(evidenceFiles)
        .where(inArray(evidenceFiles.submissionId, subIds));

      for (const ev of evRows) {
        if (!ev.submissionId) continue;
        if (!evidenceMap.has(ev.submissionId)) {
          evidenceMap.set(ev.submissionId, []);
        }
        evidenceMap.get(ev.submissionId)!.push({
          id: ev.id,
          evidenceType: ev.evidenceType,
          mimeType: ev.mimeType,
          fileSizeBytes: ev.fileSizeBytes,
          sha256: ev.sha256,
          createdAt: ev.createdAt,
          downloadUrl: `/api/v2/public/results/${contestId}/evidence/${ev.id}`,
        });
      }
    }

    const [countResult] = await db
      .select({ count: sql<number>`count(*)` })
      .from(pollingUnits)
      .where(and(...puConditions));

    const total = Number(countResult?.count || 0);

    const data = rows.map((r) => {
      const isSubmitted = Boolean(r.submissionId);
      return {
        pollingUnitCode: r.pollingUnitCode,
        pollingUnitName: r.pollingUnitName,
        delimitationCode: r.delimitationCode,
        stateCode: r.stateCode,
        lgaCode: r.lgaCode,
        wardCode: r.wardCode,
        status: isSubmitted ? 'received' : 'pending',
        isSubmitted,
        revision: r.revision || (isSubmitted ? 1 : 0),
        registeredVoters: r.registeredVoters || 0,
        accreditedVoters: r.accreditedVoters || 0,
        ballotsIssued: r.ballotsIssued || 0,
        ballotsUnused: r.ballotsUnused || 0,
        spoiledBallots: r.spoiledBallots || 0,
        rejectedBallots: r.rejectedBallots || 0,
        totalValidVotes: r.totalValidVotes || 0,
        totalVotesCast: r.totalVotesCast || 0,
        confirmationCode: r.confirmationCode || null,
        serverTimestamp: r.serverTimestamp || null,
        partyVotes: r.submissionId ? (partyVotesMap.get(r.submissionId) || []) : [],
        evidence: r.submissionId ? (evidenceMap.get(r.submissionId) || []) : [],
      };
    });

    return c.json({
      success: true,
      count: data.length,
      total,
      offset,
      limit,
      data,
    });
  }

  const conditions = [
    eq(resultSubmissions.contestId, contestId),
    eq(resultSubmissions.isActive, 1),
    eq(resultSubmissions.status, 'submitted'),
  ];

  if (stateCode) conditions.push(eq(resultSubmissions.stateCode, stateCode));
  if (lgaCode) conditions.push(eq(resultSubmissions.lgaCode, lgaCode));
  if (wardCode) conditions.push(eq(resultSubmissions.wardCode, wardCode));

  if (search) {
    conditions.push(
      sql`(${resultSubmissions.pollingUnitCode} LIKE ${'%' + search + '%'} OR ${pollingUnits.name} LIKE ${'%' + search + '%'} OR ${pollingUnits.delimitationCode} LIKE ${'%' + search + '%'})`
    );
  }

  const query = db
    .select({
      submissionId: resultSubmissions.id,
      pollingUnitCode: resultSubmissions.pollingUnitCode,
      pollingUnitName: pollingUnits.name,
      delimitationCode: pollingUnits.delimitationCode,
      stateCode: resultSubmissions.stateCode,
      lgaCode: resultSubmissions.lgaCode,
      wardCode: resultSubmissions.wardCode,
      revision: resultSubmissions.revision,
      registeredVoters: resultSubmissions.registeredVoters,
      accreditedVoters: resultSubmissions.accreditedVoters,
      ballotsIssued: resultSubmissions.ballotsIssued,
      ballotsUnused: resultSubmissions.ballotsUnused,
      spoiledBallots: resultSubmissions.spoiledBallots,
      rejectedBallots: resultSubmissions.rejectedBallots,
      totalValidVotes: resultSubmissions.totalValidVotes,
      totalVotesCast: resultSubmissions.totalVotesCast,
      confirmationCode: resultSubmissions.confirmationCode,
      serverTimestamp: resultSubmissions.serverTimestamp,
    })
    .from(resultSubmissions)
    .innerJoin(
      pollingUnits,
      and(
        eq(resultSubmissions.stateCode, pollingUnits.stateCode),
        eq(resultSubmissions.lgaCode, pollingUnits.lgaCode),
        eq(resultSubmissions.wardCode, pollingUnits.wardCode),
        eq(resultSubmissions.pollingUnitCode, pollingUnits.code)
      )
    )
    .where(and(...conditions))
    .orderBy(resultSubmissions.pollingUnitCode)
    .limit(limit)
    .offset(offset);

  const rows = await query;

  // Retrieve party votes & evidence for returned submissions
  const subIds = rows.map((r) => r.submissionId);
  const partyVotesMap = new Map<string, any[]>();
  const evidenceMap = new Map<string, any[]>();

  if (subIds.length > 0) {
    const pvRows = await db
      .select({
        submissionId: submissionPartyVotes.submissionId,
        partyCode: parties.code,
        partyName: parties.name,
        voteCount: submissionPartyVotes.voteCount,
      })
      .from(submissionPartyVotes)
      .innerJoin(parties, eq(submissionPartyVotes.partyId, parties.id))
      .where(inArray(submissionPartyVotes.submissionId, subIds));

    for (const pv of pvRows) {
      if (!partyVotesMap.has(pv.submissionId)) {
        partyVotesMap.set(pv.submissionId, []);
      }
      partyVotesMap.get(pv.submissionId)!.push({
        partyCode: pv.partyCode,
        partyName: pv.partyName,
        voteCount: pv.voteCount,
      });
    }

    const evRows = await db
      .select({
        id: evidenceFiles.id,
        submissionId: evidenceFiles.submissionId,
        evidenceType: evidenceFiles.evidenceType,
        mimeType: evidenceFiles.mimeType,
        fileSizeBytes: evidenceFiles.fileSizeBytes,
        sha256: evidenceFiles.sha256,
        createdAt: evidenceFiles.createdAt,
      })
      .from(evidenceFiles)
      .where(inArray(evidenceFiles.submissionId, subIds));

    for (const ev of evRows) {
      if (!ev.submissionId) continue;
      if (!evidenceMap.has(ev.submissionId)) {
        evidenceMap.set(ev.submissionId, []);
      }
      evidenceMap.get(ev.submissionId)!.push({
        id: ev.id,
        evidenceType: ev.evidenceType,
        mimeType: ev.mimeType,
        fileSizeBytes: ev.fileSizeBytes,
        sha256: ev.sha256,
        createdAt: ev.createdAt,
        downloadUrl: `/api/v2/public/results/${contestId}/evidence/${ev.id}`,
      });
    }
  }

  const [countResult] = await db
    .select({ count: sql<number>`count(*)` })
    .from(resultSubmissions)
    .innerJoin(
      pollingUnits,
      and(
        eq(resultSubmissions.stateCode, pollingUnits.stateCode),
        eq(resultSubmissions.lgaCode, pollingUnits.lgaCode),
        eq(resultSubmissions.wardCode, pollingUnits.wardCode),
        eq(resultSubmissions.pollingUnitCode, pollingUnits.code)
      )
    )
    .where(and(...conditions));

  const total = Number(countResult?.count || 0);

  const data = rows.map((r) => ({
    pollingUnitCode: r.pollingUnitCode,
    pollingUnitName: r.pollingUnitName,
    delimitationCode: r.delimitationCode,
    stateCode: r.stateCode,
    lgaCode: r.lgaCode,
    wardCode: r.wardCode,
    status: 'received',
    isSubmitted: true,
    revision: r.revision,
    registeredVoters: r.registeredVoters,
    accreditedVoters: r.accreditedVoters,
    rejectedBallots: r.rejectedBallots,
    totalValidVotes: r.totalValidVotes,
    totalVotesCast: r.totalVotesCast,
    confirmationCode: r.confirmationCode,
    serverTimestamp: r.serverTimestamp,
    partyVotes: partyVotesMap.get(r.submissionId) || [],
    evidence: evidenceMap.get(r.submissionId) || [],
  }));

  return c.json({
    success: true,
    count: data.length,
    total,
    offset,
    limit,
    data,
  });
});

/**
 * Helper to stream public evidence (EC8A photo or declaration video) for published contests.
 */
async function getPublicEvidenceHandler(c: any, contestId?: string, evidenceId?: string) {
  const db = createDb(c.env.DB);
  const evId = evidenceId || c.req.param('evidenceId') || c.req.param('id');
  const contId = contestId || c.req.param('contestId');

  if (!evId) {
    return c.json({ success: false, error: { code: 'BAD_REQUEST', message: 'Evidence ID is required.' } }, 400);
  }

  const [evidence] = await db
    .select()
    .from(evidenceFiles)
    .where(eq(evidenceFiles.id, evId))
    .limit(1);

  if (!evidence) {
    return c.json({ success: false, error: { code: 'NOT_FOUND', message: 'Evidence file not found.' } }, 404);
  }

  if (evidence.verificationStatus === 'quarantined') {
    return c.json({ success: false, error: { code: 'QUARANTINED', message: 'Evidence file is quarantined.' } }, 403);
  }

  // If contestId specified or evidence is linked to contest/submission, ensure contest is published
  let effectiveContestId = contId || evidence.contestId;
  if (!effectiveContestId && evidence.submissionId) {
    const [sub] = await db
      .select({ contestId: resultSubmissions.contestId, status: resultSubmissions.status, isActive: resultSubmissions.isActive })
      .from(resultSubmissions)
      .where(eq(resultSubmissions.id, evidence.submissionId))
      .limit(1);
    if (sub && sub.status === 'submitted' && sub.isActive === 1) {
      effectiveContestId = sub.contestId;
    }
  }

  if (effectiveContestId) {
    const pub = await getPublishedContest(db, effectiveContestId);
    if (!pub) {
      c.header('Cache-Control', NO_CACHE_HEADER_VALUE);
      return c.json(
        {
          success: false,
          error: {
            code: 'RESULT_NOT_PUBLISHED',
            message: 'Official results for this contest have not been published.',
          },
        },
        404
      );
    }
  }

  if (!c.env.EVIDENCE || typeof c.env.EVIDENCE.get !== 'function') {
    return c.json(
      { success: false, error: { code: 'R2_UNAVAILABLE', message: 'Evidence storage bucket is not available.' } },
      503
    );
  }

  const r2Object = await c.env.EVIDENCE.get(evidence.objectKey);
  if (!r2Object) {
    return c.json(
      { success: false, error: { code: 'OBJECT_NOT_FOUND', message: 'Evidence binary not found in storage.' } },
      404
    );
  }

  const headers = new Headers();
  headers.set('Content-Type', evidence.mimeType);
  headers.set('Content-Length', String(evidence.fileSizeBytes));
  if (evidence.sha256) {
    headers.set('ETag', `"${evidence.sha256}"`);
  }
  headers.set('Cache-Control', 'public, max-age=86400, s-maxage=86400, immutable');

  if (typeof (r2Object as any).arrayBuffer === 'function') {
    const arrayBuf = await (r2Object as any).arrayBuffer();
    return new Response(arrayBuf, { status: 200, headers });
  }

  return new Response((r2Object as any).body, { status: 200, headers });
}

/**
 * GET /api/v2/public/results/:contestId/evidence/:evidenceId
 * Streams public evidence for published contest with immutable caching.
 */
publicRouter.get('/results/:contestId/evidence/:evidenceId', async (c) => {
  return getPublicEvidenceHandler(c, c.req.param('contestId'), c.req.param('evidenceId'));
});

/**
 * GET /api/v2/public/evidence/:evidenceId
 * Direct public evidence endpoint.
 */
publicRouter.get('/evidence/:evidenceId', async (c) => {
  return getPublicEvidenceHandler(c, undefined, c.req.param('evidenceId'));
});

/**
 * GET /api/v2/public/results/:contestId/history
 * Transparency revision log for corrections to published results.
 */
publicRouter.get('/results/:contestId/history', async (c) => {
  return getContestHistoryHandler(c, c.req.param('contestId'));
});

/**
 * GET /api/v2/public/results/:contestId/export
 * Downloadable reports in CSV or JSON format matching published totals.
 */
publicRouter.get('/results/:contestId/export', async (c) => {
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');
  const format = (c.req.query('format') || 'csv').toLowerCase();

  const pub = await getPublishedContest(db, contestId);
  if (!pub) {
    c.header('Cache-Control', NO_CACHE_HEADER_VALUE);
    return c.json(
      {
        success: false,
        error: {
          code: 'RESULT_NOT_PUBLISHED',
          message: 'Official results for this contest have not been published.',
        },
      },
      404
    );
  }

  const breakdownLevel = pub.contestLevel === 'national' ? 'state' : 'lga';
  const rows = await db
    .select()
    .from(aggregatedResults)
    .where(
      and(
        eq(aggregatedResults.contestId, contestId),
        eq(aggregatedResults.level, breakdownLevel as any)
      )
    )
    .orderBy(aggregatedResults.entityName);

  if (format === 'json') {
    const [topLevel] = await db
      .select()
      .from(aggregatedResults)
      .where(
        and(
          eq(aggregatedResults.contestId, contestId),
          eq(
            aggregatedResults.level,
            pub.contestLevel === 'national' ? 'national' : 'state'
          )
        )
      )
      .limit(1);

    return c.json({
      success: true,
      contest: {
        id: pub.contestId,
        name: pub.contestName,
        code: pub.contestCode,
        level: pub.contestLevel,
        publishedAt: pub.publishedAt,
        hasCorrections: pub.hasCorrections === 1,
      },
      overview: topLevel
        ? {
            ...topLevel,
            partyVotes: topLevel.partyVotesJson ? JSON.parse(topLevel.partyVotesJson) : [],
          }
        : null,
      breakdown: rows.map((r) => ({
        ...r,
        partyVotes: r.partyVotesJson ? JSON.parse(r.partyVotesJson) : [],
      })),
    });
  }

  // Generate CSV
  const partySet = new Set<string>();
  const parsedRows = rows.map((r) => {
    let partyVotes: any[] = [];
    try {
      partyVotes = r.partyVotesJson ? JSON.parse(r.partyVotesJson) : [];
    } catch {
      partyVotes = [];
    }
    const pvMap = new Map<string, number>();
    for (const pv of partyVotes) {
      partySet.add(pv.partyCode);
      pvMap.set(pv.partyCode, Number(pv.voteCount || 0));
    }
    return {
      entityCode: r.entityCode,
      entityName: r.entityName,
      level: r.level,
      registeredVoters: r.registeredVoters,
      accreditedVoters: r.accreditedVoters,
      totalValidVotes: r.totalValidVotes,
      totalVotesCast: r.totalVotesCast,
      rejectedBallots: r.rejectedBallots,
      submittedPollingUnits: r.submittedPollingUnits,
      totalPollingUnits: r.totalPollingUnits,
      coveragePercentage: r.coveragePercentage,
      partyMap: pvMap,
    };
  });

  const sortedParties = Array.from(partySet).sort();

  // CSV Headers
  const headers = [
    'Level',
    'Entity Code',
    'Entity Name',
    'Registered Voters',
    'Accredited Voters',
    'Turnout %',
    'Total Valid Votes',
    'Total Votes Cast',
    'Rejected Ballots',
    'Reporting PUs',
    'Total PUs',
    'Coverage %',
    ...sortedParties.map((p) => `${p} Votes`),
  ];

  const csvLines: string[] = [headers.join(',')];

  for (const r of parsedRows) {
    const turnout =
      r.registeredVoters > 0
        ? Math.round((r.accreditedVoters / r.registeredVoters) * 10000) / 100
        : 0;

    const partyColumns = sortedParties.map((p) => r.partyMap.get(p) || 0);

    const line = [
      `"${r.level}"`,
      `"${r.entityCode}"`,
      `"${r.entityName.replace(/"/g, '""')}"`,
      r.registeredVoters,
      r.accreditedVoters,
      turnout,
      r.totalValidVotes,
      r.totalVotesCast,
      r.rejectedBallots,
      r.submittedPollingUnits,
      r.totalPollingUnits,
      r.coveragePercentage,
      ...partyColumns,
    ].join(',');

    csvLines.push(line);
  }

  const csvContent = csvLines.join('\n');
  return new Response(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="results-${contestId}.csv"`,
      'Cache-Control': CACHE_HEADER_VALUE,
    },
  });
});

// Backward compatibility alias
export const publicResultsRouter = publicRouter;
