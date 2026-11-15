// backend/src/features/public/router.ts
// Public Results Publication and Transparency Portal Endpoints (/api/v2/public/results)
// Strict server-side publication enforcement, zero PII exposure, and transparent revision logs.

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
} from '../../database/schema';

export const publicResultsRouter = new Hono<{ Bindings: Env }>();

const CACHE_HEADER_VALUE = 'public, max-age=60, s-maxage=300, stale-while-revalidate=60';

// Global cache-control middleware for all public results endpoints
publicResultsRouter.use('*', async (c, next) => {
  await next();
  c.header('Cache-Control', CACHE_HEADER_VALUE);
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

/**
 * GET /api/v2/public/results/elections
 * Lists elections that have at least one officially published contest.
 */
publicResultsRouter.get('/elections', async (c) => {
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
});

/**
 * GET /api/v2/public/results/contests
 * Lists all published contests, optionally filtered by electionId.
 */
publicResultsRouter.get('/contests', async (c) => {
  const db = createDb(c.env.DB);
  const electionId = c.req.query('electionId');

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
});

/**
 * GET /api/v2/public/results/summary
 * Overview of published election outcomes.
 */
publicResultsRouter.get('/summary', async (c) => {
  const db = createDb(c.env.DB);

  // Total published contests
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

    // Leader is candidate with highest votes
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
});

/**
 * GET /api/v2/public/results/:contestId
 * Authoritative aggregated result for a published contest.
 * Returns 404 RESULT_NOT_PUBLISHED if unpublished.
 */
publicResultsRouter.get('/:contestId', async (c) => {
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');

  const pub = await getPublishedContest(db, contestId);
  if (!pub) {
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
});

/**
 * GET /api/v2/public/results/:contestId/breakdown
 * Hierarchical breakdown of published aggregates.
 * National -> States; State -> LGAs; LGA -> Wards.
 */
publicResultsRouter.get('/:contestId/breakdown', async (c) => {
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');

  const pub = await getPublishedContest(db, contestId);
  if (!pub) {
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

  const parentLevel = c.req.query('parentLevel')?.toLowerCase();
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
publicResultsRouter.get('/:contestId/polling-units', async (c) => {
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');

  const pub = await getPublishedContest(db, contestId);
  if (!pub) {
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
  const limit = Math.min(Number(c.req.query('limit')) || 50, 100);
  const offset = Number(c.req.query('offset')) || 0;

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

  // Retrieve party votes for returned submissions
  const subIds = rows.map((r) => r.submissionId);
  const partyVotesMap = new Map<string, any[]>();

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
    revision: r.revision,
    registeredVoters: r.registeredVoters,
    accreditedVoters: r.accreditedVoters,
    rejectedBallots: r.rejectedBallots,
    totalValidVotes: r.totalValidVotes,
    totalVotesCast: r.totalVotesCast,
    confirmationCode: r.confirmationCode,
    serverTimestamp: r.serverTimestamp,
    partyVotes: partyVotesMap.get(r.submissionId) || [],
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
 * GET /api/v2/public/results/:contestId/history
 * Transparency revision log for corrections to published results.
 */
publicResultsRouter.get('/:contestId/history', async (c) => {
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');

  const pub = await getPublishedContest(db, contestId);
  if (!pub) {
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
});

/**
 * GET /api/v2/public/results/:contestId/export
 * Downloadable reports in CSV or JSON format matching published totals.
 */
publicResultsRouter.get('/:contestId/export', async (c) => {
  const db = createDb(c.env.DB);
  const contestId = c.req.param('contestId');
  const format = (c.req.query('format') || 'csv').toLowerCase();

  const pub = await getPublishedContest(db, contestId);
  if (!pub) {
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

  // Fetch all aggregated breakdown rows (state level for national contest, or lga level for state contest)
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
  // 1. Collect all distinct party codes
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
