// backend/src/features/collation/service.ts
import { eq, and, sql, desc, inArray } from 'drizzle-orm';
import type { DrizzleDb } from '../../database/client';
import {
  contests,
  elections,
  parties,
  candidates,
} from '../../database/schema/elections';
import {
  resultSubmissions,
  submissionPartyVotes,
} from '../../database/schema/results';
import {
  states,
  lgas,
  wards,
  pollingUnits,
} from '../../database/schema/geography';
import {
  aggregatedResults,
  collationAnomalies,
  collationJobs,
} from '../../database/schema/collation';
import { evidenceFiles } from '../../database/schema/evidence';
import type { UserDutyAssignment } from '../auth/service';
import { hasGeographicAuthority, isSuperAdmin } from '../../middleware/rbac';

export interface RecalculateOptions {
  triggerReason?: 'RESULT_SUBMISSION' | 'SUPER_ADMIN_CORRECTION' | 'MANUAL_TRIGGER' | 'QUEUE_TRIGGER';
  stateCode?: string;
  lgaCode?: string;
  wardCode?: string;
}

export interface PartyTally {
  partyId: string;
  partyCode: string;
  partyName: string;
  candidateName: string | null;
  voteCount: number;
  percentage: number;
}

export class CollationService {
  constructor(private db: DrizzleDb) {}

