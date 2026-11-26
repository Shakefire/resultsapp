// backend/scripts/seed-staging.mjs
// Production-Grade, Restartable Ingestion Script for Remote Staging D1
// Targets Account 1: 47716e9c26df83f7d7669ff79d09608e
// Database: electoral-results-v2-staging (2cb4a156-e44c-418e-86bc-b80516e4dbcb)

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { hashPassword } from '../src/auth/crypto.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const STAGING_DB_ID = '2cb4a156-e44c-418e-86bc-b80516e4dbcb';
const PRODUCTION_DB_ID = 'ef9179fa-7c3c-4509-94a5-ea8ddd5428c9';
const TARGET_ACCOUNT_ID = '47716e9c26df83f7d7669ff79d09608e';

// Safety Guard: strictly prevent targeting production
const targetDb = process.env.TARGET_D1_ID || STAGING_DB_ID;
if (targetDb === PRODUCTION_DB_ID) {
  console.error('[CRITICAL SAFETY VIOLATION]: Cannot run staging ingestion against production D1 database!');
  process.exit(1);
}

process.env.CLOUDFLARE_ACCOUNT_ID = TARGET_ACCOUNT_ID;

const dataDir = path.resolve(__dirname, 'data');
const states = JSON.parse(fs.readFileSync(path.join(dataDir, 'states.json'), 'utf8'));
const lgas = JSON.parse(fs.readFileSync(path.join(dataDir, 'lgas.json'), 'utf8'));
const wards = JSON.parse(fs.readFileSync(path.join(dataDir, 'wards.json'), 'utf8'));
const pollingUnits = JSON.parse(fs.readFileSync(path.join(dataDir, 'polling_units.json'), 'utf8'));
const parties = JSON.parse(fs.readFileSync(path.join(dataDir, 'parties.json'), 'utf8'));

const users = [
  { id: 'user-super-admin-01', loginId: 'admin.super', fullName: 'System Super Administrator', canProvisionUsers: 1 },
  { id: 'user-state-admin-la', loginId: 'admin.state.lagos', fullName: 'Lagos State Resident Electoral Admin', canProvisionUsers: 1 },
  { id: 'user-state-admin-fc', loginId: 'admin.state.fct', fullName: 'FCT Resident Electoral Admin', canProvisionUsers: 1 },
  { id: 'user-lga-admin-amac', loginId: 'admin.lga.amac', fullName: 'AMAC Electoral Officer Admin', canProvisionUsers: 1 },
  { id: 'user-ward-supervisor-01', loginId: 'supervisor.ward.01', fullName: 'Ward Supervisory Presiding Officer 01', canProvisionUsers: 0 },
  { id: 'user-po-officer-01', loginId: 'po.amac.pu001', fullName: 'Presiding Officer 001', canProvisionUsers: 0 },
];

const elections = [
  { id: 'ELEC-GEN-2027', code: 'GEN-2027', name: '2027 Nigeria General Elections', status: 'open', electionType: 'general' },
];

const contests = [
  { id: 'CONT-PRES-2027', electionId: 'ELEC-GEN-2027', code: 'PRES-2027', name: 'President of the Federal Republic of Nigeria', contestType: 'presidential', geographicScope: 'national', stateCode: null },
  { id: 'CONT-GOV-LA-2027', electionId: 'ELEC-GEN-2027', code: 'GOV-LA-2027', name: 'Governor of Lagos State', contestType: 'gubernatorial', geographicScope: 'state', stateCode: 'LA' },
  { id: 'CONT-SEN-FC-2027', electionId: 'ELEC-GEN-2027', code: 'SEN-FC-2027', name: 'Senator for Federal Capital Territory', contestType: 'senatorial', geographicScope: 'state', stateCode: 'FC' },
];

