// backend/scripts/seed-credentials.mjs
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../src/auth/crypto.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dbPath = path.resolve(
  __dirname,
  '../.wrangler/state/v3/d1/miniflare-D1DatabaseObject/c304af0d0fce531ee02de6a61a79bdbc33f1cbb423ebabe97299ec3da8cd44b9.sqlite'
);

const db = new DatabaseSync(dbPath);

// WARNING: Local Development Seeding Only! Never use in production environments.
const SEED_CREDENTIALS = [
  {
    userId: 'user-super-admin-01',
    loginId: 'admin.super',
    password: process.env.DEV_SUPER_ADMIN_PASSWORD || 'SuperAdmin@2027!',
  },
  {
    userId: 'user-state-admin-la',
    loginId: 'admin.state.lagos',
    password: process.env.DEV_STATE_ADMIN_LA_PASSWORD || 'StateAdminLA@2027!',
  },
  {
    userId: 'user-state-admin-fc',
    loginId: 'admin.state.fct',
    password: process.env.DEV_STATE_ADMIN_FC_PASSWORD || 'StateAdminFC@2027!',
  },
  {
    userId: 'user-lga-admin-amac',
    loginId: 'admin.lga.amac',
    password: process.env.DEV_LGA_ADMIN_PASSWORD || 'LgaAdminAMAC@2027!',
  },
  {
    userId: 'user-ward-supervisor-01',
    loginId: 'supervisor.ward.01',
    password: process.env.DEV_WARD_SUPERVISOR_PASSWORD || 'WardSupervisor01@2027!',
  },
  {
    userId: 'user-po-officer-01',
    loginId: 'po.amac.pu001',
    password: process.env.DEV_PO_OFFICER_PASSWORD || 'ElectionOfficer001@2027!',
  },
];

console.log('[Seed Credentials] Generating PBKDF2 hashes for canonical users...');

const insertStmt = db.prepare(`
  INSERT INTO user_credentials (user_id, password_hash, password_salt, algorithm, iterations, updated_at)
  VALUES (?, ?, ?, 'PBKDF2-SHA256', ?, datetime('now'))
  ON CONFLICT(user_id) DO UPDATE SET
    password_hash = excluded.password_hash,
    password_salt = excluded.password_salt,
    updated_at = excluded.updated_at
`);

for (const cred of SEED_CREDENTIALS) {
  const { hashHex, saltHex, iterations } = await hashPassword(cred.password);
  insertStmt.run(cred.userId, hashHex, saltHex, iterations);
  console.log(`  ✓ Credentials seeded for ${cred.loginId} (${cred.userId})`);
}

const count = db.prepare('SELECT COUNT(*) as c FROM user_credentials').get();
console.log(`[Seed Credentials] Complete. Total credentials in database: ${count.c}`);