  /**
   * Deterministically recalculates and materializes aggregated collation results
   * for a given contest across all levels: Ward -> LGA -> State -> National.
   * Also performs anomaly detection across all eligible submissions.
   */
  async recalculateContestAggregates(contestId: string, options: RecalculateOptions = {}): Promise<void> {
    const triggerReason = options.triggerReason || 'MANUAL_TRIGGER';
    const jobId = crypto.randomUUID();
    const now = new Date().toISOString();

    // 1. Create or log job
    try {
      await this.db.insert(collationJobs).values({
        id: jobId,
        contestId,
        triggerReason,
        status: 'processing',
        startedAt: now,
      });
    } catch {
      // Non-blocking if table or duplicate logging fails
    }

    // 2. Fetch Contest & Election info
    const [contest] = await this.db.select().from(contests).where(eq(contests.id, contestId)).limit(1);
    if (!contest) {
      throw new Error(`Contest '${contestId}' not found for collation.`);
    }

    const [election] = await this.db.select().from(elections).where(eq(elections.id, contest.electionId)).limit(1);
    const electionId = election?.id || contest.electionId;

    // 3. Fetch all eligible active submissions for this contest
    // Strictly Authoritative Rule: ONLY is_active = 1 and status = 'submitted'
    const submissions = await this.db
      .select()
      .from(resultSubmissions)
      .where(
        and(
          eq(resultSubmissions.contestId, contestId),
          eq(resultSubmissions.isActive, 1),
          eq(resultSubmissions.status, 'submitted')
        )
      );

    // 4. Fetch party votes for all eligible submissions
    const subIds = submissions.map((s) => s.id);
    const allParties = await this.db.select().from(parties);
    const allCandidates = await this.db.select().from(candidates).where(eq(candidates.contestId, contestId));
    const partyMap = new Map(allParties.map((p) => [p.id, p]));
    const candidateMap = new Map(allCandidates.map((c) => [c.id, c]));

    let partyVotesRows: Array<{
      submissionId: string;
      partyId: string;
      voteCount: number;
      partyCode: string;
      partyName: string;
      candidateName: string | null;
    }> = [];

    if (subIds.length > 0) {
      // Query raw party votes
      const votes = await this.db
        .select()
        .from(submissionPartyVotes)
        .where(inArray(submissionPartyVotes.submissionId, subIds));

      partyVotesRows = votes.map((v) => {
        const p = partyMap.get(v.partyId);
        const c = v.candidateId ? candidateMap.get(v.candidateId) : undefined;
        return {
          submissionId: v.submissionId,
          partyId: v.partyId,
          voteCount: v.voteCount,
          partyCode: p?.code || 'UNK',
          partyName: p?.name || 'Unknown Party',
          candidateName: c?.name || null,
        };
      });
    }

    // Map submissions by ID
    const subPartyVotesMap = new Map<string, typeof partyVotesRows>();
    for (const pv of partyVotesRows) {
      if (!subPartyVotesMap.has(pv.submissionId)) {
        subPartyVotesMap.set(pv.submissionId, []);
      }
      subPartyVotesMap.get(pv.submissionId)!.push(pv);
    }

    // 5. Run Anomaly Detection on all active submissions
    await this.detectSubmissionsAnomalies(contestId, submissions, subPartyVotesMap);

    // 6. Preload Geography total polling units counts
    // Build maps for total PUs per Ward, LGA, State, and National
    const [allStates, allLgas, allWards] = await Promise.all([
      this.db.select().from(states),
      this.db.select().from(lgas),
      this.db.select().from(wards),
    ]);

    const stateMap = new Map(allStates.map((s) => [s.code, s.name]));
    const lgaMap = new Map(allLgas.map((l) => [`${l.stateCode}-${l.code}`, l.name]));
    const wardMap = new Map(allWards.map((w) => [`${w.stateCode}-${w.lgaCode}-${w.code}`, w.name]));

    // Query Total Polling Units counts grouped by geography
    // To be lightning fast and completely exact:
    const puCounts = await this.db
      .select({
        stateCode: pollingUnits.stateCode,
        lgaCode: pollingUnits.lgaCode,
        wardCode: pollingUnits.wardCode,
        count: sql<number>`count(*)`,
      })
      .from(pollingUnits)
      .groupBy(pollingUnits.stateCode, pollingUnits.lgaCode, pollingUnits.wardCode);

    const wardPuCountMap = new Map<string, number>();
    const lgaPuCountMap = new Map<string, number>();
    const statePuCountMap = new Map<string, number>();
    let nationalTotalPus = 0;

    for (const row of puCounts) {
      const c = Number(row.count) || 0;
      nationalTotalPus += c;

      const wardKey = `${row.stateCode}-${row.lgaCode}-${row.wardCode}`;
      wardPuCountMap.set(wardKey, (wardPuCountMap.get(wardKey) || 0) + c);

      const lgaKey = `${row.stateCode}-${row.lgaCode}`;
      lgaPuCountMap.set(lgaKey, (lgaPuCountMap.get(lgaKey) || 0) + c);

      statePuCountMap.set(row.stateCode, (statePuCountMap.get(row.stateCode) || 0) + c);
    }

    // 7. Deterministic Hierarchical Rollups
    // Helper to calculate party tallies
    const computePartyTallies = (pvList: typeof partyVotesRows, totalValid: number): PartyTally[] => {
      const tallyMap = new Map<string, PartyTally>();

      // Pre-seed all registered political parties so zero-vote participants are included
      for (const p of allParties) {
        const c = allCandidates.find((cand) => cand.partyId === p.id);
        tallyMap.set(p.id, {
          partyId: p.id,
          partyCode: p.code,
          partyName: p.name,
          candidateName: c?.name || null,
          voteCount: 0,
          percentage: 0,
        });
      }

      for (const pv of pvList) {
        if (!tallyMap.has(pv.partyId)) {
          tallyMap.set(pv.partyId, {
            partyId: pv.partyId,
            partyCode: pv.partyCode,
            partyName: pv.partyName,
            candidateName: pv.candidateName,
            voteCount: 0,
            percentage: 0,
          });
        }
        const t = tallyMap.get(pv.partyId)!;
        t.voteCount += pv.voteCount;
        if (!t.candidateName && pv.candidateName) {
          t.candidateName = pv.candidateName;
        }
      }

      const result = Array.from(tallyMap.values());
      for (const item of result) {
        item.percentage = totalValid > 0 ? Number(((item.voteCount / totalValid) * 100).toFixed(2)) : 0;
      }
      return result.sort((a, b) => b.voteCount - a.voteCount);
    };

    // --- 7.1 WARD LEVEL AGGREGATION ---
    const collationBatch: any[] = [];
    const wardGroups = new Map<string, typeof submissions>();
    for (const sub of submissions) {
      const wardKey = `${sub.stateCode}-${sub.lgaCode}-${sub.wardCode}`;
      if (!wardGroups.has(wardKey)) {
        wardGroups.set(wardKey, []);
      }
      wardGroups.get(wardKey)!.push(sub);
    }

    for (const [wardKey, subs] of wardGroups.entries()) {
      const [sCode, lCode, wCode] = wardKey.split('-');
      const totalPUs = wardPuCountMap.get(wardKey) || 1;
      const submittedPUs = subs.length;
      const outstandingPUs = Math.max(0, totalPUs - submittedPUs);
      const coverage = totalPUs > 0 ? Number(((submittedPUs / totalPUs) * 100).toFixed(2)) : 0;

      const registered = subs.reduce((acc, s) => acc + s.registeredVoters, 0);
      const accredited = subs.reduce((acc, s) => acc + s.accreditedVoters, 0);
      const ballotsIssued = subs.reduce((acc, s) => acc + (s.ballotsIssued || 0), 0);
      const ballotsUnused = subs.reduce((acc, s) => acc + (s.ballotsUnused || 0), 0);
      const spoiled = subs.reduce((acc, s) => acc + (s.spoiledBallots || 0), 0);
      const rejected = subs.reduce((acc, s) => acc + s.rejectedBallots, 0);
      const validVotes = subs.reduce((acc, s) => acc + s.totalValidVotes, 0);
      const votesCast = subs.reduce((acc, s) => acc + s.totalVotesCast, 0);

      const wardPv = subs.flatMap((s) => subPartyVotesMap.get(s.id) || []);
      const partyTallies = computePartyTallies(wardPv, validVotes);
      const wardName = wardMap.get(wardKey) || `Ward ${wCode}`;

      collationBatch.push(
        this.db
          .insert(aggregatedResults)
          .values({
          id: crypto.randomUUID(),
          contestId,
          electionId,
          level: 'ward',
          entityCode: wardKey,
          entityName: wardName,
          stateCode: sCode,
          lgaCode: lCode,
          wardCode: wCode,
          registeredVoters: registered,
          accreditedVoters: accredited,
          ballotsIssued,
          ballotsUnused,
          spoiledBallots: spoiled,
          rejectedBallots: rejected,
          totalValidVotes: validVotes,
          totalVotesCast: votesCast,
          totalPollingUnits: totalPUs,
          submittedPollingUnits: submittedPUs,
          outstandingPollingUnits: outstandingPUs,
          coveragePercentage: coverage,
          partyVotesJson: JSON.stringify(partyTallies),
          status: outstandingPUs === 0 ? 'completed' : 'in_progress',
          recalculatedAt: now,
          updatedAt: now,
        })
        .onConflictDoUpdate({
          target: [aggregatedResults.contestId, aggregatedResults.level, aggregatedResults.entityCode],
          set: {
            registeredVoters: registered,
            accreditedVoters: accredited,
            ballotsIssued,
            ballotsUnused,
            spoiledBallots: spoiled,
            rejectedBallots: rejected,
            totalValidVotes: validVotes,
            totalVotesCast: votesCast,
            totalPollingUnits: totalPUs,
            submittedPollingUnits: submittedPUs,
            outstandingPollingUnits: outstandingPUs,
            coveragePercentage: coverage,
            partyVotesJson: JSON.stringify(partyTallies),
            status: outstandingPUs === 0 ? 'completed' : 'in_progress',
            recalculatedAt: now,
            updatedAt: now,
          },
        })
      );
    }

    // --- 7.2 LGA LEVEL AGGREGATION ---
    const lgaGroups = new Map<string, typeof submissions>();
    for (const sub of submissions) {
      const lgaKey = `${sub.stateCode}-${sub.lgaCode}`;
      if (!lgaGroups.has(lgaKey)) {
        lgaGroups.set(lgaKey, []);
      }
      lgaGroups.get(lgaKey)!.push(sub);
    }

    for (const [lgaKey, subs] of lgaGroups.entries()) {
      const [sCode, lCode] = lgaKey.split('-');
      const totalPUs = lgaPuCountMap.get(lgaKey) || 1;
      const submittedPUs = subs.length;
      const outstandingPUs = Math.max(0, totalPUs - submittedPUs);
      const coverage = totalPUs > 0 ? Number(((submittedPUs / totalPUs) * 100).toFixed(2)) : 0;

      const registered = subs.reduce((acc, s) => acc + s.registeredVoters, 0);
      const accredited = subs.reduce((acc, s) => acc + s.accreditedVoters, 0);
      const ballotsIssued = subs.reduce((acc, s) => acc + (s.ballotsIssued || 0), 0);
      const ballotsUnused = subs.reduce((acc, s) => acc + (s.ballotsUnused || 0), 0);
      const spoiled = subs.reduce((acc, s) => acc + (s.spoiledBallots || 0), 0);
      const rejected = subs.reduce((acc, s) => acc + s.rejectedBallots, 0);
      const validVotes = subs.reduce((acc, s) => acc + s.totalValidVotes, 0);
      const votesCast = subs.reduce((acc, s) => acc + s.totalVotesCast, 0);

      const lgaPv = subs.flatMap((s) => subPartyVotesMap.get(s.id) || []);
      const partyTallies = computePartyTallies(lgaPv, validVotes);
      const lgaName = lgaMap.get(lgaKey) || `LGA ${lCode}`;

      collationBatch.push(
        this.db
          .insert(aggregatedResults)
          .values({
            id: crypto.randomUUID(),
            contestId,
            electionId,
            level: 'lga',
            entityCode: lgaKey,
            entityName: lgaName,
            stateCode: sCode,
            lgaCode: lCode,
            registeredVoters: registered,
            accreditedVoters: accredited,
            ballotsIssued,
            ballotsUnused,
            spoiledBallots: spoiled,
            rejectedBallots: rejected,
            totalValidVotes: validVotes,
            totalVotesCast: votesCast,
            totalPollingUnits: totalPUs,
            submittedPollingUnits: submittedPUs,
            outstandingPollingUnits: outstandingPUs,
            coveragePercentage: coverage,
            partyVotesJson: JSON.stringify(partyTallies),
            status: outstandingPUs === 0 ? 'completed' : 'in_progress',
            recalculatedAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [aggregatedResults.contestId, aggregatedResults.level, aggregatedResults.entityCode],
            set: {
              registeredVoters: registered,
              accreditedVoters: accredited,
              ballotsIssued,
              ballotsUnused,
              spoiledBallots: spoiled,
              rejectedBallots: rejected,
              totalValidVotes: validVotes,
              totalVotesCast: votesCast,
              totalPollingUnits: totalPUs,
              submittedPollingUnits: submittedPUs,
              outstandingPollingUnits: outstandingPUs,
              coveragePercentage: coverage,
              partyVotesJson: JSON.stringify(partyTallies),
              status: outstandingPUs === 0 ? 'completed' : 'in_progress',
              recalculatedAt: now,
              updatedAt: now,
            },
          })
      );
    }

    // --- 7.3 STATE LEVEL AGGREGATION ---
    const stateGroups = new Map<string, typeof submissions>();
    for (const sub of submissions) {
      if (!stateGroups.has(sub.stateCode)) {
        stateGroups.set(sub.stateCode, []);
      }
      stateGroups.get(sub.stateCode)!.push(sub);
    }

    for (const [sCode, subs] of stateGroups.entries()) {
      const totalPUs = statePuCountMap.get(sCode) || 1;
      const submittedPUs = subs.length;
      const outstandingPUs = Math.max(0, totalPUs - submittedPUs);
      const coverage = totalPUs > 0 ? Number(((submittedPUs / totalPUs) * 100).toFixed(2)) : 0;

      const registered = subs.reduce((acc, s) => acc + s.registeredVoters, 0);
      const accredited = subs.reduce((acc, s) => acc + s.accreditedVoters, 0);
      const ballotsIssued = subs.reduce((acc, s) => acc + (s.ballotsIssued || 0), 0);
      const ballotsUnused = subs.reduce((acc, s) => acc + (s.ballotsUnused || 0), 0);
      const spoiled = subs.reduce((acc, s) => acc + (s.spoiledBallots || 0), 0);
      const rejected = subs.reduce((acc, s) => acc + s.rejectedBallots, 0);
      const validVotes = subs.reduce((acc, s) => acc + s.totalValidVotes, 0);
      const votesCast = subs.reduce((acc, s) => acc + s.totalVotesCast, 0);

      const statePv = subs.flatMap((s) => subPartyVotesMap.get(s.id) || []);
      const partyTallies = computePartyTallies(statePv, validVotes);
      const stateName = stateMap.get(sCode) || `State ${sCode}`;

      collationBatch.push(
        this.db
          .insert(aggregatedResults)
          .values({
            id: crypto.randomUUID(),
            contestId,
            electionId,
            level: 'state',
            entityCode: sCode,
            entityName: stateName,
            stateCode: sCode,
            registeredVoters: registered,
            accreditedVoters: accredited,
            ballotsIssued,
            ballotsUnused,
            spoiledBallots: spoiled,
            rejectedBallots: rejected,
            totalValidVotes: validVotes,
            totalVotesCast: votesCast,
            totalPollingUnits: totalPUs,
            submittedPollingUnits: submittedPUs,
            outstandingPollingUnits: outstandingPUs,
            coveragePercentage: coverage,
            partyVotesJson: JSON.stringify(partyTallies),
            status: outstandingPUs === 0 ? 'completed' : 'in_progress',
            recalculatedAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [aggregatedResults.contestId, aggregatedResults.level, aggregatedResults.entityCode],
            set: {
              registeredVoters: registered,
              accreditedVoters: accredited,
              ballotsIssued,
              ballotsUnused,
              spoiledBallots: spoiled,
              rejectedBallots: rejected,
              totalValidVotes: validVotes,
              totalVotesCast: votesCast,
              totalPollingUnits: totalPUs,
              submittedPollingUnits: submittedPUs,
              outstandingPollingUnits: outstandingPUs,
              coveragePercentage: coverage,
              partyVotesJson: JSON.stringify(partyTallies),
              status: outstandingPUs === 0 ? 'completed' : 'in_progress',
              recalculatedAt: now,
              updatedAt: now,
            },
          })
      );
    }

    // --- 7.4 NATIONAL LEVEL AGGREGATION ---
    // National level aggregation is strictly computed only for contests with national scope
    if (contest.geographicScope === 'national') {
      const totalNationalPUs = nationalTotalPus || 1;
      const submittedNationalPUs = submissions.length;
      const outstandingNationalPUs = Math.max(0, totalNationalPUs - submittedNationalPUs);
      const nationalCoverage = totalNationalPUs > 0 ? Number(((submittedNationalPUs / totalNationalPUs) * 100).toFixed(2)) : 0;

      const natRegistered = submissions.reduce((acc, s) => acc + s.registeredVoters, 0);
      const natAccredited = submissions.reduce((acc, s) => acc + s.accreditedVoters, 0);
      const natBallotsIssued = submissions.reduce((acc, s) => acc + (s.ballotsIssued || 0), 0);
      const natBallotsUnused = submissions.reduce((acc, s) => acc + (s.ballotsUnused || 0), 0);
      const natSpoiled = submissions.reduce((acc, s) => acc + (s.spoiledBallots || 0), 0);
      const natRejected = submissions.reduce((acc, s) => acc + s.rejectedBallots, 0);
      const natValidVotes = submissions.reduce((acc, s) => acc + s.totalValidVotes, 0);
      const natVotesCast = submissions.reduce((acc, s) => acc + s.totalVotesCast, 0);

      const natPv = submissions.flatMap((s) => subPartyVotesMap.get(s.id) || []);
      const natPartyTallies = computePartyTallies(natPv, natValidVotes);

      collationBatch.push(
        this.db
          .insert(aggregatedResults)
          .values({
            id: crypto.randomUUID(),
            contestId,
            electionId,
            level: 'national',
            entityCode: 'NATIONAL',
            entityName: 'Federation of Nigeria',
            registeredVoters: natRegistered,
            accreditedVoters: natAccredited,
            ballotsIssued: natBallotsIssued,
            ballotsUnused: natBallotsUnused,
            spoiledBallots: natSpoiled,
            rejectedBallots: natRejected,
            totalValidVotes: natValidVotes,
            totalVotesCast: natVotesCast,
            totalPollingUnits: totalNationalPUs,
            submittedPollingUnits: submittedNationalPUs,
            outstandingPollingUnits: outstandingNationalPUs,
            coveragePercentage: nationalCoverage,
            partyVotesJson: JSON.stringify(natPartyTallies),
            status: outstandingNationalPUs === 0 ? 'completed' : 'in_progress',
            recalculatedAt: now,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [aggregatedResults.contestId, aggregatedResults.level, aggregatedResults.entityCode],
            set: {
              registeredVoters: natRegistered,
              accreditedVoters: natAccredited,
              ballotsIssued: natBallotsIssued,
              ballotsUnused: natBallotsUnused,
              spoiledBallots: natSpoiled,
              rejectedBallots: natRejected,
              totalValidVotes: natValidVotes,
              totalVotesCast: natVotesCast,
              totalPollingUnits: totalNationalPUs,
              submittedPollingUnits: submittedNationalPUs,
              outstandingPollingUnits: outstandingNationalPUs,
              coveragePercentage: nationalCoverage,
              partyVotesJson: JSON.stringify(natPartyTallies),
              status: outstandingNationalPUs === 0 ? 'completed' : 'in_progress',
              recalculatedAt: now,
              updatedAt: now,
            },
          })
      );
    }

    // Commit all collation level updates atomically in D1
    if (collationBatch.length > 0) {
      await this.db.batch(collationBatch as any);
    }

    // 8. Update job record
    try {
      await this.db
        .update(collationJobs)
        .set({
          status: 'completed',
          completedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(collationJobs.id, jobId));
    } catch {
      // Non-blocking
    }
  }

  /**
   * Scans submissions for statistical, arithmetic, over-voting, and evidence discrepancies.
   * Logs detected anomalies without altering authentic results.
   */
  private async detectSubmissionsAnomalies(
    contestId: string,
    submissions: Array<typeof resultSubmissions.$inferSelect>,
    subPartyVotesMap: Map<string, Array<{ partyId: string; voteCount: number }>>
  ): Promise<void> {
    if (submissions.length === 0) return;

    // Check evidence files for each submission
    const subIds = submissions.map((s) => s.id);
    const attachedEvidence = await this.db
      .select({ submissionId: evidenceFiles.submissionId, count: sql<number>`count(*)` })
      .from(evidenceFiles)
      .where(inArray(evidenceFiles.submissionId, subIds))
      .groupBy(evidenceFiles.submissionId);

    const evidenceCountMap = new Map<string, number>();
    for (const row of attachedEvidence) {
      if (row.submissionId) {
        evidenceCountMap.set(row.submissionId, Number(row.count) || 0);
      }
    }

    // Existing unresolved anomalies for this contest to prevent duplicates
    const existing = await this.db
      .select()
      .from(collationAnomalies)
      .where(and(eq(collationAnomalies.contestId, contestId), eq(collationAnomalies.isResolved, 0)));

    const existingAnomalyKeys = new Set(
      existing.map((a) => `${a.submissionId || 'global'}_${a.anomalyType}`)
    );

    const newAnomalies: Array<typeof collationAnomalies.$inferInsert> = [];

    for (const sub of submissions) {
      const delimitation = `${sub.stateCode}-${sub.lgaCode}-${sub.wardCode}-${sub.pollingUnitCode}`;
      const pvs = subPartyVotesMap.get(sub.id) || [];
      const partyVotesSum = pvs.reduce((acc, pv) => acc + pv.voteCount, 0);

      // 1. Over-voting Check: totalVotesCast > accreditedVoters
      if (sub.totalVotesCast > sub.accreditedVoters) {
        const key = `${sub.id}_OVER_VOTING`;
        if (!existingAnomalyKeys.has(key)) {
          newAnomalies.push({
            id: crypto.randomUUID(),
            contestId,
            submissionId: sub.id,
            level: 'station',
            stateCode: sub.stateCode,
            lgaCode: sub.lgaCode,
            wardCode: sub.wardCode,
            pollingUnitCode: sub.pollingUnitCode,
            anomalyType: 'OVER_VOTING',
            severity: 'CRITICAL',
            description: `Over-voting detected: total votes cast (${sub.totalVotesCast}) exceeds accredited voters (${sub.accreditedVoters}) at polling unit ${delimitation}.`,
            detailsJson: JSON.stringify({
              totalVotesCast: sub.totalVotesCast,
              accreditedVoters: sub.accreditedVoters,
              registeredVoters: sub.registeredVoters,
            }),
          });
          existingAnomalyKeys.add(key);
        }
      }

      // 2. Arithmetic Discrepancy Checks
      // a) totalVotesCast != totalValidVotes + rejectedBallots
      if (sub.totalVotesCast !== sub.totalValidVotes + sub.rejectedBallots) {
        const key = `${sub.id}_ARITHMETIC_MISMATCH`;
        if (!existingAnomalyKeys.has(key)) {
          newAnomalies.push({
            id: crypto.randomUUID(),
            contestId,
            submissionId: sub.id,
            level: 'station',
            stateCode: sub.stateCode,
            lgaCode: sub.lgaCode,
            wardCode: sub.wardCode,
            pollingUnitCode: sub.pollingUnitCode,
            anomalyType: 'ARITHMETIC_MISMATCH',
            severity: 'CRITICAL',
            description: `Ballot arithmetic discrepancy: total votes cast (${sub.totalVotesCast}) != valid votes (${sub.totalValidVotes}) + rejected (${sub.rejectedBallots}) at PU ${delimitation}.`,
            detailsJson: JSON.stringify({
              totalVotesCast: sub.totalVotesCast,
              totalValidVotes: sub.totalValidVotes,
              rejectedBallots: sub.rejectedBallots,
            }),
          });
          existingAnomalyKeys.add(key);
        }
      }

      // b) Party Votes Sum != totalValidVotes
      if (pvs.length > 0 && partyVotesSum !== sub.totalValidVotes) {
        const key = `${sub.id}_DISCREPANCY`;
        if (!existingAnomalyKeys.has(key)) {
          newAnomalies.push({
            id: crypto.randomUUID(),
            contestId,
            submissionId: sub.id,
            level: 'station',
            stateCode: sub.stateCode,
            lgaCode: sub.lgaCode,
            wardCode: sub.wardCode,
            pollingUnitCode: sub.pollingUnitCode,
            anomalyType: 'DISCREPANCY',
            severity: 'CRITICAL',
            description: `Party vote tallies sum (${partyVotesSum}) does not equal total valid votes (${sub.totalValidVotes}) at PU ${delimitation}.`,
            detailsJson: JSON.stringify({
              partyVotesSum,
              totalValidVotes: sub.totalValidVotes,
            }),
          });
          existingAnomalyKeys.add(key);
        }
      }

      // 3. Turnout Anomaly: Turnout > 100%
      if (sub.registeredVoters > 0 && sub.accreditedVoters > sub.registeredVoters) {
        const key = `${sub.id}_TURNOUT_ANOMALY`;
        if (!existingAnomalyKeys.has(key)) {
          newAnomalies.push({
            id: crypto.randomUUID(),
            contestId,
            submissionId: sub.id,
            level: 'station',
            stateCode: sub.stateCode,
            lgaCode: sub.lgaCode,
            wardCode: sub.wardCode,
            pollingUnitCode: sub.pollingUnitCode,
            anomalyType: 'TURNOUT_ANOMALY',
            severity: 'WARNING',
            description: `Unusual turnout: accredited voters (${sub.accreditedVoters}) exceeds registered voters (${sub.registeredVoters}) at PU ${delimitation}.`,
            detailsJson: JSON.stringify({
              accreditedVoters: sub.accreditedVoters,
              registeredVoters: sub.registeredVoters,
              turnoutRate: Number(((sub.accreditedVoters / sub.registeredVoters) * 100).toFixed(1)),
            }),
          });
          existingAnomalyKeys.add(key);
        }
      }

      // 4. Zero Vote Anomaly
      if (sub.accreditedVoters > 50 && sub.totalVotesCast === 0) {
        const key = `${sub.id}_ZERO_VOTE_ANOMALY`;
        if (!existingAnomalyKeys.has(key)) {
          newAnomalies.push({
            id: crypto.randomUUID(),
            contestId,
            submissionId: sub.id,
            level: 'station',
            stateCode: sub.stateCode,
            lgaCode: sub.lgaCode,
            wardCode: sub.wardCode,
            pollingUnitCode: sub.pollingUnitCode,
            anomalyType: 'ZERO_VOTE_ANOMALY',
            severity: 'WARNING',
            description: `High accreditation (${sub.accreditedVoters}) but zero recorded votes cast at PU ${delimitation}.`,
            detailsJson: JSON.stringify({
              accreditedVoters: sub.accreditedVoters,
              totalVotesCast: sub.totalVotesCast,
            }),
          });
          existingAnomalyKeys.add(key);
        }
      }

      // 5. Missing Evidence File Check
      const evidenceCount = evidenceCountMap.get(sub.id) || 0;
      if (evidenceCount === 0) {
        const key = `${sub.id}_MISSING_EVIDENCE`;
        if (!existingAnomalyKeys.has(key)) {
          newAnomalies.push({
            id: crypto.randomUUID(),
            contestId,
            submissionId: sub.id,
            level: 'station',
            stateCode: sub.stateCode,
            lgaCode: sub.lgaCode,
            wardCode: sub.wardCode,
            pollingUnitCode: sub.pollingUnitCode,
            anomalyType: 'MISSING_EVIDENCE',
            severity: 'WARNING',
            description: `Missing result evidence: no Form EC8A photo uploaded for PU ${delimitation}.`,
            detailsJson: JSON.stringify({
              evidenceCount: 0,
              submissionId: sub.id,
            }),
          });
          existingAnomalyKeys.add(key);
        }
      }
    }

    if (newAnomalies.length > 0) {
      for (const anomaly of newAnomalies) {
        await this.db.insert(collationAnomalies).values(anomaly);
      }
    }
  }

  /**
   * Retrieves role-scoped collation overview for the dashboard
   */
  async getOverview(assignments: UserDutyAssignment[]) {
    const isSuper = isSuperAdmin(assignments);
    const stateAdmin = assignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
    const lgaAdmin = assignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
    const wardSupervisor = assignments.find((a) => a.isActive && a.role === 'WARD_SUPERVISOR');
    const electionOfficer = assignments.find((a) => a.isActive && a.role === 'ELECTION_OFFICER');

    // Query active open contests
    const openElections = await this.db.select().from(elections).where(eq(elections.status, 'open'));
    const electionIds = openElections.map((e) => e.id);

    let activeContests = await this.db.select().from(contests);
    if (electionIds.length > 0) {
      activeContests = activeContests.filter((c) => electionIds.includes(c.electionId));
    }

    let level: 'national' | 'state' | 'lga' | 'ward' | 'station' = 'national';
    let targetCode = 'NATIONAL';
    let targetName = 'Federation of Nigeria';

    if (!isSuper) {
      if (stateAdmin) {
        level = 'state';
        targetCode = stateAdmin.stateCode!;
        const [st] = await this.db.select().from(states).where(eq(states.code, targetCode)).limit(1);
        targetName = st?.name || `State ${targetCode}`;
      } else if (lgaAdmin) {
        level = 'lga';
        targetCode = `${lgaAdmin.stateCode}-${lgaAdmin.lgaCode}`;
        const [l] = await this.db
          .select()
          .from(lgas)
          .where(and(eq(lgas.stateCode, lgaAdmin.stateCode!), eq(lgas.code, lgaAdmin.lgaCode!)))
          .limit(1);
        targetName = l?.name || `LGA ${lgaAdmin.lgaCode}`;
      } else if (wardSupervisor) {
        level = 'ward';
        targetCode = `${wardSupervisor.stateCode}-${wardSupervisor.lgaCode}-${wardSupervisor.wardCode}`;
        const [w] = await this.db
          .select()
          .from(wards)
          .where(
            and(
              eq(wards.stateCode, wardSupervisor.stateCode!),
              eq(wards.lgaCode, wardSupervisor.lgaCode!),
              eq(wards.code, wardSupervisor.wardCode!)
            )
          )
          .limit(1);
        targetName = w?.name || `Ward ${wardSupervisor.wardCode}`;
      } else if (electionOfficer) {
        level = 'station';
        targetCode = `${electionOfficer.stateCode}-${electionOfficer.lgaCode}-${electionOfficer.wardCode}-${electionOfficer.pollingUnitCode}`;
        targetName = `Polling Unit ${electionOfficer.pollingUnitCode}`;
      }
    }

    // Query aggregated figures for this level
    const contestOverviews = [];

    for (const contest of activeContests) {
      let aggregateRow = null;

      if (level !== 'station') {
        const [row] = await this.db
          .select()
          .from(aggregatedResults)
          .where(
            and(
              eq(aggregatedResults.contestId, contest.id),
              eq(aggregatedResults.level, level),
              eq(aggregatedResults.entityCode, targetCode)
            )
          )
          .limit(1);
        aggregateRow = row;
      } else if (electionOfficer) {
        // Station level overview
        const [stationSub] = await this.db
          .select()
          .from(resultSubmissions)
          .where(
            and(
              eq(resultSubmissions.contestId, contest.id),
              eq(resultSubmissions.stateCode, electionOfficer.stateCode!),
              eq(resultSubmissions.lgaCode, electionOfficer.lgaCode!),
              eq(resultSubmissions.wardCode, electionOfficer.wardCode!),
              eq(resultSubmissions.pollingUnitCode, electionOfficer.pollingUnitCode!),
              eq(resultSubmissions.isActive, 1)
            )
          )
          .limit(1);

        if (stationSub) {
          aggregateRow = {
            contestId: contest.id,
            level: 'station',
            entityCode: targetCode,
            entityName: targetName,
            registeredVoters: stationSub.registeredVoters,
            accreditedVoters: stationSub.accreditedVoters,
            totalValidVotes: stationSub.totalValidVotes,
            totalVotesCast: stationSub.totalVotesCast,
            totalPollingUnits: 1,
            submittedPollingUnits: 1,
            outstandingPollingUnits: 0,
            coveragePercentage: 100,
            partyVotesJson: '[]',
            status: stationSub.status,
            recalculatedAt: stationSub.serverTimestamp,
          };
        }
      }

      // Count anomalies within scope
      const anomalyConditions = [
        eq(collationAnomalies.contestId, contest.id),
        eq(collationAnomalies.isResolved, 0),
      ];

      if (!isSuper) {
        if (stateAdmin) {
          anomalyConditions.push(eq(collationAnomalies.stateCode, stateAdmin.stateCode!));
        } else if (lgaAdmin) {
          anomalyConditions.push(
            and(
              eq(collationAnomalies.stateCode, lgaAdmin.stateCode!),
              eq(collationAnomalies.lgaCode, lgaAdmin.lgaCode!)
            )!
          );
        } else if (wardSupervisor) {
          anomalyConditions.push(
            and(
              eq(collationAnomalies.stateCode, wardSupervisor.stateCode!),
              eq(collationAnomalies.lgaCode, wardSupervisor.lgaCode!),
              eq(collationAnomalies.wardCode, wardSupervisor.wardCode!)
            )!
          );
        }
      }

      const [anomalyCount] = await this.db
        .select({ count: sql<number>`count(*)` })
        .from(collationAnomalies)
        .where(and(...anomalyConditions));

      let parsedPartyVotes = [];
      try {
        parsedPartyVotes = JSON.parse(aggregateRow?.partyVotesJson || '[]');
      } catch {
        parsedPartyVotes = [];
      }

      contestOverviews.push({
        contestId: contest.id,
        contestName: contest.name,
        electionId: contest.electionId,
        geographicScope: contest.geographicScope,
        level,
        entityCode: targetCode,
        entityName: targetName,
        registeredVoters: aggregateRow?.registeredVoters || 0,
        accreditedVoters: aggregateRow?.accreditedVoters || 0,
        totalValidVotes: aggregateRow?.totalValidVotes || 0,
        totalVotesCast: aggregateRow?.totalVotesCast || 0,
        totalPollingUnits: aggregateRow?.totalPollingUnits || 0,
        submittedPollingUnits: aggregateRow?.submittedPollingUnits || 0,
        outstandingPollingUnits: aggregateRow?.outstandingPollingUnits || 0,
        coveragePercentage: aggregateRow?.coveragePercentage || 0,
        partyVotes: parsedPartyVotes,
        leader: parsedPartyVotes.length > 0 ? parsedPartyVotes[0] : null,
        status: aggregateRow?.status || 'awaiting_submissions',
        recalculatedAt: aggregateRow?.recalculatedAt || null,
        activeAnomaliesCount: Number(anomalyCount?.count) || 0,
      });
    }

    return {
      scope: {
        role: assignments.find((a) => a.isActive)?.role || 'ELECTION_OFFICER',
        level,
        entityCode: targetCode,
        entityName: targetName,
      },
      contests: contestOverviews,
    };
  }

  /**
   * Retrieves aggregated results for a specific contest, scoped to caller
   */
  async getContestAggregate(contestId: string, assignments: UserDutyAssignment[]) {
    const isSuper = isSuperAdmin(assignments);
    const stateAdmin = assignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
    const lgaAdmin = assignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
    const wardSupervisor = assignments.find((a) => a.isActive && a.role === 'WARD_SUPERVISOR');

    let level: 'national' | 'state' | 'lga' | 'ward' = 'national';
    let entityCode = 'NATIONAL';

    if (!isSuper) {
      if (stateAdmin) {
        level = 'state';
        entityCode = stateAdmin.stateCode!;
      } else if (lgaAdmin) {
        level = 'lga';
        entityCode = `${lgaAdmin.stateCode}-${lgaAdmin.lgaCode}`;
      } else if (wardSupervisor) {
        level = 'ward';
        entityCode = `${wardSupervisor.stateCode}-${wardSupervisor.lgaCode}-${wardSupervisor.wardCode}`;
      }
    }

    const [aggregate] = await this.db
      .select()
      .from(aggregatedResults)
      .where(
        and(
          eq(aggregatedResults.contestId, contestId),
          eq(aggregatedResults.level, level),
          eq(aggregatedResults.entityCode, entityCode)
        )
      )
      .limit(1);

    if (!aggregate) {
      return null;
    }

    let partyVotes = [];
    try {
      partyVotes = JSON.parse(aggregate.partyVotesJson);
    } catch {
      partyVotes = [];
    }

    return {
      ...aggregate,
      partyVotes,
    };
  }

  /**
   * Drill-down breakdown for a contest (e.g. National -> States, State -> LGAs, LGA -> Wards, Ward -> Polling Units)
   */
  async getContestBreakdown(
    contestId: string,
    assignments: UserDutyAssignment[],
    params: { stateCode?: string; lgaCode?: string; wardCode?: string }
  ) {
    const isSuper = isSuperAdmin(assignments);

    // Geographic Authority Enforcement
    if (!isSuper) {
      const allowed = hasGeographicAuthority(assignments, params);
      if (!allowed) {
        throw new Error('FORBIDDEN_SCOPE');
      }
    }

    // Determine target sub-level
    if (params.wardCode && params.lgaCode && params.stateCode) {
      // Sub-level is Polling Units in Ward
      const pus = await this.db
        .select()
        .from(pollingUnits)
        .where(
          and(
            eq(pollingUnits.stateCode, params.stateCode),
            eq(pollingUnits.lgaCode, params.lgaCode),
            eq(pollingUnits.wardCode, params.wardCode)
          )
        )
        .orderBy(pollingUnits.code);

      const submissions = await this.db
        .select()
        .from(resultSubmissions)
        .where(
          and(
            eq(resultSubmissions.contestId, contestId),
            eq(resultSubmissions.stateCode, params.stateCode),
            eq(resultSubmissions.lgaCode, params.lgaCode),
            eq(resultSubmissions.wardCode, params.wardCode),
            eq(resultSubmissions.isActive, 1)
          )
        );

      const subMap = new Map(submissions.map((s) => [s.pollingUnitCode, s]));

      const breakdown = pus.map((pu) => {
        const sub = subMap.get(pu.code);
        return {
          pollingUnitCode: pu.code,
          pollingUnitName: pu.name,
          delimitationCode: pu.delimitationCode,
          isSubmitted: !!sub,
          status: sub?.status || 'pending',
          confirmationCode: sub?.confirmationCode || null,
          totalVotesCast: sub?.totalVotesCast || 0,
          totalValidVotes: sub?.totalValidVotes || 0,
          accreditedVoters: sub?.accreditedVoters || 0,
          registeredVoters: sub?.registeredVoters || 0,
          submittedAt: sub?.serverTimestamp || null,
        };
      });

      return {
        level: 'ward_polling_units',
        parentCode: `${params.stateCode}-${params.lgaCode}-${params.wardCode}`,
        count: breakdown.length,
        items: breakdown,
      };
    }

    if (params.lgaCode && params.stateCode) {
      // Sub-level is Wards in LGA
      const wardAggs = await this.db
        .select()
        .from(aggregatedResults)
        .where(
          and(
            eq(aggregatedResults.contestId, contestId),
            eq(aggregatedResults.level, 'ward'),
            eq(aggregatedResults.stateCode, params.stateCode),
            eq(aggregatedResults.lgaCode, params.lgaCode)
          )
        );

      const items = wardAggs.map((w) => {
        let pv = [];
        try {
          pv = JSON.parse(w.partyVotesJson);
        } catch {
          pv = [];
        }
        return {
          ...w,
          partyVotes: pv,
          leader: pv.length > 0 ? pv[0] : null,
        };
      });

      return {
        level: 'lga_wards',
        parentCode: `${params.stateCode}-${params.lgaCode}`,
        count: items.length,
        items,
      };
    }

    if (params.stateCode) {
      // Sub-level is LGAs in State
      const lgaAggs = await this.db
        .select()
        .from(aggregatedResults)
        .where(
          and(
            eq(aggregatedResults.contestId, contestId),
            eq(aggregatedResults.level, 'lga'),
            eq(aggregatedResults.stateCode, params.stateCode)
          )
        );

      const items = lgaAggs.map((l) => {
        let pv = [];
        try {
          pv = JSON.parse(l.partyVotesJson);
        } catch {
          pv = [];
        }
        return {
          ...l,
          partyVotes: pv,
          leader: pv.length > 0 ? pv[0] : null,
        };
      });

      return {
        level: 'state_lgas',
        parentCode: params.stateCode,
        count: items.length,
        items,
      };
    }

    // Default: National breakdown into all States
    const stateAggs = await this.db
      .select()
      .from(aggregatedResults)
      .where(
        and(
          eq(aggregatedResults.contestId, contestId),
          eq(aggregatedResults.level, 'state')
        )
      )
      .orderBy(aggregatedResults.entityName);

    const items = stateAggs.map((s) => {
      let pv = [];
      try {
        pv = JSON.parse(s.partyVotesJson);
      } catch {
        pv = [];
      }
      return {
        ...s,
        partyVotes: pv,
        leader: pv.length > 0 ? pv[0] : null,
      };
    });

    return {
      level: 'national_states',
      parentCode: 'NATIONAL',
      count: items.length,
      items,
    };
  }

  /**
   * Retrieves anomalies scoped to caller's geographic assignment
   */
  async getAnomalies(
    assignments: UserDutyAssignment[],
    filters?: { contestId?: string; severity?: string; isResolved?: boolean }
  ) {
    const isSuper = isSuperAdmin(assignments);
    const stateAdmin = assignments.find((a) => a.isActive && a.role === 'STATE_ADMIN');
    const lgaAdmin = assignments.find((a) => a.isActive && a.role === 'LGA_ADMIN');
    const wardSupervisor = assignments.find((a) => a.isActive && a.role === 'WARD_SUPERVISOR');

    const conditions = [];

    if (filters?.contestId) {
      conditions.push(eq(collationAnomalies.contestId, filters.contestId));
    }
    if (filters?.severity) {
      conditions.push(eq(collationAnomalies.severity, filters.severity as any));
    }
    if (filters?.isResolved !== undefined) {
      conditions.push(eq(collationAnomalies.isResolved, filters.isResolved ? 1 : 0));
    }

    if (!isSuper) {
      if (stateAdmin) {
        conditions.push(eq(collationAnomalies.stateCode, stateAdmin.stateCode!));
      } else if (lgaAdmin) {
        conditions.push(
          and(
            eq(collationAnomalies.stateCode, lgaAdmin.stateCode!),
            eq(collationAnomalies.lgaCode, lgaAdmin.lgaCode!)
          )!
        );
      } else if (wardSupervisor) {
        conditions.push(
          and(
            eq(collationAnomalies.stateCode, wardSupervisor.stateCode!),
            eq(collationAnomalies.lgaCode, wardSupervisor.lgaCode!),
            eq(collationAnomalies.wardCode, wardSupervisor.wardCode!)
          )!
        );
      }
    }

    const rows = await this.db
      .select()
      .from(collationAnomalies)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(collationAnomalies.createdAt));

    return rows.map((r) => {
      let details = null;
      try {
        details = r.detailsJson ? JSON.parse(r.detailsJson) : null;
      } catch {
        details = r.detailsJson;
      }
      return {
        ...r,
        details,
      };
    });
  }

