// backend/scripts/migrate-phase7.mjs
// Local D1 Migration for Phase 7: published_contests, published_result_history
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
  CREATE TABLE IF NOT EXISTS published_contests (
    id TEXT PRIMARY KEY,
    contest_id TEXT NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
    election_id TEXT NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'published',
    published_by TEXT NOT NULL REFERENCES users(id),
    published_at TEXT NOT NULL DEFAULT (datetime('now')),
    unpublished_by TEXT REFERENCES users(id),
    unpublished_at TEXT,
    unpublish_reason TEXT,
    has_corrections INTEGER NOT NULL DEFAULT 0,
    correction_count INTEGER NOT NULL DEFAULT 0,
    last_correction_at TEXT,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE UNIQUE INDEX IF NOT EXISTS uq_published_contest 
    ON published_contests(contest_id);

  CREATE INDEX IF NOT EXISTS idx_published_contests_status 
    ON published_contests(status);

  CREATE INDEX IF NOT EXISTS idx_published_contests_election 
    ON published_contests(election_id);

  CREATE TABLE IF NOT EXISTS published_result_history (
    id TEXT PRIMARY KEY,
    contest_id TEXT NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
    correction_id TEXT REFERENCES result_corrections(id) ON DELETE SET NULL,
    previous_revision INTEGER NOT NULL,
    new_revision INTEGER NOT NULL,
    summary_diff TEXT NOT NULL,
    reason TEXT NOT NULL,
    corrected_by TEXT NOT NULL,
    corrected_at TEXT NOT NULL,
    snapshot_figures_json TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_pub_history_contest 
    ON published_result_history(contest_id);

  CREATE INDEX IF NOT EXISTS idx_pub_history_created 
    ON published_result_history(created_at);
`);

console.log('Phase 7 migration executed successfully.');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('published_contests', 'published_result_history')").all();
console.log('Verified Phase 7 tables in SQLite:', tables);
