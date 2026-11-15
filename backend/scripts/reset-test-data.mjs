// backend/scripts/reset-test-data.mjs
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

console.log('[Reset Test Data] Cleaning non-canonical records...');
db.exec(`
  DELETE FROM user_assignments WHERE id NOT LIKE 'assign-%';
  DELETE FROM users WHERE id NOT LIKE 'user-%';
  UPDATE user_assignments SET is_active = 1 WHERE id LIKE 'assign-%';
`);

const uCount = db.prepare('SELECT count(*) as c FROM users').get();
const aCount = db.prepare('SELECT count(*) as c FROM user_assignments').get();
console.log(`[Reset Test Data] Complete. Users: ${uCount.c}, Assignments: ${aCount.c}`);