  /**
   * Retrieves aggregated results for all contests in an election scoped to caller
   */
  async getElectionAggregate(electionId: string, assignments: UserDutyAssignment[]) {
    const contestList = await this.db
      .select()
      .from(contests)
      .where(eq(contests.electionId, electionId));

    const contestAggregates = [];
    for (const c of contestList) {
      const agg = await this.getContestAggregate(c.id, assignments);
      if (agg) {
        contestAggregates.push({
          contestId: c.id,
          contestName: c.name,
          contestType: c.contestType,
          geographicScope: c.geographicScope,
          aggregate: agg,
        });
      }
    }

    return {
      electionId,
      totalContests: contestList.length,
      contests: contestAggregates,
    };
  }

  /**
   * Retrieves specific level aggregate (ward, lga, state, national) by entityCode
   */
  async getLevelAggregate(
    level: 'ward' | 'lga' | 'state' | 'national',
    entityCode: string,
    assignments: UserDutyAssignment[],
    contestId?: string
  ) {
    const isSuper = isSuperAdmin(assignments);

    // Authority checks
    if (!isSuper) {
      if (level === 'national') {
        throw new Error('FORBIDDEN_SCOPE');
      } else if (level === 'state') {
        if (!hasGeographicAuthority(assignments, { stateCode: entityCode })) {
          throw new Error('FORBIDDEN_SCOPE');
        }
      } else if (level === 'lga') {
        const parts = entityCode.split('-');
        const sCode = parts.length > 1 ? parts[0] : undefined;
        const lCode = parts.length > 1 ? parts[1] : entityCode;
        if (!hasGeographicAuthority(assignments, { stateCode: sCode, lgaCode: lCode })) {
          throw new Error('FORBIDDEN_SCOPE');
        }
      } else if (level === 'ward') {
        const parts = entityCode.split('-');
        const sCode = parts.length > 2 ? parts[0] : undefined;
        const lCode = parts.length > 2 ? parts[1] : undefined;
        const wCode = parts.length > 2 ? parts[2] : entityCode;
        if (!hasGeographicAuthority(assignments, { stateCode: sCode, lgaCode: lCode, wardCode: wCode })) {
          throw new Error('FORBIDDEN_SCOPE');
        }
      }
    }

    const conditions = [
      eq(aggregatedResults.level, level),
      eq(aggregatedResults.entityCode, entityCode),
    ];
    if (contestId) {
      conditions.push(eq(aggregatedResults.contestId, contestId));
    }

    const rows = await this.db
      .select()
      .from(aggregatedResults)
      .where(and(...conditions));

    return rows.map((r) => {
      let partyVotes = [];
      try {
        partyVotes = JSON.parse(r.partyVotesJson);
      } catch {
        partyVotes = [];
      }
      return {
        ...r,
        partyVotes,
        leader: partyVotes.length > 0 ? partyVotes[0] : null,
      };
    });
  }

