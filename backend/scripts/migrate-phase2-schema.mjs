// backend/scripts/migrate-phase2-schema.mjs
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

console.log('[Migrate Phase 2] Applying schema updates to local D1...');

db.exec(`
CREATE TABLE IF NOT EXISTS user_credentials (
	user_id TEXT PRIMARY KEY NOT NULL,
	password_hash TEXT NOT NULL,
	password_salt TEXT NOT NULL,
	algorithm TEXT DEFAULT 'PBKDF2-SHA256' NOT NULL,
	iterations INTEGER DEFAULT 100000 NOT NULL,
	created_at TEXT DEFAULT (datetime('now')) NOT NULL,
	updated_at TEXT DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE NO ACTION ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS user_sessions (
	id TEXT PRIMARY KEY NOT NULL,
	user_id TEXT NOT NULL,
	token_hash TEXT NOT NULL,
	expires_at TEXT NOT NULL,
	is_revoked INTEGER DEFAULT 0 NOT NULL,
	user_agent TEXT,
	ip_address TEXT,
	created_at TEXT DEFAULT (datetime('now')) NOT NULL,
	last_active_at TEXT DEFAULT (datetime('now')) NOT NULL,
	FOREIGN KEY (user_id) REFERENCES users(id) ON UPDATE NO ACTION ON DELETE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS user_sessions_token_hash_unique ON user_sessions (token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON user_sessions (token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user_revoked ON user_sessions (user_id, is_revoked);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON user_sessions (expires_at);
`);

console.log('[Migrate Phase 2] Schema successfully updated.');
const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'user%'").all();
console.log('[Migrate Phase 2] Current user tables:', tables);

const check = db.prepare('PRAGMA foreign_key_check;').all();
console.log('[Migrate Phase 2] Foreign key check violations:', check.length);
