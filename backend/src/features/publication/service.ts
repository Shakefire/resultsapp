// backend/src/features/publication/service.ts
import { eq, and, desc, sql, inArray } from 'drizzle-orm';
import type { D1Database } from '@cloudflare/workers-types';
import { createDb } from '../../database/client';
import {
  publishedContests,
  publishedResultHistory,
  contests,
  elections,
  aggregatedResults,
  auditEvents,
  resultCorrections,
} from '../../database/schema';

export class PublicationService {
  constructor(private db: ReturnType<typeof createDb>) {}

  /**
   * Retrieves the publication status record for a given contest
   */
  async getPublication(contestId: string) {
    const [row] = await this.db
      .select()
      .from(publishedContests)
      .where(eq(publishedContests.contestId, contestId))
      .limit(1);

    return row || null;
  }

  /**
   * Checks whether a contest is officially published
   */
  async isContestPublished(contestId: string): Promise<boolean> {
    const pub = await this.getPublication(contestId);
    return pub !== null && pub.status === 'published';
  }

  /**
   * Lists all contests and their publication statuses along with collation coverage
   */
  async listPublications(electionId?: string) {
    const contestRows = electionId
      ? await this.db.select().from(contests).where(eq(contests.electionId, electionId))
      : await this.db.select().from(contests);

    const pubRows = await this.db.select().from(publishedContests);
    const pubMap = new Map(pubRows.map((p) => [p.contestId, p]));

    const electionIds = Array.from(new Set(contestRows.map((c) => c.electionId)));
    const elecRows =
      electionIds.length > 0
        ? await this.db.select().from(elections).where(inArray(elections.id, electionIds))
        : [];
    const elecMap = new Map(elecRows.map((e) => [e.id, e]));

    // Attach highest-level aggregated result for each contest
    const resultList = [];
    for (const contest of contestRows) {
      const pub = pubMap.get(contest.id);
      const elec = elecMap.get(contest.electionId);

      const [agg] = await this.db
        .select()
        .from(aggregatedResults)
        .where(
          and(
            eq(aggregatedResults.contestId, contest.id),
            eq(
              aggregatedResults.level,
              contest.geographicScope === 'national' ? 'national' : 'state'
            )
          )
        )
        .limit(1);

      resultList.push({
        contestId: contest.id,
        contestName: contest.name,
        contestCode: contest.code,
        contestLevel: contest.geographicScope,
        stateCode: contest.stateCode,
        electionId: contest.electionId,
        electionTitle: elec?.name || '',
        electionType: elec?.electionType || '',
        electionDate: elec?.opensAt || '',
        publicationId: pub?.id || null,
        publicationStatus: pub?.status || 'unpublished',
        publishedAt: pub?.publishedAt || null,
        publishedBy: pub?.publishedBy || null,
        unpublishedAt: pub?.unpublishedAt || null,
        unpublishReason: pub?.unpublishReason || null,
        hasCorrections: pub?.hasCorrections === 1,
        correctionCount: pub?.correctionCount || 0,
        lastCorrectionAt: pub?.lastCorrectionAt || null,
        totalPollingUnits: agg?.totalPollingUnits || 0,
        submittedPollingUnits: agg?.submittedPollingUnits || 0,
        coveragePercentage: agg?.coveragePercentage || 0,
        totalValidVotes: agg?.totalValidVotes || 0,
        totalVotesCast: agg?.totalVotesCast || 0,
      });
    }

    return resultList;
  }

  /**
   * Authorizes and publishes a contest result
   */
  async publishContest(contestId: string, adminUserId: string, notes?: string) {
    const [contest] = await this.db
      .select()
      .from(contests)
      .where(eq(contests.id, contestId))
      .limit(1);

    if (!contest) {
      throw new Error(`CONTEST_NOT_FOUND: Contest '${contestId}' does not exist.`);
    }

    // Verify election exists
    const [election] = await this.db
      .select()
      .from(elections)
      .where(eq(elections.id, contest.electionId))
      .limit(1);

    if (!election) {
      throw new Error(`ELECTION_NOT_FOUND: Election '${contest.electionId}' does not exist.`);
    }

    // Verify collated aggregated results exist
    const [agg] = await this.db
      .select()
      .from(aggregatedResults)
      .where(eq(aggregatedResults.contestId, contestId))
      .limit(1);

    if (!agg || agg.submittedPollingUnits === 0) {
      throw new Error(
        'NO_COLLATED_RESULTS: Cannot publish contest results before collation has occurred with at least one submitted result.'
      );
    }

    const now = new Date().toISOString();
    const existing = await this.getPublication(contestId);
    const pubId = existing?.id || crypto.randomUUID();
    const auditId = crypto.randomUUID();

    const resultObj = {
      id: pubId,
      contestId,
      electionId: contest.electionId,
      status: 'published',
      publishedAt: now,
      publishedBy: adminUserId,
      notes: notes || existing?.notes || null,
    };

    const auditEntry = this.db.insert(auditEvents).values({
      id: auditId,
      actorId: adminUserId,
      action: 'CONTEST_PUBLISHED',
      entityType: 'contest',
      entityId: contestId,
      reason: `Contest '${contest.name}' officially published by ${adminUserId}`,
      afterJson: JSON.stringify(resultObj),
    });

    if (existing) {
      await this.db.batch([
        this.db
          .update(publishedContests)
          .set({
            status: 'published',
            publishedBy: adminUserId,
            publishedAt: now,
            unpublishedBy: null,
            unpublishedAt: null,
            unpublishReason: null,
            notes: notes || existing.notes,
            updatedAt: now,
          })
          .where(eq(publishedContests.id, existing.id)),
        auditEntry,
      ]);
    } else {
      const [corrRow] = await this.db
        .select({ count: sql<number>`count(*)` })
        .from(resultCorrections)
        .where(eq(resultCorrections.contestId, contestId));
      const initialCorrCount = corrRow ? Number(corrRow.count) : 0;

      await this.db.batch([
        this.db.insert(publishedContests).values({
          id: pubId,
          contestId,
          electionId: contest.electionId,
          status: 'published',
          publishedBy: adminUserId,
          publishedAt: now,
          hasCorrections: initialCorrCount > 0 ? 1 : 0,
          correctionCount: initialCorrCount,
          lastCorrectionAt: initialCorrCount > 0 ? now : null,
          notes: notes || null,
          createdAt: now,
          updatedAt: now,
        }),
        auditEntry,
      ]);
    }

    return resultObj;
  }