  /**
   * Retrieves national level aggregate
   */
  async getNationalAggregate(assignments: UserDutyAssignment[], contestId?: string) {
    return this.getLevelAggregate('national', 'NATIONAL', assignments, contestId);
  }

  /**
   * Retrieves completeness metrics for a contest
   */
  async getContestCompleteness(contestId: string, assignments: UserDutyAssignment[]) {
    const [contest] = await this.db.select().from(contests).where(eq(contests.id, contestId)).limit(1);
    if (!contest) {
      return {
        contestId,
        contestName: 'Unknown Contest',
        level: 'unknown',
        entityCode: 'unknown',
        totalPollingUnits: 0,
        submittedPollingUnits: 0,
        outstandingPollingUnits: 0,
        coveragePercentage: 0,
        status: 'awaiting_submissions',
      };
    }

    let totalPUs = 0;
    if (contest.geographicScope === 'national') {
      const [puCount] = await this.db.select({ count: sql<number>`count(*)` }).from(pollingUnits);
      totalPUs = Number(puCount?.count) || 0;
    } else if (contest.stateCode) {
      const [puCount] = await this.db
        .select({ count: sql<number>`count(*)` })
        .from(pollingUnits)
        .where(eq(pollingUnits.stateCode, contest.stateCode));
      totalPUs = Number(puCount?.count) || 0;
    } else {
      const [puCount] = await this.db.select({ count: sql<number>`count(*)` }).from(pollingUnits);
      totalPUs = Number(puCount?.count) || 0;
    }

    const agg = await this.getContestAggregate(contestId, assignments);
    if (!agg) {
      return {
        contestId,
        contestName: contest.name,
        level: contest.geographicScope,
        entityCode: contest.stateCode || 'NATIONAL',
        entityName: contest.stateCode || 'Federation of Nigeria',
        totalPollingUnits: totalPUs,
        submittedPollingUnits: 0,
        outstandingPollingUnits: totalPUs,
        coveragePercentage: 0,
        status: 'awaiting_submissions',
      };
    }

    return {
      contestId,
      contestName: contest.name,
      level: agg.level,
      entityCode: agg.entityCode,
      entityName: agg.entityName,
      totalPollingUnits: agg.totalPollingUnits || totalPUs,
      submittedPollingUnits: agg.submittedPollingUnits,
      outstandingPollingUnits: agg.outstandingPollingUnits,
      coveragePercentage: agg.coveragePercentage,
      status: agg.status,
    };
  }

