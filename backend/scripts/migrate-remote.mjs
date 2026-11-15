// backend/scripts/migrate-remote.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_ID = 'ef9179fa-7c3c-4509-94a5-ea8ddd5428c9';
const ACCOUNT_ID = '47716e9c26df83f7d7669ff79d09608e';

const migrationFile = path.resolve(__dirname, '../drizzle/0000_unusual_pete_wisdom.sql');
const rawSql = fs.readFileSync(migrationFile, 'utf8');

// Drizzle separates statements with '--> statement-breakpoint'
const statements = rawSql
  .split('--> statement-breakpoint')
  .map(s => s.trim())
  .filter(s => s.length > 0);

console.log(`Applying ${statements.length} migration statements to remote D1 (${DB_ID})...`);

let count = 0;
for (const stmt of statements) {
  count++;
  // Write statement to a temporary file to avoid shell escaping issues
  const tempFile = path.resolve(__dirname, `temp_stmt_${count}.sql`);
  fs.writeFileSync(tempFile, stmt, 'utf8');
  
  try {
    process.env.CLOUDFLARE_ACCOUNT_ID = ACCOUNT_ID;
    const stdout = execSync(`cf d1 raw ${DB_ID} --sql "${stmt.replace(/"/g, '\\"')}"`, {
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe']
    });
    console.log(`[${count}/${statements.length}] OK: ${stmt.slice(0, 45)}...`);
  } catch (err) {
    console.error(`Error on statement ${count}:`, stmt);
    console.error(err.stderr || err.message);
    process.exit(1);
  } finally {
    if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
  }
}

console.log('All migrations applied successfully to remote D1!');
