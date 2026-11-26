// backend/scripts/seed-production-credentials.mjs
// Seeds baseline authentication credentials for the 6 canonical users in production D1

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../src/auth/crypto.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const credentials = [
  { userId: 'user-super-admin-01', password: process.env.DEV_SUPER_ADMIN_PASSWORD || 'SuperAdmin@2027!' },
  { userId: 'user-state-admin-la', password: process.env.DEV_STATE_ADMIN_LA_PASSWORD || 'StateAdminLA@2027!' },
  { userId: 'user-state-admin-fc', password: process.env.DEV_STATE_ADMIN_FC_PASSWORD || 'StateAdminFC@2027!' },
  { userId: 'user-lga-admin-amac', password: process.env.DEV_LGA_ADMIN_PASSWORD || 'LgaAdminAMAC@2027!' },
  { userId: 'user-ward-supervisor-01', password: process.env.DEV_WARD_SUPERVISOR_PASSWORD || 'WardSupervisor01@2027!' },
  { userId: 'user-po-officer-01', password: process.env.DEV_PO_OFFICER_PASSWORD || 'ElectionOfficer001@2027!' },
];

async function main() {
  console.log('[Seed Production Credentials] Generating PBKDF2 hashes for production canonical accounts...');

  const sqlStatements = [];
  for (const cred of credentials) {
    const { hashHex, saltHex, iterations } = await hashPassword(cred.password);
    sqlStatements.push(`
      INSERT OR REPLACE INTO user_credentials (user_id, password_hash, password_salt, algorithm, iterations, updated_at)
      VALUES ('${cred.userId}', '${hashHex}', '${saltHex}', 'PBKDF2-SHA256', ${iterations}, datetime('now'));
    `);
  }

  const sqlFile = path.resolve(__dirname, 'temp_prod_credentials.sql');
  fs.writeFileSync(sqlFile, sqlStatements.join('\n'), 'utf8');

  try {
    console.log('[Seed Production Credentials] Executing on remote database electoral-results-v2 (ef9179fa-7c3c-4509-94a5-ea8ddd5428c9)...');
    const out = execSync(`npx wrangler d1 execute electoral-results-v2 --remote --file="${sqlFile}"`, {
      cwd: path.resolve(__dirname, '..'),
      encoding: 'utf8',
    });
    console.log(out);
    console.log('✅ Credentials committed successfully to production D1.');
  } finally {
    if (fs.existsSync(sqlFile)) {
      fs.unlinkSync(sqlFile);
    }
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