  /**
   * Retrieves completeness metrics across all contests in an election
   */
  async getElectionCompleteness(electionId: string, assignments: UserDutyAssignment[]) {
    const contestList = await this.db
      .select()
      .from(contests)
      .where(eq(contests.electionId, electionId));

    const contestCompleteness = [];
    let sumTotalPUs = 0;
    let sumSubmittedPUs = 0;
    let sumOutstandingPUs = 0;

    for (const c of contestList) {
      const comp = await this.getContestCompleteness(c.id, assignments);
      contestCompleteness.push(comp);
      sumTotalPUs += comp.totalPollingUnits;
      sumSubmittedPUs += comp.submittedPollingUnits;
      sumOutstandingPUs += comp.outstandingPollingUnits;
    }

    const overallCoverage = sumTotalPUs > 0 ? Number(((sumSubmittedPUs / sumTotalPUs) * 100).toFixed(2)) : 0;

    return {
      electionId,
      totalContests: contestList.length,
      totalPollingUnits: sumTotalPUs,
      submittedPollingUnits: sumSubmittedPUs,
      outstandingPollingUnits: sumOutstandingPUs,
      coveragePercentage: overallCoverage,
      contests: contestCompleteness,
    };
  }

  /**
   * Retrieves background collation jobs (for monitoring / audits)
   */
  async getCollationJobs(limit = 50, offset = 0, status?: string) {
    const conditions = [];
    if (status) {
      conditions.push(eq(collationJobs.status, status as any));
    }

    return this.db
      .select()
      .from(collationJobs)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(collationJobs.createdAt))
      .limit(limit)
      .offset(offset);
  }

  /**
   * Retrieves specific collation job by id
   */
  async getCollationJobById(jobId: string) {
    const [job] = await this.db
      .select()
      .from(collationJobs)
      .where(eq(collationJobs.id, jobId))
      .limit(1);
    return job || null;
  }

  /**
   * Retrieves single anomaly by ID with geographic permission check
   */
  async getAnomalyById(anomalyId: string, assignments: UserDutyAssignment[]) {
    const [anomaly] = await this.db
      .select()
      .from(collationAnomalies)
      .where(eq(collationAnomalies.id, anomalyId))
      .limit(1);

    if (!anomaly) return null;

    if (!isSuperAdmin(assignments)) {
      const target = {
        stateCode: anomaly.stateCode,
        lgaCode: anomaly.lgaCode,
        wardCode: anomaly.wardCode,
      };
      if (!hasGeographicAuthority(assignments, target)) {
        throw new Error('FORBIDDEN_SCOPE');
      }
    }

    let details = null;
    try {
      details = anomaly.detailsJson ? JSON.parse(anomaly.detailsJson) : null;
    } catch {
      details = anomaly.detailsJson;
    }

    return {
      ...anomaly,
      details,
    };
  }
}
