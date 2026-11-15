// backend/src/database/schema/publication.ts
import { sqliteTable, text, integer, uniqueIndex, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { contests, elections } from "./elections";
import { users } from "./users";
import { resultCorrections } from "./results";

/**
 * Published Contests Table
 * Tracks official administrative publication state of contest results.
 * Results are ONLY public when status = 'published'.
 */
export const publishedContests = sqliteTable(
  "published_contests",
  {
    id: text("id").primaryKey(), // UUID v4
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id, { onDelete: "cascade" }),
    electionId: text("election_id")
      .notNull()
      .references(() => elections.id, { onDelete: "cascade" }),
    status: text("status", { enum: ["published", "unpublished", "retracted"] })
      .notNull()
      .default("published"),
    publishedBy: text("published_by")
      .notNull()
      .references(() => users.id),
    publishedAt: text("published_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    unpublishedBy: text("unpublished_by")
      .references(() => users.id),
    unpublishedAt: text("unpublished_at"),
    unpublishReason: text("unpublish_reason"),
    hasCorrections: integer("has_corrections").notNull().default(0),
    correctionCount: integer("correction_count").notNull().default(0),
    lastCorrectionAt: text("last_correction_at"),
    notes: text("notes"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
    updatedAt: text("updated_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => ({
    uqContestPublication: uniqueIndex("uq_published_contest").on(table.contestId),
    statusIdx: index("idx_published_contests_status").on(table.status),
    electionIdx: index("idx_published_contests_election").on(table.electionId),
  })
);

/**
 * Published Result History Table
 * Public transparency revision log.
 * Whenever a Super Admin corrects a published result, this log preserves
 * the historical snapshot and justification for public accountability.
 */
export const publishedResultHistory = sqliteTable(
  "published_result_history",
  {
    id: text("id").primaryKey(), // UUID v4
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id, { onDelete: "cascade" }),
    correctionId: text("correction_id")
      .references(() => resultCorrections.id, { onDelete: "set null" }),
    previousRevision: integer("previous_revision").notNull(),
    newRevision: integer("new_revision").notNull(),
    summaryDiff: text("summary_diff").notNull(),
    reason: text("reason").notNull(),
    correctedBy: text("corrected_by").notNull(), // Administrator public identifier/role (no phone/password/email)
    correctedAt: text("corrected_at").notNull(),
    snapshotFiguresJson: text("snapshot_figures_json"),
    createdAt: text("created_at")
      .notNull()
      .default(sql`(datetime('now'))`),
  },
  (table) => ({
    contestIdx: index("idx_pub_history_contest").on(table.contestId),
    createdAtIdx: index("idx_pub_history_created").on(table.createdAt),
  })
);
