// backend/scripts/migrate-phase6.mjs
// Local D1 Migration for Phase 6: aggregated_results, collation_anomalies, collation_jobs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const LOCAL_D1_PATH = path.resolve(
  __dirname,
  '../.wrangler/state/v3/d1/miniflare-D1DatabaseObject/c304af0d0fce531ee02de6a61a79bdbc33f1cbb423ebabe97299ec3da8cd44b9.sqlite'
);

console.log('Connecting to local D1 SQLite:', LOCAL_D1_PATH);
const db = new DatabaseSync(LOCAL_D1_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS aggregated_results (
    id TEXT PRIMARY KEY,
    contest_id TEXT NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
    election_id TEXT NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
    level TEXT NOT NULL,
    entity_code TEXT NOT NULL,
    entity_name TEXT NOT NULL,
    state_code TEXT,
    lga_code TEXT,
    ward_code TEXT,
    registered_voters INTEGER NOT NULL DEFAULT 0,
    accredited_voters INTEGER NOT NULL DEFAULT 0,
    ballots_issued INTEGER NOT NULL DEFAULT 0,
    ballots_unused INTEGER NOT NULL DEFAULT 0,
    spoiled_ballots INTEGER NOT NULL DEFAULT 0,
    rejected_ballots INTEGER NOT NULL DEFAULT 0,
    total_valid_votes INTEGER NOT NULL DEFAULT 0,
    total_votes_cast INTEGER NOT NULL DEFAULT 0,
    total_polling_units INTEGER NOT NULL DEFAULT 0,
    submitted_polling_units INTEGER NOT NULL DEFAULT 0,
    outstanding_polling_units INTEGER NOT NULL DEFAULT 0,
    coverage_percentage REAL NOT NULL DEFAULT 0.0,
    party_votes_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'in_progress',
    recalculated_at TEXT NOT NULL DEFAULT (datetime('now')),
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE UNIQUE INDEX IF NOT EXISTS uq_agg_contest_level_entity 
    ON aggregated_results(contest_id, level, entity_code);

  CREATE INDEX IF NOT EXISTS idx_agg_contest_level 
    ON aggregated_results(contest_id, level);

  CREATE INDEX IF NOT EXISTS idx_agg_geo_hierarchy 
    ON aggregated_results(state_code, lga_code, ward_code);

  CREATE TABLE IF NOT EXISTS collation_anomalies (
    id TEXT PRIMARY KEY,
    contest_id TEXT NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
    submission_id TEXT REFERENCES result_submissions(id) ON DELETE SET NULL,
    level TEXT NOT NULL DEFAULT 'station',
    state_code TEXT,
    lga_code TEXT,
    ward_code TEXT,
    polling_unit_code TEXT,
    anomaly_type TEXT NOT NULL,
    severity TEXT NOT NULL,
    description TEXT NOT NULL,
    details_json TEXT,
    is_resolved INTEGER NOT NULL DEFAULT 0,
    resolved_by TEXT REFERENCES users(id),
    resolved_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_anomalies_contest_resolved 
    ON collation_anomalies(contest_id, is_resolved);

  CREATE INDEX IF NOT EXISTS idx_anomalies_geo 
    ON collation_anomalies(state_code, lga_code, ward_code);

  CREATE INDEX IF NOT EXISTS idx_anomalies_type_severity 
    ON collation_anomalies(anomaly_type, severity);

  CREATE TABLE IF NOT EXISTS collation_jobs (
    id TEXT PRIMARY KEY,
    contest_id TEXT NOT NULL,
    triggerReason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 1,
    error TEXT,
    started_at TEXT,
    completed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_jobs_contest_status 
    ON collation_jobs(contest_id, status);
`);

console.log('Phase 6 collation tables successfully created in local D1 SQLite.');
