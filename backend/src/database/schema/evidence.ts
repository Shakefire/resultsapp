// backend/src/database/schema/evidence.ts
import { sqliteTable, text, integer, real, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { resultSubmissions } from "./results";
import { contests } from "./elections";
import { users } from "./users";
import { states } from "./geography";

/**
 * 1. Evidence Files Metadata
 * Actual binaries are stored in Cloudflare R2, never as D1 BLOBs
 */
export const evidenceFiles = sqliteTable(
  "evidence_files",
  {
    id: text("id").primaryKey(), // UUID v4
    submissionId: text("submission_id").references(() => resultSubmissions.id, {
      onDelete: "set null",
    }),
    objectKey: text("object_key").notNull().unique(), // R2 path: evidence/2027/...
    evidenceType: text("evidence_type", {
      enum: ["result_photo", "declaration_video"],
    }).notNull(),
    mimeType: text("mime_type").notNull(), // 'image/jpeg', 'video/mp4'
    fileSizeBytes: integer("file_size_bytes").notNull(),
    sha256: text("sha256"), // Hex-encoded SHA-256 digest
    durationSeconds: integer("duration_seconds"), // Up to 600s (10 min) for video
    verificationStatus: text("verification_status", {
      enum: ["pending", "verified", "rejected", "quarantined"],
    })
      .notNull()
      .default("verified"),
    latitude: real("latitude"),
    longitude: real("longitude"),
    accuracyMeters: real("accuracy_meters"),
    uploadedBy: text("uploaded_by")
      .notNull()
      .references(() => users.id),
    contestId: text("contest_id").references(() => contests.id),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    verifiedAt: text("verified_at"),
  },
  (table) => ({
    submissionIdx: index("idx_evidence_submission").on(table.submissionId),
    uploadedByIdx: index("idx_evidence_uploaded_by").on(table.uploadedBy),
    contestIdx: index("idx_evidence_contest").on(table.contestId),
  })
);

/**
 * 2. Evidence Upload Grants & Multipart Sessions
 */
export const evidenceUploadSessions = sqliteTable(
  "evidence_upload_sessions",
  {
    id: text("id").primaryKey(), // UUID v4
    objectKey: text("object_key").notNull().unique(),
    purpose: text("purpose", {
      enum: ["result_photo", "declaration_video"],
    }).notNull(),
    contentType: text("content_type").notNull(),
    maxBytes: integer("max_bytes").notNull(),
    isMultipart: integer("is_multipart").notNull().default(0),
    uploadId: text("upload_id"), // S3 / R2 Multipart Upload ID
    totalParts: integer("total_parts").default(0),
    uploadedBytes: integer("uploaded_bytes").default(0),
    stateCode: text("state_code")
      .notNull()
      .references(() => states.code),
    lgaCode: text("lga_code").notNull(),
    wardCode: text("ward_code").notNull(),
    pollingUnitCode: text("polling_unit_code").notNull(),
    contestId: text("contest_id").references(() => contests.id),
    requestedBy: text("requested_by")
      .notNull()
      .references(() => users.id),
    status: text("status", { enum: ["granted", "completed", "expired", "abandoned"] })
      .notNull()
      .default("granted"),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    expiresAt: text("expires_at").notNull(), // 15-min TTL for PUT; 60-min for multipart
  },
  (table) => ({
    userActiveIdx: index("idx_sessions_user_status").on(
      table.requestedBy,
      table.status,
      table.expiresAt
    ),
    puIdx: index("idx_sessions_pu").on(
      table.stateCode,
      table.lgaCode,
      table.wardCode,
      table.pollingUnitCode
    ),
  })
);
