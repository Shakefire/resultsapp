// backend/scripts/seed.ts
// Idempotent Seeding Script for Smart Electoral Results V2
// Supports both --local (SQLite file via better-sqlite3) and --remote (Cloudflare D1 via cf d1 query)

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isRemote = process.argv.includes('--remote');
const DB_ID = 'ef9179fa-7c3c-4509-94a5-ea8ddd5428c9';
const ACCOUNT_ID = '47716e9c26df83f7d7669ff79d09608e';

// Load data files
const dataDir = path.resolve(__dirname, 'data');
const states = JSON.parse(fs.readFileSync(path.join(dataDir, 'states.json'), 'utf8'));
const lgas = JSON.parse(fs.readFileSync(path.join(dataDir, 'lgas.json'), 'utf8'));
const wards = JSON.parse(fs.readFileSync(path.join(dataDir, 'wards.json'), 'utf8'));
const pollingUnits = JSON.parse(fs.readFileSync(path.join(dataDir, 'polling_units.json'), 'utf8'));
const parties = JSON.parse(fs.readFileSync(path.join(dataDir, 'parties.json'), 'utf8'));

// Canonical reference users
const users = [
  {
    id: 'user-super-admin-01',
    phoneNumber: '+2348000000001',
    email: 'superadmin@electoral.gov.ng',
    fullName: 'System Super Administrator',
    nationalIdNumber: 'NIN1000000001',
    isSuspended: 0,
  },
  {
    id: 'user-state-admin-la',
    phoneNumber: '+2348000000002',
    email: 'stateadmin.lagos@electoral.gov.ng',
    fullName: 'Lagos State Resident Electoral Admin',
    nationalIdNumber: 'NIN1000000002',
    isSuspended: 0,
  },
  {
    id: 'user-state-admin-fc',
    phoneNumber: '+2348000000003',
    email: 'stateadmin.fct@electoral.gov.ng',
    fullName: 'FCT Resident Electoral Admin',
    nationalIdNumber: 'NIN1000000003',
    isSuspended: 0,
  },
  {
    id: 'user-lga-admin-amac',
    phoneNumber: '+2348000000004',
    email: 'lgaadmin.amac@electoral.gov.ng',
    fullName: 'AMAC Electoral Officer Admin',
    nationalIdNumber: 'NIN1000000004',
    isSuspended: 0,
  },
  {
    id: 'user-ward-supervisor-01',
    phoneNumber: '+2348000000005',
    email: 'wardsupervisor.w01@electoral.gov.ng',
    fullName: 'Ward Supervisory Presiding Officer 01',
    nationalIdNumber: 'NIN1000000005',
    isSuspended: 0,
  },
  {
    id: 'user-po-officer-01',
    phoneNumber: '+2348000000006',
    email: 'officer.pu001@electoral.gov.ng',
    fullName: 'Presiding Officer 001',
    nationalIdNumber: 'NIN1000000006',
    isSuspended: 0,
  },
];

// Sample Election & Contests
const elections = [
  {
    id: 'election-2027-general',
    title: '2027 Nigeria General Elections',
    electionDate: '2027-02-27',
    status: 'ACTIVE',
  },
];

const contests = [
  {
    id: 'contest-presidential-2027',
    electionId: 'election-2027-general',
    contestType: 'PRESIDENTIAL',
    title: 'President of the Federal Republic of Nigeria',
    geographicScope: 'NATIONAL',
  },
  {
    id: 'contest-gov-lagos-2027',
    electionId: 'election-2027-general',
    contestType: 'GOVERNORSHIP',
    title: 'Governor of Lagos State',
    geographicScope: 'STATE',
    stateCode: 'LA',
  },
  {
    id: 'contest-senate-fct-2027',
    electionId: 'election-2027-general',
    contestType: 'SENATORIAL',
    title: 'Senator for Federal Capital Territory',
    geographicScope: 'STATE',
    stateCode: 'FC',
  },
];

