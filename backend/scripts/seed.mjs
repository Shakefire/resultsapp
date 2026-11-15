// backend/scripts/seed.mjs
// Authoritative Nigerian Electoral Geography & Reference Data Seeder
// Supports both --local (Wrangler local D1) and --remote (Cloudflare D1 via cf d1 query)

import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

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
    loginId: 'admin.super',
    fullName: 'System Super Administrator',
    canProvisionUsers: 1,
  },
  {
    id: 'user-state-admin-la',
    loginId: 'admin.state.lagos',
    fullName: 'Lagos State Resident Electoral Admin',
    canProvisionUsers: 1,
  },
  {
    id: 'user-state-admin-fc',
    loginId: 'admin.state.fct',
    fullName: 'FCT Resident Electoral Admin',
    canProvisionUsers: 1,
  },
  {
    id: 'user-lga-admin-amac',
    loginId: 'admin.lga.amac',
    fullName: 'AMAC Electoral Officer Admin',
    canProvisionUsers: 1,
  },
  {
    id: 'user-ward-supervisor-01',
    loginId: 'supervisor.ward.01',
    fullName: 'Ward Supervisory Presiding Officer 01',
    canProvisionUsers: 0,
  },
  {
    id: 'user-po-officer-01',
    loginId: 'po.amac.pu001',
    fullName: 'Presiding Officer 001',
    canProvisionUsers: 0,
  },
];

// Sample Election & Contests
const elections = [
  {
    id: 'ELEC-GEN-2027',
    code: 'GEN-2027',
    name: '2027 Nigeria General Elections',
    status: 'open',
  },
];

const contests = [
  {
    id: 'CONT-PRES-2027',
    electionId: 'ELEC-GEN-2027',
    code: 'PRES-2027',
    name: 'President of the Federal Republic of Nigeria',
    contestType: 'presidential',
    geographicScope: 'national',
    stateCode: null,
  },
  {
    id: 'CONT-GOV-LA-2027',
    electionId: 'ELEC-GEN-2027',
    code: 'GOV-LA-2027',
    name: 'Governor of Lagos State',
    contestType: 'gubernatorial',
    geographicScope: 'state',
    stateCode: 'LA',
  },
  {
    id: 'CONT-SEN-FC-2027',
    electionId: 'ELEC-GEN-2027',
    code: 'SEN-FC-2027',
    name: 'Senator for Federal Capital Territory',
    contestType: 'senatorial',
    geographicScope: 'state',
    stateCode: 'FC',
  },
];

