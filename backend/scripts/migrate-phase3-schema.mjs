// backend/scripts/migrate-phase3-schema.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(
  __dirname,
  '../.wrangler/state/v3/d1/miniflare-D1DatabaseObject/c304af0d0fce531ee02de6a61a79bdbc33f1cbb423ebabe97299ec3da8cd44b9.sqlite'
);

const db = new DatabaseSync(dbPath);

console.log('[Migrate Phase 3] Checking elections schema...');
const cols = db.prepare('PRAGMA table_info(elections)').all().map(c => c.name);

if (!cols.includes('election_type')) {
  console.log('[Migrate Phase 3] Adding election_type column to elections table...');
  db.exec("ALTER TABLE elections ADD COLUMN election_type TEXT DEFAULT 'general' NOT NULL;");
} else {
  console.log('[Migrate Phase 3] election_type column already present.');
}

const updatedCols = db.prepare('PRAGMA table_info(elections)').all().map(c => c.name);
console.log('[Migrate Phase 3] elections columns:', updatedCols);

const check = db.prepare('PRAGMA foreign_key_check;').all();
console.log('[Migrate Phase 3] Foreign key violations:', check.length);