// User Assignments
const assignments = [
  {
    id: 'assign-super-admin-01',
    userId: 'user-super-admin-01',
    electionId: 'election-2027-general',
    canonicalRole: 'SUPER_ADMIN',
    assignedScopeLevel: 'NATIONAL',
  },
  {
    id: 'assign-state-admin-la',
    userId: 'user-state-admin-la',
    electionId: 'election-2027-general',
    canonicalRole: 'STATE_ADMIN',
    assignedScopeLevel: 'STATE',
    stateCode: 'LA',
  },
  {
    id: 'assign-state-admin-fc',
    userId: 'user-state-admin-fc',
    electionId: 'election-2027-general',
    canonicalRole: 'STATE_ADMIN',
    assignedScopeLevel: 'STATE',
    stateCode: 'FC',
  },
  {
    id: 'assign-lga-admin-amac',
    userId: 'user-lga-admin-amac',
    electionId: 'election-2027-general',
    canonicalRole: 'LGA_ADMIN',
    assignedScopeLevel: 'LGA',
    stateCode: 'FC',
    lgaCode: '06',
  },
  {
    id: 'assign-ward-supervisor-01',
    userId: 'user-ward-supervisor-01',
    electionId: 'election-2027-general',
    canonicalRole: 'WARD_SUPERVISOR',
    assignedScopeLevel: 'WARD',
    stateCode: 'FC',
    lgaCode: '06',
    wardCode: '01',
  },
  {
    id: 'assign-po-officer-01',
    userId: 'user-po-officer-01',
    electionId: 'election-2027-general',
    canonicalRole: 'ELECTION_OFFICER',
    assignedScopeLevel: 'POLLING_UNIT',
    stateCode: 'FC',
    lgaCode: '06',
    wardCode: '01',
    pollingUnitCode: '001',
  },
];

console.log(`Starting ${isRemote ? 'REMOTE' : 'LOCAL'} database seeding...`);
console.log(`Payload summary:`);
console.log(`- States: ${states.length}`);
console.log(`- LGAs: ${lgas.length}`);
console.log(`- Wards: ${wards.length}`);
console.log(`- Polling Units: ${pollingUnits.length}`);
console.log(`- Parties: ${parties.length}`);
console.log(`- Users: ${users.length}`);
console.log(`- Assignments: ${assignments.length}`);
console.log(`- Elections: ${elections.length}`);
console.log(`- Contests: ${contests.length}`);

// Generate SQL statements
function escapeSql(val: any): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return String(val);
  return `'${String(val).replace(/'/g, "''")}'`;
}

function buildSqlStatements(): string[] {
  const statements: string[] = [];

  // 1. States
  for (const s of states) {
    statements.push(
      `INSERT OR REPLACE INTO states (code, name, is_active) VALUES (${escapeSql(s.code)}, ${escapeSql(s.name)}, ${s.isActive});`
    );
  }

  // 2. LGAs
  for (const l of lgas) {
    statements.push(
      `INSERT OR REPLACE INTO lgas (code, state_code, name, is_active) VALUES (${escapeSql(l.code)}, ${escapeSql(l.stateCode)}, ${escapeSql(l.name)}, ${l.isActive});`
    );
  }

  // 3. Wards
  for (const w of wards) {
    statements.push(
      `INSERT OR REPLACE INTO wards (code, state_code, lga_code, name, is_active) VALUES (${escapeSql(w.code)}, ${escapeSql(w.stateCode)}, ${escapeSql(w.lgaCode)}, ${escapeSql(w.name)}, ${w.isActive});`
    );
  }

  // 4. Polling Units
  for (const p of pollingUnits) {
    statements.push(
      `INSERT OR REPLACE INTO polling_units (code, state_code, lga_code, ward_code, name, delimitation_code, location_description, latitude, longitude, is_active) VALUES (${escapeSql(p.code)}, ${escapeSql(p.stateCode)}, ${escapeSql(p.lgaCode)}, ${escapeSql(p.wardCode)}, ${escapeSql(p.name)}, ${escapeSql(p.delimitationCode)}, ${escapeSql(p.locationDescription)}, ${escapeSql(p.latitude)}, ${escapeSql(p.longitude)}, ${p.isActive});`
    );
  }

  // 5. Parties
  for (const pt of parties) {
    statements.push(
      `INSERT OR REPLACE INTO parties (code, name, is_active) VALUES (${escapeSql(pt.code)}, ${escapeSql(pt.name)}, 1);`
    );
  }

  // 6. Users
  for (const u of users) {
    statements.push(
      `INSERT OR REPLACE INTO users (id, phone_number, email, full_name, national_id_number, is_suspended) VALUES (${escapeSql(u.id)}, ${escapeSql(u.phoneNumber)}, ${escapeSql(u.email)}, ${escapeSql(u.fullName)}, ${escapeSql(u.nationalIdNumber)}, ${u.isSuspended});`
    );
  }

  // 7. Elections
  for (const el of elections) {
    statements.push(
      `INSERT OR REPLACE INTO elections (id, title, election_date, status) VALUES (${escapeSql(el.id)}, ${escapeSql(el.title)}, ${escapeSql(el.electionDate)}, ${escapeSql(el.status)});`
    );
  }

  // 8. Contests
  for (const ct of contests) {
    statements.push(
      `INSERT OR REPLACE INTO contests (id, election_id, contest_type, title, geographic_scope, state_code) VALUES (${escapeSql(ct.id)}, ${escapeSql(ct.electionId)}, ${escapeSql(ct.contestType)}, ${escapeSql(ct.title)}, ${escapeSql(ct.geographicScope)}, ${escapeSql(ct.stateCode)});`
    );
  }

  // 9. Contest Parties (All 18 parties in contests)
  for (const ct of contests) {
    for (const pt of parties) {
      statements.push(
        `INSERT OR REPLACE INTO contest_parties (contest_id, party_code, candidate_name) VALUES (${escapeSql(ct.id)}, ${escapeSql(pt.code)}, ${escapeSql(`Candidate ${pt.code} (${ct.title})`)});`
      );
    }
  }

  // 10. Assignments
  for (const a of assignments) {
    statements.push(
      `INSERT OR REPLACE INTO user_assignments (id, user_id, election_id, canonical_role, assigned_scope_level, state_code, lga_code, ward_code, polling_unit_code) VALUES (${escapeSql(a.id)}, ${escapeSql(a.userId)}, ${escapeSql(a.electionId)}, ${escapeSql(a.canonicalRole)}, ${escapeSql(a.assignedScopeLevel)}, ${escapeSql(a.stateCode)}, ${escapeSql(a.lgaCode)}, ${escapeSql(a.wardCode)}, ${escapeSql(a.pollingUnitCode)});`
    );
  }

  return statements;
}

