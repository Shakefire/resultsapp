// backend/src/database/schema/users.ts
import { sqliteTable, text, integer, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { states } from "./geography";
import { elections } from "./elections";

export const CANONICAL_ROLES = [
  "SUPER_ADMIN",
  "STATE_ADMIN",
  "LGA_ADMIN",
  "WARD_SUPERVISOR",
  "ELECTION_OFFICER",
] as const;

export type CanonicalRole = (typeof CANONICAL_ROLES)[number];

/**
 * 1. User Account Foundation
 */
export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(), // UUID v4
    loginId: text("login_id").notNull().unique(), // e.g. "PU-LAG-AGE-W01-U001" or "admin.lagos"
    fullName: text("full_name").notNull(),
    accountStatus: text("account_status", {
      enum: ["active", "disabled", "locked", "pending", "suspended"],
    })
      .notNull()
      .default("active"),
    mustChangePassword: integer("must_change_password").notNull().default(1),
    canProvisionUsers: integer("can_provision_users").notNull().default(0),
    provisionedBy: text("provisioned_by"),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    loginIdx: index("idx_users_login_id").on(table.loginId),
    statusIdx: index("idx_users_status").on(table.accountStatus),
  })
);

/**
 * 2. Multi-Assignment Role Foundation
 */
export const userAssignments = sqliteTable(
  "user_assignments",
  {
    id: text("id").primaryKey(), // UUID v4
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    role: text("role", { enum: CANONICAL_ROLES }).notNull(),
    electionId: text("election_id").references(() => elections.id, { onDelete: "set null" }), // NULL = applies globally
    stateCode: text("state_code").references(() => states.code),
    lgaCode: text("lga_code"),
    wardCode: text("ward_code"),
    pollingUnitCode: text("polling_unit_code"),
    isActive: integer("is_active").notNull().default(1),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    createdBy: text("created_by").references(() => users.id),
  },
  (table) => ({
    userRoleIdx: index("idx_assignments_user_role").on(
      table.userId,
      table.role,
      table.isActive
    ),
    scopeIdx: index("idx_assignments_scope").on(
      table.role,
      table.stateCode,
      table.lgaCode,
      table.wardCode,
      table.pollingUnitCode
    ),
  })
);

/**
 * 3. Secure User Credentials (PBKDF2-SHA256)
 */
export const userCredentials = sqliteTable(
  "user_credentials",
  {
    userId: text("user_id")
      .primaryKey()
      .references(() => users.id, { onDelete: "cascade" }),
    passwordHash: text("password_hash").notNull(),
    passwordSalt: text("password_salt").notNull(),
    algorithm: text("algorithm").notNull().default("PBKDF2-SHA256"),
    iterations: integer("iterations").notNull().default(100000),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
  }
);

/**
 * 4. User Session Tracking & Token Invalidation Ledger
 */
export const userSessions = sqliteTable(
  "user_sessions",
  {
    id: text("id").primaryKey(), // Session UUID
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(), // SHA-256 of bearer token
    expiresAt: text("expires_at").notNull(),
    isRevoked: integer("is_revoked").notNull().default(0),
    userAgent: text("user_agent"),
    ipAddress: text("ip_address"),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    lastActiveAt: text("last_active_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    tokenHashIdx: index("idx_sessions_token_hash").on(table.tokenHash),
    userRevokedIdx: index("idx_sessions_user_revoked").on(table.userId, table.isRevoked),
    expiresIdx: index("idx_sessions_expires").on(table.expiresAt),
  })
);