  /**
   * Retracts / unpublishes a contest result with mandatory justification
   */
  async unpublishContest(contestId: string, adminUserId: string, reason: string) {
    if (!reason || reason.trim().length === 0) {
      throw new Error('REASON_REQUIRED: Unpublishing a contest requires an official justification reason.');
    }

    const existing = await this.getPublication(contestId);
    if (!existing || existing.status !== 'published') {
      throw new Error('NOT_PUBLISHED: Contest is not currently published.');
    }

    const now = new Date().toISOString();
    const auditId = crypto.randomUUID();
    const unpublishObj = {
      id: existing.id,
      contestId,
      status: 'unpublished',
      unpublishedAt: now,
      unpublishedBy: adminUserId,
      unpublishReason: reason.trim(),
    };

    await this.db.batch([
      this.db
        .update(publishedContests)
        .set({
          status: 'unpublished',
          unpublishedBy: adminUserId,
          unpublishedAt: now,
          unpublishReason: reason.trim(),
          updatedAt: now,
        })
        .where(eq(publishedContests.id, existing.id)),
      this.db.insert(auditEvents).values({
        id: auditId,
        actorId: adminUserId,
        action: 'CONTEST_UNPUBLISHED',
        entityType: 'contest',
        entityId: contestId,
        reason: `Contest '${contestId}' unpublished. Reason: ${reason.trim()}`,
        afterJson: JSON.stringify(unpublishObj),
      }),
    ]);

    return unpublishObj;
  }

  /**
   * Records a Super Admin result correction to published result history
   */
  async recordCorrection(
    contestId: string,
    data: {
      correctionId?: string;
      previousRevision: number;
      newRevision: number;
      summaryDiff: string;
      reason: string;
      correctedBy: string;
      snapshotFiguresJson?: string;
    }
  ) {
    const existing = await this.getPublication(contestId);
    if (!existing) return null;

    const now = new Date().toISOString();
    const historyId = crypto.randomUUID();

    // 1 & 2. Atomic batch insert into published_result_history and update publishedContests
    await this.db.batch([
      this.db.insert(publishedResultHistory).values({
        id: historyId,
        contestId,
        correctionId: data.correctionId || null,
        previousRevision: data.previousRevision,
        newRevision: data.newRevision,
        summaryDiff: data.summaryDiff,
        reason: data.reason,
        correctedBy: data.correctedBy,
        correctedAt: now,
        snapshotFiguresJson: data.snapshotFiguresJson || null,
        createdAt: now,
      }),
      this.db
        .update(publishedContests)
        .set({
          hasCorrections: 1,
          correctionCount: (existing.correctionCount || 0) + 1,
          lastCorrectionAt: now,
          updatedAt: now,
        })
        .where(eq(publishedContests.id, existing.id)),
    ]);

    return {
      historyId,
      contestId,
      hasCorrections: 1,
      correctionCount: (existing.correctionCount || 0) + 1,
      lastCorrectionAt: now,
    };
  }

  /**
   * Retrieves public transparency correction history for a contest
   */
  async getContestHistory(contestId: string) {
    return this.db
      .select({
        id: publishedResultHistory.id,
        contestId: publishedResultHistory.contestId,
        previousRevision: publishedResultHistory.previousRevision,
        newRevision: publishedResultHistory.newRevision,
        summaryDiff: publishedResultHistory.summaryDiff,
        reason: publishedResultHistory.reason,
        correctedBy: publishedResultHistory.correctedBy,
        correctedAt: publishedResultHistory.correctedAt,
        snapshotFiguresJson: publishedResultHistory.snapshotFiguresJson,
        createdAt: publishedResultHistory.createdAt,
      })
      .from(publishedResultHistory)
      .where(eq(publishedResultHistory.contestId, contestId))
      .orderBy(desc(publishedResultHistory.createdAt));
  }
}