if (!isRemote) {
  // Local seeding via better-sqlite3
  const stateDir = path.resolve(__dirname, '../.wrangler/state/v3/d1/miniflare-D1DatabaseObject');
  if (!fs.existsSync(stateDir)) {
    fs.mkdirSync(stateDir, { recursive: true });
  }

  let sqliteFile = fs.readdirSync(stateDir).find((f) => f.endsWith('.sqlite'));
  if (!sqliteFile) {
    // If no local sqlite file exists yet, create one
    sqliteFile = 'db.sqlite';
  }
  const dbPath = path.join(stateDir, sqliteFile);
  console.log(`Connecting to local SQLite database: ${dbPath}`);

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = OFF'); // Temporarily off during batch seed

  const stmts = buildSqlStatements();
  console.log(`Executing ${stmts.length} statements in a single transaction...`);

  const runAll = db.transaction((statements: string[]) => {
    for (const sql of statements) {
      db.prepare(sql).run();
    }
  });

  const start = performance.now();
  runAll(stmts);
  const elapsed = Math.round(performance.now() - start);

  db.pragma('foreign_keys = ON');

  // Verify counts
  const stateCount = db.prepare('SELECT COUNT(*) as count FROM states').get() as { count: number };
  const lgaCount = db.prepare('SELECT COUNT(*) as count FROM lgas').get() as { count: number };
  const wardCount = db.prepare('SELECT COUNT(*) as count FROM wards').get() as { count: number };
  const puCount = db.prepare('SELECT COUNT(*) as count FROM polling_units').get() as { count: number };
  const partyCount = db.prepare('SELECT COUNT(*) as count FROM parties').get() as { count: number };
  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };

  console.log(`✅ Local seeding completed in ${elapsed}ms:`);
  console.log(`   States: ${stateCount.count}`);
  console.log(`   LGAs: ${lgaCount.count}`);
  console.log(`   Wards: ${wardCount.count}`);
  console.log(`   Polling Units: ${puCount.count}`);
  console.log(`   Parties: ${partyCount.count}`);
  console.log(`   Users: ${userCount.count}`);
  db.close();
} else {
  // Remote seeding via cf d1
  const stmts = buildSqlStatements();
  console.log(`Preparing ${stmts.length} statements for remote D1 execution...`);

  // Batch statements into chunks of 150 statements per execution to stay within HTTP payload limits
  const CHUNK_SIZE = 150;
  const chunks: string[][] = [];
  for (let i = 0; i < stmts.length; i += CHUNK_SIZE) {
    chunks.push(stmts.slice(i, i + CHUNK_SIZE));
  }

  console.log(`Executing ${chunks.length} batches against remote D1 (${DB_ID})...`);
  process.env.CLOUDFLARE_ACCOUNT_ID = ACCOUNT_ID;

  for (let c = 0; c < chunks.length; c++) {
    const batchSql = chunks[c].join('\n');
    const tempFile = path.resolve(__dirname, `temp_batch_${c}.sql`);
    fs.writeFileSync(tempFile, batchSql, 'utf8');

    try {
      // Use cf d1 raw with the batch SQL
      execSync(`cf d1 raw ${DB_ID} --sql "${batchSql.replace(/"/g, '\\"').replace(/\n/g, ' ')}"`, {
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      console.log(`[Batch ${c + 1}/${chunks.length}] OK (${chunks[c].length} statements)`);
    } catch (err: any) {
      console.error(`Error on batch ${c + 1}:`, err.stderr || err.message);
      process.exit(1);
    } finally {
      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);
    }
  }

  console.log('✅ Remote seeding completed successfully!');
}