const assignments = [
  { id: 'assign-super-admin-01', userId: 'user-super-admin-01', electionId: 'ELEC-GEN-2027', role: 'SUPER_ADMIN', stateCode: null, lgaCode: null, wardCode: null, pollingUnitCode: null },
  { id: 'assign-state-admin-la', userId: 'user-state-admin-la', electionId: 'ELEC-GEN-2027', role: 'STATE_ADMIN', stateCode: 'LA', lgaCode: null, wardCode: null, pollingUnitCode: null },
  { id: 'assign-state-admin-fc', userId: 'user-state-admin-fc', electionId: 'ELEC-GEN-2027', role: 'STATE_ADMIN', stateCode: 'FC', lgaCode: null, wardCode: null, pollingUnitCode: null },
  { id: 'assign-lga-admin-amac', userId: 'user-lga-admin-amac', electionId: 'ELEC-GEN-2027', role: 'LGA_ADMIN', stateCode: 'FC', lgaCode: '06', wardCode: null, pollingUnitCode: null },
  { id: 'assign-ward-supervisor-01', userId: 'user-ward-supervisor-01', electionId: 'ELEC-GEN-2027', role: 'WARD_SUPERVISOR', stateCode: 'FC', lgaCode: '06', wardCode: '01', pollingUnitCode: null },
  { id: 'assign-po-officer-01', userId: 'user-po-officer-01', electionId: 'ELEC-GEN-2027', role: 'ELECTION_OFFICER', stateCode: 'FC', lgaCode: '06', wardCode: '01', pollingUnitCode: '001' },
];

const credentials = [
  { userId: 'user-super-admin-01', password: process.env.DEV_SUPER_ADMIN_PASSWORD || 'SuperAdmin@2027!' },
  { userId: 'user-state-admin-la', password: process.env.DEV_STATE_ADMIN_LA_PASSWORD || 'StateAdminLA@2027!' },
  { userId: 'user-state-admin-fc', password: process.env.DEV_STATE_ADMIN_FC_PASSWORD || 'StateAdminFC@2027!' },
  { userId: 'user-lga-admin-amac', password: process.env.DEV_LGA_ADMIN_PASSWORD || 'LgaAdminAMAC@2027!' },
  { userId: 'user-ward-supervisor-01', password: process.env.DEV_WARD_SUPERVISOR_PASSWORD || 'WardSupervisor01@2027!' },
  { userId: 'user-po-officer-01', password: process.env.DEV_PO_OFFICER_PASSWORD || 'ElectionOfficer001@2027!' },
];

function escapeSql(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return String(val);
  return `'${String(val).replace(/'/g, "''")}'`;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function executeD1Sql(sql, retries = 3) {
  const rootDir = path.resolve(__dirname, '../../');
  const tempJson = path.resolve(rootDir, `temp_d1_${Date.now()}_${Math.random().toString(36).substring(7)}.json`);
  fs.writeFileSync(tempJson, JSON.stringify({ sql }), 'utf8');

  try {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        const out = execSync(`cf d1 query ${targetDb} --body @${path.basename(tempJson)}`, {
          cwd: rootDir,
          encoding: 'utf8',
          stdio: ['pipe', 'pipe', 'pipe'],
          timeout: 45000,
        });
        const parsed = JSON.parse(out);
        if (parsed[0]?.success === false) {
          throw new Error(parsed[0]?.error || 'D1 query unsuccessful');
        }
        return parsed[0]?.results || [];
      } catch (err) {
        if (attempt === retries) throw err;
        const backoff = 1000 * Math.pow(2, attempt - 1);
        console.warn(`    [Retry ${attempt}/${retries}] Query error (${err.message.substring(0, 80)}). Retrying in ${backoff}ms...`);
        sleepSync(backoff);
      }
    }
  } finally {
    if (fs.existsSync(tempJson)) {
      try { fs.unlinkSync(tempJson); } catch (_) {}
    }
  }
}

function sleepSync(ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {}
}

