// backend/src/database/schema/audit.ts
import { sqliteTable, text, integer, primaryKey, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { users, CANONICAL_ROLES } from "./users";
import { resultSubmissions } from "./results";
import { contests } from "./elections";

/**
 * 1. Tamper-Evident Append-Only Audit Ledger
 */
export const auditEvents = sqliteTable(
  "audit_events",
  {
    id: text("id").primaryKey(), // UUID v4
    actorId: text("actor_id").references(() => users.id),
    action: text("action").notNull(), // 'USER_PROVISIONED', 'SUBMISSION_RECORDED', 'RESULT_CORRECTED'
    entityType: text("entity_type").notNull(), // 'result_submission', 'user', 'election'
    entityId: text("entity_id").notNull(),
    requestId: text("request_id"), // Distributed Cloudflare Ray ID
    beforeJson: text("before_json"),
    afterJson: text("after_json"),
    reason: text("reason"),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    entityIdx: index("idx_audit_entity").on(table.entityType, table.entityId, table.createdAt),
    actorIdx: index("idx_audit_actor").on(table.actorId, table.createdAt),
    actionIdx: index("idx_audit_action").on(table.action, table.createdAt),
  })
);

/**
 * 2. HTTP Request Idempotency Ledger (24h TTL)
 */
export const idempotencyKeys = sqliteTable(
  "idempotency_keys",
  {
    actorId: text("actor_id").notNull(),
    operation: text("operation").notNull(), // e.g. 'POST /api/v2/results/submit'
    idempotencyKey: text("idempotency_key").notNull(),
    requestHash: text("request_hash").notNull(), // SHA-256 of canonical request payload
    responseStatus: integer("response_status"),
    responseJson: text("response_json"),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    expiresAt: text("expires_at").notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.actorId, table.operation, table.idempotencyKey] }),
    expiresIdx: index("idx_idempotency_expires").on(table.expiresAt),
  })
);

/**
 * 3. Transactional Outbox Event Stream (Reliable Queue Bridge)
 */
export const outboxEvents = sqliteTable(
  "outbox_events",
  {
    id: text("id").primaryKey(), // UUID v4
    eventType: text("event_type").notNull(), // 'submission.collated', 'admin.alert'
    aggregateType: text("aggregate_type").notNull(),
    aggregateId: text("aggregate_id").notNull(),
    payloadJson: text("payload_json").notNull(),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    publishedAt: text("published_at"),
    attempts: integer("attempts").notNull().default(0),
  },
  (table) => ({
    pendingIdx: index("idx_outbox_pending").on(table.publishedAt, table.createdAt),
    aggregateIdx: index("idx_outbox_aggregate").on(table.aggregateType, table.aggregateId),
  })
);

/**
 * 4. In-Platform Administrator Notifications (Rule C: Zero Third-Party Push)
 */
export const adminNotifications = sqliteTable(
  "admin_notifications",
  {
    id: text("id").primaryKey(), // UUID v4
    recipientRole: text("recipient_role", { enum: CANONICAL_ROLES }).notNull(),
    stateCode: text("state_code"),
    lgaCode: text("lga_code"),
    wardCode: text("ward_code"),
    submissionId: text("submission_id").references(() => resultSubmissions.id, {
      onDelete: "cascade",
    }),
    contestId: text("contest_id").references(() => contests.id, { onDelete: "cascade" }),
    notificationType: text("notification_type").notNull().default("RESULT_SUBMITTED"),
    title: text("title").notNull(),
    message: text("message").notNull(),
    payloadJson: text("payload_json").notNull(),
    isRead: integer("is_read").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    scopeIdx: index("idx_notifications_scope").on(
      table.recipientRole,
      table.stateCode,
      table.lgaCode,
      table.wardCode,
      table.isRead
    ),
    submissionIdx: index("idx_notifications_submission").on(table.submissionId),
  })
);

/**
 * 5. Strongly Coordinated Distributed Rate Limit Counters
 */
export const rateLimitCoordinators = sqliteTable(
  "rate_limit_coordinators",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull(),
    windowStart: integer("window_start").notNull(),
    expiresAt: integer("expires_at").notNull(),
  }
);