// User Assignments
const assignments = [
  {
    id: 'assign-super-admin-01',
    userId: 'user-super-admin-01',
    electionId: 'ELEC-GEN-2027',
    role: 'SUPER_ADMIN',
    stateCode: null,
    lgaCode: null,
    wardCode: null,
    pollingUnitCode: null,
  },
  {
    id: 'assign-state-admin-la',
    userId: 'user-state-admin-la',
    electionId: 'ELEC-GEN-2027',
    role: 'STATE_ADMIN',
    stateCode: 'LA',
    lgaCode: null,
    wardCode: null,
    pollingUnitCode: null,
  },
  {
    id: 'assign-state-admin-fc',
    userId: 'user-state-admin-fc',
    electionId: 'ELEC-GEN-2027',
    role: 'STATE_ADMIN',
    stateCode: 'FC',
    lgaCode: null,
    wardCode: null,
    pollingUnitCode: null,
  },
  {
    id: 'assign-lga-admin-amac',
    userId: 'user-lga-admin-amac',
    electionId: 'ELEC-GEN-2027',
    role: 'LGA_ADMIN',
    stateCode: 'FC',
    lgaCode: '06',
    wardCode: null,
    pollingUnitCode: null,
  },
  {
    id: 'assign-ward-supervisor-01',
    userId: 'user-ward-supervisor-01',
    electionId: 'ELEC-GEN-2027',
    role: 'WARD_SUPERVISOR',
    stateCode: 'FC',
    lgaCode: '06',
    wardCode: '01',
    pollingUnitCode: null,
  },
  {
    id: 'assign-po-officer-01',
    userId: 'user-po-officer-01',
    electionId: 'ELEC-GEN-2027',
    role: 'ELECTION_OFFICER',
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

function escapeSql(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return String(val);
  return `'${String(val).replace(/'/g, "''")}'`;
}

function buildSqlStatements() {
  const statements = [];

  // 0. Clean old synthetic geography hierarchy to ensure referential purity
  statements.push('DELETE FROM polling_units;');
  statements.push('DELETE FROM wards;');
  statements.push('DELETE FROM lgas;');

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
  parties.forEach((pt, idx) => {
    statements.push(
      `INSERT OR REPLACE INTO parties (id, code, name, is_active, display_order) VALUES (${escapeSql(`party-${pt.code.toLowerCase()}`)}, ${escapeSql(pt.code)}, ${escapeSql(pt.name)}, 1, ${idx + 1});`
    );
  });

  // 6. Users
  for (const u of users) {
    statements.push(
      `INSERT OR REPLACE INTO users (id, login_id, full_name, account_status, must_change_password, can_provision_users) VALUES (${escapeSql(u.id)}, ${escapeSql(u.loginId)}, ${escapeSql(u.fullName)}, 'active', 0, ${u.canProvisionUsers});`
    );
  }

  // 7. Elections
  for (const el of elections) {
    statements.push(
      `INSERT OR REPLACE INTO elections (id, code, name, status) VALUES (${escapeSql(el.id)}, ${escapeSql(el.code)}, ${escapeSql(el.name)}, ${escapeSql(el.status)});`
    );
  }

  // 8. Contests
  for (const ct of contests) {
    statements.push(
      `INSERT OR REPLACE INTO contests (id, election_id, code, name, contest_type, geographic_scope, state_code, status) VALUES (${escapeSql(ct.id)}, ${escapeSql(ct.electionId)}, ${escapeSql(ct.code)}, ${escapeSql(ct.name)}, ${escapeSql(ct.contestType)}, ${escapeSql(ct.geographicScope)}, ${escapeSql(ct.stateCode)}, 'open');`
    );
  }

  // 9. Contest Parties (All 18 parties in contests)
  for (const ct of contests) {
    for (const pt of parties) {
      statements.push(
        `INSERT OR REPLACE INTO contest_parties (contest_id, party_id, is_active) VALUES (${escapeSql(ct.id)}, ${escapeSql(`party-${pt.code.toLowerCase()}`)}, 1);`
      );
    }
  }

  // 10. Assignments
  for (const a of assignments) {
    statements.push(
      `INSERT OR REPLACE INTO user_assignments (id, user_id, role, election_id, state_code, lga_code, ward_code, polling_unit_code, is_active) VALUES (${escapeSql(a.id)}, ${escapeSql(a.userId)}, ${escapeSql(a.role)}, ${escapeSql(a.electionId)}, ${escapeSql(a.stateCode)}, ${escapeSql(a.lgaCode)}, ${escapeSql(a.wardCode)}, ${escapeSql(a.pollingUnitCode)}, 1);`
    );
  }

  return statements;
}

const stmts = buildSqlStatements();
const fullScript = ['PRAGMA defer_foreign_keys = ON;', 'BEGIN TRANSACTION;', ...stmts, 'COMMIT;'].join('\n');
const seedSqlFile = path.resolve(__dirname, '../drizzle/seed.sql');
fs.writeFileSync(seedSqlFile, fullScript, 'utf8');
console.log(`Generated ${stmts.length} SQL statements wrapped in transaction into ${seedSqlFile}`);

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function run() {
  if (!isRemote) {
    console.log('Executing seed against LOCAL D1 database in safe batches...');
    const start = performance.now();
    const wranglerPath = path.resolve(__dirname, '../node_modules/wrangler/bin/wrangler.js');
    const LOCAL_CHUNK_SIZE = 1000;
    const localChunks = [];
    for (let i = 0; i < stmts.length; i += LOCAL_CHUNK_SIZE) {
      localChunks.push(stmts.slice(i, i + LOCAL_CHUNK_SIZE));
    }

    console.log(`Executing ${localChunks.length} local chunks (max ${LOCAL_CHUNK_SIZE} statements each)...`);
    const tempDir = path.resolve(__dirname, '../drizzle');

    for (let c = 0; c < localChunks.length; c++) {
      const chunkSql = [
        'PRAGMA defer_foreign_keys = ON;',
        'BEGIN TRANSACTION;',
        ...localChunks[c],
        'COMMIT;'
      ].join('\n');

      const tempFile = path.resolve(tempDir, `temp_local_batch.sql`);
      fs.writeFileSync(tempFile, chunkSql, 'utf8');

      execSync(`node "${wranglerPath}" d1 execute electoral-results-v2 --local --file=drizzle/temp_local_batch.sql`, {
        cwd: path.resolve(__dirname, '..'),
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
      });

      if (fs.existsSync(tempFile)) fs.unlinkSync(tempFile);

      if ((c + 1) % 20 === 0 || c === localChunks.length - 1) {
        console.log(`[Local Progress] Batch ${c + 1}/${localChunks.length} committed (${Math.round(((c + 1) / localChunks.length) * 100)}%)`);
      }
    }

    const elapsed = Math.round(performance.now() - start);
    console.log(`✅ Local seeding executed successfully in ${elapsed}ms (${(elapsed / 1000).toFixed(1)}s)!`);
  } else {
    console.log(`Executing seed against REMOTE D1 database (${DB_ID})...`);
    process.env.CLOUDFLARE_ACCOUNT_ID = ACCOUNT_ID;

    // Use body payload files to avoid CLI character and escaping limits
    const CHUNK_SIZE = 100;
    const chunks = [];
    for (let i = 0; i < stmts.length; i += CHUNK_SIZE) {
      chunks.push(stmts.slice(i, i + CHUNK_SIZE));
    }

    console.log(`Executing ${chunks.length} batches against remote D1 via body payloads...`);
    const rootDir = path.resolve(__dirname, '../../');

    for (let c = 0; c < chunks.length; c++) {
      const batchSql = chunks[c].join('\n');
      const tempJson = path.resolve(rootDir, `temp_seed_batch_${c}.json`);
      fs.writeFileSync(tempJson, JSON.stringify({ sql: batchSql }), 'utf8');

      let success = false;
      let lastErr = null;

      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          execSync(`cf d1 query ${DB_ID} --body @${path.basename(tempJson)}`, {
            cwd: rootDir,
            encoding: 'utf8',
            stdio: ['pipe', 'pipe', 'pipe'],
          });
          success = true;
          break;
        } catch (err) {
          lastErr = err;
          await sleep(500 * attempt);
        }
      }

      if (fs.existsSync(tempJson)) fs.unlinkSync(tempJson);

      if (!success) {
        console.error(`Error on batch ${c + 1} after 3 attempts:`, lastErr?.stderr || lastErr?.message);
        process.exit(1);
      }

      console.log(`[Batch ${c + 1}/${chunks.length}] OK (${chunks[c].length} statements)`);
      await sleep(200); // 200ms rate limit protection
    }

    console.log('✅ Remote seeding completed successfully!');
  }
}

run();