async function main() {
  console.log('================================================================================');
  console.log(' SMART ELECTORAL RESULTS V2 — REMOTE STAGING INGESTION');
  console.log(` Target Account: ${TARGET_ACCOUNT_ID}`);
  console.log(` Target Database: ${targetDb}`);
  console.log('================================================================================\n');

  const startTime = Date.now();

  // 1. Seed States
  console.log(`[1/5] Ingesting States (${states.length} records)...`);
  const stateValues = states.map((s) => `(${escapeSql(s.code)}, ${escapeSql(s.name)}, ${s.isActive})`).join(', ');
  executeD1Sql(`INSERT OR REPLACE INTO states (code, name, is_active) VALUES ${stateValues};`);
  console.log(`  ✓ ${states.length} States committed.`);

  // 2. Seed LGAs
  console.log(`\n[2/5] Ingesting LGAs (${lgas.length} records)...`);
  const LGA_CHUNK = 200;
  for (let i = 0; i < lgas.length; i += LGA_CHUNK) {
    const chunk = lgas.slice(i, i + LGA_CHUNK);
    const lgaValues = chunk.map((l) => `(${escapeSql(l.code)}, ${escapeSql(l.stateCode)}, ${escapeSql(l.name)}, ${l.isActive})`).join(', ');
    executeD1Sql(`INSERT OR REPLACE INTO lgas (code, state_code, name, is_active) VALUES ${lgaValues};`);
  }
  console.log(`  ✓ ${lgas.length} LGAs committed.`);

  // 3. Seed Wards
  console.log(`\n[3/5] Ingesting Wards (${wards.length} records)...`);
  const WARD_CHUNK = 200;
  for (let i = 0; i < wards.length; i += WARD_CHUNK) {
    const chunk = wards.slice(i, i + WARD_CHUNK);
    const wardValues = chunk.map((w) => `(${escapeSql(w.code)}, ${escapeSql(w.stateCode)}, ${escapeSql(w.lgaCode)}, ${escapeSql(w.name)}, ${w.isActive})`).join(', ');
    executeD1Sql(`INSERT OR REPLACE INTO wards (code, state_code, lga_code, name, is_active) VALUES ${wardValues};`);
    if ((i + WARD_CHUNK) % 2000 < WARD_CHUNK || i + WARD_CHUNK >= wards.length) {
      const pct = Math.min(100, Math.round(((i + chunk.length) / wards.length) * 100));
      console.log(`  ... Wards progress: ${Math.min(wards.length, i + WARD_CHUNK)} / ${wards.length} (${pct}%)`);
    }
  }
  console.log(`  ✓ ${wards.length} Wards committed.`);

  // 4. Seed Canonical Users, Credentials, Roles, Elections, Contests, Parties
  console.log('\n[4/5] Ingesting Reference Users, Credentials, Elections, Contests & Parties...');
  
  // Parties
  const partyValues = parties.map((pt, idx) => `(${escapeSql(`party-${pt.code.toLowerCase()}`)}, ${escapeSql(pt.code)}, ${escapeSql(pt.name)}, 1, ${idx + 1})`).join(', ');
  executeD1Sql(`INSERT OR REPLACE INTO parties (id, code, name, is_active, display_order) VALUES ${partyValues};`);

  // Elections & Contests
  const electionValues = elections.map((el) => `(${escapeSql(el.id)}, ${escapeSql(el.code)}, ${escapeSql(el.name)}, ${escapeSql(el.status)}, ${escapeSql(el.electionType)})`).join(', ');
  executeD1Sql(`INSERT OR REPLACE INTO elections (id, code, name, status, election_type) VALUES ${electionValues};`);

  const contestValues = contests.map((ct) => `(${escapeSql(ct.id)}, ${escapeSql(ct.electionId)}, ${escapeSql(ct.code)}, ${escapeSql(ct.name)}, ${escapeSql(ct.contestType)}, ${escapeSql(ct.geographicScope)}, ${escapeSql(ct.stateCode)}, 'open')`).join(', ');
  executeD1Sql(`INSERT OR REPLACE INTO contests (id, election_id, code, name, contest_type, geographic_scope, state_code, status) VALUES ${contestValues};`);

  // Contest Parties
  const cpValues = [];
  for (const ct of contests) {
    for (const pt of parties) {
      cpValues.push(`(${escapeSql(ct.id)}, ${escapeSql(`party-${pt.code.toLowerCase()}`)}, 1)`);
    }
  }
  executeD1Sql(`INSERT OR REPLACE INTO contest_parties (contest_id, party_id, is_active) VALUES ${cpValues.join(', ')};`);

  // Users
  const userValues = users.map((u) => `(${escapeSql(u.id)}, ${escapeSql(u.loginId)}, ${escapeSql(u.fullName)}, 'active', 0, ${u.canProvisionUsers})`).join(', ');
  executeD1Sql(`INSERT OR REPLACE INTO users (id, login_id, full_name, account_status, must_change_password, can_provision_users) VALUES ${userValues};`);

  // Assignments
  const assignValues = assignments.map((a) => `(${escapeSql(a.id)}, ${escapeSql(a.userId)}, ${escapeSql(a.role)}, ${escapeSql(a.electionId)}, ${escapeSql(a.stateCode)}, ${escapeSql(a.lgaCode)}, ${escapeSql(a.wardCode)}, ${escapeSql(a.pollingUnitCode)}, 1)`).join(', ');
  executeD1Sql(`INSERT OR REPLACE INTO user_assignments (id, user_id, role, election_id, state_code, lga_code, ward_code, polling_unit_code, is_active) VALUES ${assignValues};`);

  // Credentials (PBKDF2 hashes)
  for (const cred of credentials) {
    const { hashHex, saltHex, iterations } = await hashPassword(cred.password);
    executeD1Sql(`
      INSERT OR REPLACE INTO user_credentials (user_id, password_hash, password_salt, algorithm, iterations, updated_at)
      VALUES (${escapeSql(cred.userId)}, ${escapeSql(hashHex)}, ${escapeSql(saltHex)}, 'PBKDF2-SHA256', ${iterations}, datetime('now'));
    `);
  }
  console.log('  ✓ Reference administrative hierarchy and credentials committed.');

  // 5. Seed Polling Units (176,846 records)
  console.log(`\n[5/5] Ingesting National Polling Units (${pollingUnits.length} total)...`);
  
  // Check restart offset
  let existingCount = 0;
  try {
    const countRes = executeD1Sql('SELECT COUNT(*) as count FROM polling_units;');
    existingCount = Number(countRes[0]?.count || 0);
  } catch (_) {
    existingCount = 0;
  }

  let startIndex = 0;
  if (existingCount > 0 && existingCount < pollingUnits.length) {
    startIndex = existingCount;
    console.log(`  ⚡ Resuming ingestion from index ${startIndex} (${existingCount} already present)...`);
  } else if (existingCount === pollingUnits.length) {
    console.log(`  ✓ All ${pollingUnits.length} Polling Units already present in database! Skipping ingestion.`);
    startIndex = pollingUnits.length;
  }

  const ROWS_PER_STMT = 100;
  const STMTS_PER_BATCH = 10;
  const CHUNK_SIZE = ROWS_PER_STMT * STMTS_PER_BATCH; // 1,000 polling units per HTTP payload

  for (let i = startIndex; i < pollingUnits.length; i += CHUNK_SIZE) {
    const batchPUs = pollingUnits.slice(i, i + CHUNK_SIZE);
    const batchStatements = [];

    for (let j = 0; j < batchPUs.length; j += ROWS_PER_STMT) {
      const stmtSlice = batchPUs.slice(j, j + ROWS_PER_STMT);
      const values = stmtSlice
        .map(
          (p) =>
            `(${escapeSql(p.code)}, ${escapeSql(p.stateCode)}, ${escapeSql(p.lgaCode)}, ${escapeSql(p.wardCode)}, ${escapeSql(p.name)}, ${escapeSql(p.delimitationCode)}, ${escapeSql(p.locationDescription)}, ${escapeSql(p.latitude)}, ${escapeSql(p.longitude)}, ${p.isActive})`
        )
        .join(', ');
      batchStatements.push(
        `INSERT OR REPLACE INTO polling_units (code, state_code, lga_code, ward_code, name, delimitation_code, location_description, latitude, longitude, is_active) VALUES ${values};`
      );
    }

    const sqlPayload = batchStatements.join('\n');
    executeD1Sql(sqlPayload);

    const currentCount = Math.min(pollingUnits.length, i + CHUNK_SIZE);
    const pct = ((currentCount / pollingUnits.length) * 100).toFixed(1);
    const elapsedSec = Math.round((Date.now() - startTime) / 1000);
    const rate = Math.round((currentCount - startIndex) / Math.max(1, elapsedSec));
    console.log(`  ... [Polling Units] ${currentCount.toLocaleString()} / ${pollingUnits.length.toLocaleString()} (${pct}%) — ${rate} rows/sec — Elapsed: ${elapsedSec}s`);
  }

  // 6. Final Comprehensive Verification Queries
  console.log('\n================================================================================');
  console.log(' FINAL REMOTE STAGING VERIFICATION AUDIT');
  console.log('================================================================================');

  const vStates = executeD1Sql('SELECT count(*) as c FROM states;')[0]?.c;
  const vLgas = executeD1Sql('SELECT count(*) as c FROM lgas;')[0]?.c;
  const vWards = executeD1Sql('SELECT count(*) as c FROM wards;')[0]?.c;
  const vPus = executeD1Sql('SELECT count(*) as c FROM polling_units;')[0]?.c;
  const vGeoPus = executeD1Sql('SELECT count(*) as c FROM polling_units WHERE latitude IS NOT NULL;')[0]?.c;
  const vNullPus = executeD1Sql('SELECT count(*) as c FROM polling_units WHERE latitude IS NULL;')[0]?.c;
  const vUsers = executeD1Sql('SELECT count(*) as c FROM users;')[0]?.c;
  const vCreds = executeD1Sql('SELECT count(*) as c FROM user_credentials;')[0]?.c;
  const vAssigns = executeD1Sql('SELECT count(*) as c FROM user_assignments;')[0]?.c;
  const vParties = executeD1Sql('SELECT count(*) as c FROM parties;')[0]?.c;
  const vElections = executeD1Sql('SELECT count(*) as c FROM elections;')[0]?.c;
  const vContests = executeD1Sql('SELECT count(*) as c FROM contests;')[0]?.c;

  console.log(`States:                 ${vStates} (Expected: 37)`);
  console.log(`LGAs:                   ${vLgas} (Expected: 774)`);
  console.log(`Wards:                  ${vWards} (Expected: 8,809)`);
  console.log(`Polling Units:          ${vPus} (Expected: 176,846)`);
  console.log(`PU with Coordinates:    ${vGeoPus} (Expected: 163,171)`);
  console.log(`PU without Coordinates: ${vNullPus} (Expected: 13,675)`);
  console.log(`Political Parties:      ${vParties} (Expected: 18)`);
  console.log(`Canonical Users:        ${vUsers} (Expected: 6)`);
  console.log(`User Credentials:       ${vCreds} (Expected: 6)`);
  console.log(`User Assignments:       ${vAssigns} (Expected: 6)`);
  console.log(`Elections:              ${vElections} (Expected: 1)`);
  console.log(`Contests:               ${vContests} (Expected: 3)`);

  const totalTime = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`\n✅ Remote staging D1 database ingestion complete in ${totalTime}s!`);
}

main().catch((err) => {
  console.error('[Ingestion Error]:', err);
  process.exit(1);
});
