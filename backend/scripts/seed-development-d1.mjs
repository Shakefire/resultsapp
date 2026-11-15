// backend/scripts/seed-development-d1.mjs
// Native Direct Seeding of Development D1 Database using Node 24 native SQLite
// Ingests 37 States, 774 LGAs, 8,809 Wards, 176,846 Polling Units
// Reconciles AMAC user assignments to '06' and verifies referential integrity

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const normDir = path.resolve(rootDir, 'data/geography/normalized');
const d1Dir = path.resolve(rootDir, '.wrangler/state/v3/d1/miniflare-D1DatabaseObject');

// Find local D1 database file
const sqliteFiles = fs.readdirSync(d1Dir).filter(f => f.endsWith('.sqlite'));
if (sqliteFiles.length === 0) {
  throw new Error(`No local D1 sqlite database found in ${d1Dir}`);
}
const dbPath = path.join(d1Dir, sqliteFiles[0]);
console.log(`Connecting to development D1 database: ${dbPath}`);

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA foreign_keys = ON;');

console.log('Loading normalized geography datasets from disk...');
const states = JSON.parse(fs.readFileSync(path.join(normDir, 'states.json'), 'utf8'));
const lgas = JSON.parse(fs.readFileSync(path.join(normDir, 'lgas.json'), 'utf8'));
const wards = JSON.parse(fs.readFileSync(path.join(normDir, 'wards.json'), 'utf8'));
const pollingUnits = JSON.parse(fs.readFileSync(path.join(normDir, 'polling_units.json'), 'utf8'));

console.log(`Ingesting into development D1:`);
console.log(`- ${states.length} States`);
console.log(`- ${lgas.length} LGAs`);
console.log(`- ${wards.length} Wards`);
console.log(`- ${pollingUnits.length} Polling Units`);

const startTime = performance.now();

// Begin transaction
db.exec('PRAGMA defer_foreign_keys = ON;');
db.exec('BEGIN TRANSACTION;');

try {
  // 1. Clear old synthetic hierarchy
  db.exec('DELETE FROM polling_units;');
  db.exec('DELETE FROM wards;');
  db.exec('DELETE FROM lgas;');

  // 2. Insert States
  const insertState = db.prepare(`
    INSERT INTO states (code, name, is_active)
    VALUES (?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET name = excluded.name, is_active = excluded.is_active;
  `);
  for (const s of states) {
    insertState.run(s.code, s.name, s.isActive);
  }

  // 3. Insert LGAs
  const insertLga = db.prepare(`
    INSERT INTO lgas (code, state_code, name, is_active)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(state_code, code) DO UPDATE SET name = excluded.name, is_active = excluded.is_active;
  `);
  for (const l of lgas) {
    insertLga.run(l.code, l.stateCode, l.name, l.isActive);
  }

  // 4. Insert Wards
  const insertWard = db.prepare(`
    INSERT INTO wards (code, state_code, lga_code, name, is_active)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(state_code, lga_code, code) DO UPDATE SET name = excluded.name, is_active = excluded.is_active;
  `);
  for (const w of wards) {
    insertWard.run(w.code, w.stateCode, w.lgaCode, w.name, w.isActive);
  }

  // 5. Insert Polling Units
  const insertPu = db.prepare(`
    INSERT INTO polling_units (code, state_code, lga_code, ward_code, name, delimitation_code, location_description, latitude, longitude, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(state_code, lga_code, ward_code, code) DO UPDATE SET
      name = excluded.name,
      delimitation_code = excluded.delimitation_code,
      location_description = excluded.location_description,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      is_active = excluded.is_active;
  `);
  for (const p of pollingUnits) {
    insertPu.run(
      p.code,
      p.stateCode,
      p.lgaCode,
      p.wardCode,
      p.name,
      p.delimitationCode,
      p.locationDescription || null,
      p.latitude !== null ? p.latitude : null,
      p.longitude !== null ? p.longitude : null,
      p.isActive
    );
  }

  // 6. Reconcile AMAC user assignments to official code '06'
  try {
    db.exec(`
      UPDATE user_assignments
      SET lga_code = '06'
      WHERE lga_code = 'ABUJAMUNICIPAL02';
    `);
    console.log('Reconciled AMAC user assignments from ABUJAMUNICIPAL02 to 06.');
  } catch (err) {
    console.log('Note on user assignments:', err.message);
  }

  db.exec('COMMIT;');
  const elapsed = Math.round(performance.now() - startTime);
  console.log(`\nTransaction successfully committed in ${elapsed}ms (${(elapsed / 1000).toFixed(2)}s)!`);
} catch (err) {
  db.exec('ROLLBACK;');
  console.error('Fatal error during seed transaction. Rolled back:', err);
  db.close();
  process.exit(1);
}

// 7. Verify foreign keys
const fkViolations = db.prepare('PRAGMA foreign_key_check;').all();
console.log(`Foreign key violations: ${fkViolations.length}`);
if (fkViolations.length > 0) {
  console.error('Foreign key violation sample:', fkViolations.slice(0, 5));
  db.close();
  process.exit(1);
}

// 8. Query final record counts directly from D1
const counts = {
  states: db.prepare('SELECT count(*) as c FROM states;').get().c,
  lgas: db.prepare('SELECT count(*) as c FROM lgas;').get().c,
  wards: db.prepare('SELECT count(*) as c FROM wards;').get().c,
  pollingUnits: db.prepare('SELECT count(*) as c FROM polling_units;').get().c,
  geocodedPus: db.prepare('SELECT count(*) as c FROM polling_units WHERE latitude IS NOT NULL;').get().c,
  parties: db.prepare('SELECT count(*) as c FROM parties;').get().c,
  users: db.prepare('SELECT count(*) as c FROM users;').get().c,
  userAssignments: db.prepare('SELECT count(*) as c FROM user_assignments;').get().c,
  elections: db.prepare('SELECT count(*) as c FROM elections;').get().c,
  contests: db.prepare('SELECT count(*) as c FROM contests;').get().c
};

console.log('\n--- Final Verified Counts in Development D1 ---');
console.table(counts);

// 9. Query sample records across states
console.log('\nSample LGA and Polling Units Query (FCT AMAC):');
const sampleAmac = db.prepare(`
  SELECT p.delimitation_code, p.name, p.latitude, p.longitude, w.name as ward_name, l.name as lga_name, s.name as state_name
  FROM polling_units p
  JOIN wards w ON p.state_code = w.state_code AND p.lga_code = w.lga_code AND p.ward_code = w.code
  JOIN lgas l ON p.state_code = l.state_code AND p.lga_code = l.code
  JOIN states s ON p.state_code = s.code
  WHERE p.state_code = 'FC' AND p.lga_code = '06'
  LIMIT 3;
`).all();
console.table(sampleAmac);

console.log('\nSample LGA and Polling Units Query (Lagos Agege):');
const sampleAgege = db.prepare(`
  SELECT p.delimitation_code, p.name, p.latitude, p.longitude, w.name as ward_name, l.name as lga_name
  FROM polling_units p
  JOIN wards w ON p.state_code = w.state_code AND p.lga_code = w.lga_code AND p.ward_code = w.code
  JOIN lgas l ON p.state_code = l.state_code AND p.lga_code = l.code
  WHERE p.state_code = 'LA' AND p.lga_code = '01'
  LIMIT 3;
`).all();
console.table(sampleAgege);

db.close();
console.log('\nDevelopment D1 database verified 100% operational with nationwide geography!');
