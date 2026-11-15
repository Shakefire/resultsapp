// backend/src/database/schema/geography.ts
import { sqliteTable, text, integer, real, primaryKey, index } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

/**
 * 1. States (36 Federal States + Federal Capital Territory)
 */
export const states = sqliteTable("states", {
  code: text("code", { length: 2 }).primaryKey(), // 'LA', 'FC', 'KN', etc.
  name: text("name").notNull().unique(),
  isActive: integer("is_active").notNull().default(1),
  createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
});

/**
 * 2. LGAs (774 Local Government Areas and Area Councils)
 */
export const lgas = sqliteTable(
  "lgas",
  {
    code: text("code").notNull(), // 'AGE', 'AMAC', etc.
    stateCode: text("state_code")
      .notNull()
      .references(() => states.code, { onDelete: "cascade" }),
    name: text("name").notNull(),
    isActive: integer("is_active").notNull().default(1),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.stateCode, table.code] }),
    stateIdx: index("idx_lgas_state").on(table.stateCode),
    nameIdx: index("idx_lgas_name").on(table.stateCode, table.name),
  })
);

/**
 * 3. Wards / Registration Areas (8,809 Electoral Wards)
 */
export const wards = sqliteTable(
  "wards",
  {
    code: text("code").notNull(), // '01', '02', etc.
    stateCode: text("state_code").notNull(),
    lgaCode: text("lga_code").notNull(),
    name: text("name").notNull(),
    isActive: integer("is_active").notNull().default(1),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.stateCode, table.lgaCode, table.code] }),
    stateLgaIdx: index("idx_wards_state_lga").on(table.stateCode, table.lgaCode),
    nameIdx: index("idx_wards_name").on(table.stateCode, table.lgaCode, table.name),
  })
);

/**
 * 4. Polling Units (176,846 Official Stations)
 */
export const pollingUnits = sqliteTable(
  "polling_units",
  {
    code: text("code").notNull(), // '001', '002', etc.
    stateCode: text("state_code").notNull(),
    lgaCode: text("lga_code").notNull(),
    wardCode: text("ward_code").notNull(),
    name: text("name").notNull(),
    delimitationCode: text("delimitation_code").unique(), // e.g., '24-02-01-001'
    locationDescription: text("location_description"),
    latitude: real("latitude"),
    longitude: real("longitude"),
    isActive: integer("is_active").notNull().default(1),
    createdAt: text("created_at").notNull().default(sql`(datetime('now'))`),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.stateCode, table.lgaCode, table.wardCode, table.code] }),
    puLookupIdx: index("idx_pu_geography").on(
      table.stateCode,
      table.lgaCode,
      table.wardCode,
      table.isActive
    ),
    delimitationIdx: index("idx_pu_delimitation").on(table.delimitationCode),
  })
);
