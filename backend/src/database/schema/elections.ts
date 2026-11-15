// backend/src/database/schema/elections.ts
import { sqliteTable, text, integer, primaryKey, index, uniqueIndex } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
import { states } from "./geography";

/**
 * 1. Parent Elections (e.g. Nigeria General Election 2027)
 */
export const elections = sqliteTable("elections", {
  id: text("id").primaryKey(), // 'ELEC-GEN-2027'
  code: text("code").notNull().unique(), // 'GEN-2027'
  name: text("name").notNull(),
  electionType: text("election_type", {
    enum: ["general", "bye_election", "re_run", "off_cycle"],
  })
    .notNull()
    .default("general"),
  status: text("status", { enum: ["draft", "open", "closed", "archived"] })
    .notNull()
    .default("draft"),
  opensAt: text("opens_at"),
  closesAt: text("closes_at"),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
});

/**
 * 2. Constituencies (Senatorial Districts, Federal Constituencies, State Assemblies)
 */
export const constituencies = sqliteTable("constituencies", {
  id: text("id").primaryKey(), // 'CONST-SEN-LAG-WEST'
  code: text("code").notNull().unique(), // 'SEN-LAG-WEST'
  name: text("name").notNull(), // 'Lagos West Senatorial District'
  type: text("type", {
    enum: ["senatorial_district", "federal_constituency", "state_constituency"],
  }).notNull(),
  stateCode: text("state_code")
    .notNull()
    .references(() => states.code),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

/**
 * 3. Election Contests (Specific race under a Parent Election)
 */
export const contests = sqliteTable(
  "contests",
  {
    id: text("id").primaryKey(), // 'CONT-PRES-2027'
    electionId: text("election_id")
      .notNull()
      .references(() => elections.id, { onDelete: "cascade" }),
    code: text("code").notNull().unique(), // 'PRES-2027'
    name: text("name").notNull(), // 'Presidential Contest 2027'
    contestType: text("contest_type", {
      enum: [
        "presidential",
        "gubernatorial",
        "senatorial",
        "house_of_reps",
        "state_assembly",
        "chairmanship",
        "councillorship",
      ],
    }).notNull(),
    geographicScope: text("geographic_scope", {
      enum: [
        "national",
        "state",
        "senatorial_district",
        "federal_constituency",
        "state_constituency",
        "lga",
        "ward",
      ],
    }).notNull(),
    stateCode: text("state_code").references(() => states.code),
    lgaCode: text("lga_code"),
    wardCode: text("ward_code"),
    constituencyId: text("constituency_id").references(() => constituencies.id),
    status: text("status", { enum: ["draft", "open", "closed", "archived"] })
      .notNull()
      .default("draft"),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    electionIdx: index("idx_contests_election").on(table.electionId, table.status),
    scopeIdx: index("idx_contests_scope").on(table.geographicScope, table.stateCode),
  })
);

/**
 * 4. Political Parties Master Registry
 */
export const parties = sqliteTable(
  "parties",
  {
    id: text("id").primaryKey(), // 'party-apc'
    code: text("code").notNull().unique(), // 'APC'
    name: text("name").notNull(), // 'All Progressives Congress'
    registrationCode: text("registration_code"), // 'INEC/PP/008'
    isActive: integer("is_active").notNull().default(1),
    displayOrder: integer("display_order").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
    updatedAt: text("updated_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    activeOrderIdx: index("idx_parties_active_order").on(
      table.isActive,
      table.displayOrder,
      table.code
    ),
  })
);

/**
 * 5. Contest Candidates
 */
export const candidates = sqliteTable(
  "candidates",
  {
    id: text("id").primaryKey(), // 'cand-pres-2027-01'
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id, { onDelete: "cascade" }),
    partyId: text("party_id")
      .notNull()
      .references(() => parties.id, { onDelete: "cascade" }),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    runningMateName: text("running_mate_name"),
    ballotOrder: integer("ballot_order").notNull().default(0),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    contestPartyIdx: uniqueIndex("uq_contest_party_candidate").on(
      table.contestId,
      table.partyId
    ),
  })
);

/**
 * 6. Contest Parties Junction
 */
export const contestParties = sqliteTable(
  "contest_parties",
  {
    contestId: text("contest_id")
      .notNull()
      .references(() => contests.id, { onDelete: "cascade" }),
    partyId: text("party_id")
      .notNull()
      .references(() => parties.id, { onDelete: "cascade" }),
    candidateId: text("candidate_id").references(() => candidates.id),
    isActive: integer("is_active").notNull().default(1),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.contestId, table.partyId] }),
    lookupIdx: index("idx_contest_parties_lookup").on(table.contestId, table.isActive),
  })
);
