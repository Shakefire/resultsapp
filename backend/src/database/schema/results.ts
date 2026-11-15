// backend/src/database/schema/results.ts
import { sqliteTable, text, integer, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { contests, parties, candidates } from "./elections";
import { users } from "./users";
import { states } from "./geography";

/**
 * 1. Authoritative Result Submission Header
 * Enforces Rule B: Exactly ONE original active submission per Contest + Polling Unit
 */
export const resultSubmissions = sqliteTable(
  "result_submissions",
  {
    id: text("id").primaryKey(), // UUID v4
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id),
    stateCode: text("state_code")
      .notNull()
      .references(() => states.code),
    lgaCode: text("lga_code").notNull(),
    wardCode: text("ward_code").notNull(),
    pollingUnitCode: text("polling_unit_code").notNull(),
    submittedBy: text("submitted_by")
      .notNull()
      .references(() => users.id),
    confirmationCode: text("confirmation_code").notNull().unique(), // e.g. "INEC-EC8A-894721"
    revision: integer("revision").notNull().default(1),
    isActive: integer("is_active").notNull().default(1),
    status: text("status", { enum: ["submitted", "superseded", "quarantined"] })
      .notNull()
      .default("submitted"),

    // Ballot Statistics
    registeredVoters: integer("registered_voters").notNull(),
    accreditedVoters: integer("accredited_voters").notNull(),
    ballotsIssued: integer("ballots_issued"),
    ballotsUnused: integer("ballots_unused"),
    spoiledBallots: integer("spoiled_ballots"),
    rejectedBallots: integer("rejected_ballots").notNull(),
    totalValidVotes: integer("total_valid_votes").notNull(),
    totalVotesCast: integer("total_votes_cast").notNull(),

    // Cryptographic Snapshot & Timestamps
    figuresJson: text("figures_json").notNull(),
    serverTimestamp: text("server_timestamp").notNull().default(sql`(datetime('now'))`),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    // Owner Rule B: Unique contest + polling unit for active submissions
    uniqueActivePuContest: uniqueIndex("uq_active_pu_contest_submission").on(
      table.contestId,
      table.stateCode,
      table.lgaCode,
      table.wardCode,
      table.pollingUnitCode
    ),
    contestStatusIdx: index("idx_submissions_contest_status").on(
      table.contestId,
      table.isActive,
      table.status
    ),
    geoScopeIdx: index("idx_submissions_scope").on(
      table.stateCode,
      table.lgaCode,
      table.wardCode,
      table.pollingUnitCode
    ),
    submittedByIdx: index("idx_submissions_submitted_by").on(table.submittedBy),
  })
);

/**
 * 2. Normalized Relational Party Vote Scores
 * Enables fast indexed SQL aggregation for Ward, LGA, State, and National tallies
 */
export const submissionPartyVotes = sqliteTable(
  "submission_party_votes",
  {
    id: text("id").primaryKey(), // UUID v4
    submissionId: text("submission_id")
      .notNull()
      .references(() => resultSubmissions.id, { onDelete: "cascade" }),
    partyId: text("party_id")
      .notNull()
      .references(() => parties.id),
    candidateId: text("candidate_id").references(() => candidates.id),
    voteCount: integer("vote_count").notNull(),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    uniqueSubmissionParty: uniqueIndex("uq_submission_party").on(
      table.submissionId,
      table.partyId
    ),
    partyVoteCountIdx: index("idx_party_votes_sum").on(table.partyId, table.voteCount),
  })
);

/**
 * 3. Super Admin Result Modification Audit Ledger
 * Enforces Rule A: Preserves original values, modified values, reason, incident ID, and admin identity
 */
export const resultCorrections = sqliteTable(
  "result_corrections",
  {
    id: text("id").primaryKey(), // UUID v4
    submissionId: text("submission_id")
      .notNull()
      .references(() => resultSubmissions.id),
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id),
    superAdminId: text("super_admin_id")
      .notNull()
      .references(() => users.id),
    previousRevision: integer("previous_revision").notNull(),
    newRevision: integer("new_revision").notNull(),
    originalFiguresJson: text("original_figures_json").notNull(),
    modifiedFiguresJson: text("modified_figures_json").notNull(),
    diffSummary: text("diff_summary").notNull(),
    reason: text("reason").notNull(),
    incidentReference: text("incident_reference"),
    correctedAt: text("corrected_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    submissionIdx: index("idx_corrections_submission").on(table.submissionId),
    adminIdx: index("idx_corrections_admin").on(table.superAdminId),
  })
);
