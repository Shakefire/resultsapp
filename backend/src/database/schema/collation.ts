// backend/src/database/schema/collation.ts
import { sqliteTable, text, integer, real, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { contests, elections } from "./elections";
import { resultSubmissions } from "./results";
import { users } from "./users";

/**
 * Materialized Aggregated Collation Results
 * Stores deterministic rollups for Ward, LGA, State, and National levels.
 * Recalculated upon valid result submissions, corrections, or admin trigger.
 */
export const aggregatedResults = sqliteTable(
  "aggregated_results",
  {
    id: text("id").primaryKey(), // UUID v4
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id, { onDelete: "cascade" }),
    electionId: text("election_id")
      .notNull()
      .references(() => elections.id, { onDelete: "cascade" }),
    level: text("level", { enum: ["ward", "lga", "state", "national"] }).notNull(),
    entityCode: text("entity_code").notNull(), // 'NATIONAL', 'FC', '06', '01' or composite 'FC-06-01'
    entityName: text("entity_name").notNull(),
    stateCode: text("state_code"),
    lgaCode: text("lga_code"),
    wardCode: text("ward_code"),

    // Ballot & Voter Aggregations
    registeredVoters: integer("registered_voters").notNull().default(0),
    accreditedVoters: integer("accredited_voters").notNull().default(0),
    ballotsIssued: integer("ballots_issued").notNull().default(0),
    ballotsUnused: integer("ballots_unused").notNull().default(0),
    spoiledBallots: integer("spoiled_ballots").notNull().default(0),
    rejectedBallots: integer("rejected_ballots").notNull().default(0),
    totalValidVotes: integer("total_valid_votes").notNull().default(0),
    totalVotesCast: integer("total_votes_cast").notNull().default(0),

    // Progress & Coverage Statistics
    totalPollingUnits: integer("total_polling_units").notNull().default(0),
    submittedPollingUnits: integer("submitted_polling_units").notNull().default(0),
    outstandingPollingUnits: integer("outstanding_polling_units").notNull().default(0),
    coveragePercentage: real("coverage_percentage").notNull().default(0.0),

    // Candidate / Party Breakdown JSON: [{ partyId, partyCode, partyName, candidateName, voteCount, percentage }]
    partyVotesJson: text("party_votes_json").notNull().default("[]"),

    // Collation Status & Timestamps
    status: text("status", { enum: ["in_progress", "completed"] })
      .notNull()
      .default("in_progress"),
    recalculatedAt: text("recalculated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => ({
    uqContestLevelEntity: uniqueIndex("uq_agg_contest_level_entity").on(
      table.contestId,
      table.level,
      table.entityCode
    ),
    contestLevelIdx: index("idx_agg_contest_level").on(table.contestId, table.level),
    geoHierarchyIdx: index("idx_agg_geo_hierarchy").on(
      table.stateCode,
      table.lgaCode,
      table.wardCode
    ),
  })
);

/**
 * Collation Anomalies Ledger
 * Records arithmetic, turnout, over-voting, missing evidence, and discrepancy flags.
 * Results remain authentic and unaltered; anomalies are surfaced for administrative review.
 */
export const collationAnomalies = sqliteTable(
  "collation_anomalies",
  {
    id: text("id").primaryKey(), // UUID v4
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id, { onDelete: "cascade" }),
    submissionId: text("submission_id").references(() => resultSubmissions.id, {
      onDelete: "set null",
    }),
    level: text("level", { enum: ["station", "ward", "lga", "state", "national"] })
      .notNull()
      .default("station"),
    stateCode: text("state_code"),
    lgaCode: text("lga_code"),
    wardCode: text("ward_code"),
    pollingUnitCode: text("polling_unit_code"),
    anomalyType: text("anomaly_type", {
      enum: [
        "OVER_VOTING",
        "ARITHMETIC_MISMATCH",
        "TURNOUT_ANOMALY",
        "MISSING_EVIDENCE",
        "ZERO_VOTE_ANOMALY",
        "DISCREPANCY",
      ],
    }).notNull(),
    severity: text("severity", { enum: ["INFO", "WARNING", "CRITICAL"] }).notNull(),
    description: text("description").notNull(),
    detailsJson: text("details_json"),
    isResolved: integer("is_resolved").notNull().default(0),
    resolvedBy: text("resolved_by").references(() => users.id),
    resolvedAt: text("resolved_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => ({
    contestResolvedIdx: index("idx_anomalies_contest_resolved").on(
      table.contestId,
      table.isResolved
    ),
    geoIdx: index("idx_anomalies_geo").on(table.stateCode, table.lgaCode, table.wardCode),
    anomalyTypeSeverityIdx: index("idx_anomalies_type_severity").on(
      table.anomalyType,
      table.severity
    ),
  })
);

/**
 * Background Collation Recalculation Jobs
 * Tracks idempotent aggregation queue runs.
 */
export const collationJobs = sqliteTable(
  "collation_jobs",
  {
    id: text("id").primaryKey(), // UUID v4
    contestId: text("contest_id").notNull(),
    triggerReason: text("trigger_reason", {
      enum: ["RESULT_SUBMISSION", "SUPER_ADMIN_CORRECTION", "MANUAL_TRIGGER", "QUEUE_TRIGGER"],
    }).notNull(),
    status: text("status", { enum: ["pending", "processing", "completed", "failed"] })
      .notNull()
      .default("pending"),
    attempts: integer("attempts").notNull().default(1),
    error: text("error"),
    startedAt: text("started_at"),
    completedAt: text("completed_at"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => ({
    contestStatusIdx: index("idx_jobs_contest_status").on(table.contestId, table.status),
  })
);
