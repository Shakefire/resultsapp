// backend/scripts/inspect-sources.mjs
// Inspects and audits all downloaded electoral geography sources:
// - Source A: kcemenike/find-my-polling-unit (37 state hierarchy JSONs + 37 coordinate JSONs)
// - Source C: Emeka-Onwuepe/Polling_Units_in_Nigeria (Nigeria_polling_units.csv)
// - Source E: open-admin-data/nigeria-administrative-divisions
// Generates raw-source-manifest.json with SHA-256 hashes and file sizes.

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const sourceDir = path.resolve(rootDir, 'data/geography/source');
const manifestDir = path.resolve(rootDir, 'data/geography/manifests');

if (!fs.existsSync(manifestDir)) {
  fs.mkdirSync(manifestDir, { recursive: true });
}

function getFileHashAndSize(filePath) {
  const content = fs.readFileSync(filePath);
  const hash = crypto.createHash('sha256').update(content).digest('hex');
  const stat = fs.statSync(filePath);
  return { hash, size: stat.size };
}

async function inspectSourceA() {
  console.log('=== Inspecting Source A: INEC CVR Scraped Data (kcemenike/find-my-polling-unit) ===');
  const inecDir = path.resolve(sourceDir, 'inec-cvr-mirror/repo/inec_scraped');
  if (!fs.existsSync(inecDir)) {
    throw new Error(`Source A directory not found: ${inecDir}`);
  }

  const allFiles = fs.readdirSync(inecDir);
  const stateFiles = allFiles.filter(f => f.startsWith('state_') && f.endsWith('.json') && !f.endsWith('_coords.json'));
  const coordFiles = allFiles.filter(f => f.startsWith('state_') && f.endsWith('_coords.json'));

  console.log(`Found ${stateFiles.length} state hierarchy files and ${coordFiles.length} coordinate files.`);

  const stateSummary = [];
  let totalLgas = 0;
  let totalWards = 0;
  let totalPus = 0;
  let totalCoords = 0;
  let totalNonNullCoords = 0;

  // Map to store manifest info
  const manifestFiles = [];

  for (const sf of stateFiles) {
    const sPath = path.join(inecDir, sf);
    const sMeta = getFileHashAndSize(sPath);
    manifestFiles.push({
      source: 'Source A (INEC CVR Mirror)',
      fileName: sf,
      relPath: path.relative(rootDir, sPath).replace(/\\/g, '/'),
      sha256: sMeta.hash,
      sizeBytes: sMeta.size
    });

    const data = JSON.parse(fs.readFileSync(sPath, 'utf8'));
    const stateId = data.id;
    const stateName = data.name;
    const lgas = data.lgas || [];

    let stateWards = 0;
    let statePus = 0;

    for (const lga of lgas) {
      const wards = lga.wards || [];
      stateWards += wards.length;
      for (const ward of wards) {
        statePus += (ward.pus || []).length;
      }
    }

    // Check corresponding coords file
    const coordFileName = sf.replace('.json', '_coords.json');
    const coordPath = path.join(inecDir, coordFileName);
    let coordsInState = 0;
    let nonNullCoordsInState = 0;

    if (fs.existsSync(coordPath)) {
      const cMeta = getFileHashAndSize(coordPath);
      manifestFiles.push({
        source: 'Source A (Coordinates)',
        fileName: coordFileName,
        relPath: path.relative(rootDir, coordPath).replace(/\\/g, '/'),
        sha256: cMeta.hash,
        sizeBytes: cMeta.size
      });

      const coordsData = JSON.parse(fs.readFileSync(coordPath, 'utf8'));
      const coordKeys = Object.keys(coordsData);
      coordsInState = coordKeys.length;
      for (const k of coordKeys) {
        if (coordsData[k] && coordsData[k].lat !== null && coordsData[k].lng !== null) {
          nonNullCoordsInState++;
        }
      }
    }

    stateSummary.push({
      id: stateId,
      name: stateName,
      file: sf,
      lgas: lgas.length,
      wards: stateWards,
      pus: statePus,
      coordsCount: coordsInState,
      nonNullCoords: nonNullCoordsInState
    });

    totalLgas += lgas.length;
    totalWards += stateWards;
    totalPus += statePus;
    totalCoords += coordsInState;
    totalNonNullCoords += nonNullCoordsInState;
  }

  // Sort by state ID numeric
  stateSummary.sort((a, b) => parseInt(a.id, 10) - parseInt(b.id, 10));

  console.log(`\nSource A Nationwide Totals:`);
  console.log(`- Total States/FCT: ${stateSummary.length}`);
  console.log(`- Total LGAs: ${totalLgas}`);
  console.log(`- Total Wards/RAs: ${totalWards}`);
  console.log(`- Total Polling Units: ${totalPus}`);
  console.log(`- Total PU Coordinate Entries: ${totalCoords}`);
  console.log(`- Total Non-Null Geocoded PUs: ${totalNonNullCoords} (${((totalNonNullCoords / totalPus) * 100).toFixed(2)}%)`);

  return { stateSummary, totalLgas, totalWards, totalPus, totalCoords, totalNonNullCoords, manifestFiles };
}

async function inspectSourceC() {
  console.log('\n=== Inspecting Source C: Independent PU CSV (Emeka-Onwuepe/Polling_Units_in_Nigeria) ===');
  const csvPath = path.resolve(sourceDir, 'independent-pu-csv/repo/Nigeria_polling_units.csv');
  if (!fs.existsSync(csvPath)) {
    console.log(`Source C CSV not found at ${csvPath}`);
    return null;
  }

  const meta = getFileHashAndSize(csvPath);
  console.log(`File: Nigeria_polling_units.csv (${meta.size} bytes, SHA-256: ${meta.hash})`);

  const fileStream = fs.createReadStream(csvPath);
  const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

  let header = null;
  let rowCount = 0;
  const statesSet = new Set();
  const lgasSet = new Set();
  const wardsSet = new Set();
  const pusSet = new Set();

  for await (const line of rl) {
    if (!line.trim()) continue;
    if (!header) {
      header = line.split(',');
      continue;
    }
    rowCount++;
    // Basic CSV line parsing (note: PU names may contain commas, but State, LGA, Ward are typically first columns)
    const cols = line.split(',');
    if (cols.length >= 3) {
      const state = cols[0]?.trim();
      const lga = cols[1]?.trim();
      const ward = cols[2]?.trim();
      const pu = cols[3]?.trim();
      if (state) statesSet.add(state);
      if (state && lga) lgasSet.add(`${state}__${lga}`);
      if (state && lga && ward) wardsSet.add(`${state}__${lga}__${ward}`);
      if (state && lga && ward && pu) pusSet.add(`${state}__${lga}__${ward}__${pu}`);
    }
  }

  console.log(`Source C Totals:`);
  console.log(`- Header: ${header.join(' | ')}`);
  console.log(`- Total CSV Rows: ${rowCount}`);
  console.log(`- Unique States: ${statesSet.size}`);
  console.log(`- Unique State+LGA Pairs: ${lgasSet.size}`);
  console.log(`- Unique State+LGA+Ward Pairs: ${wardsSet.size}`);
  console.log(`- Unique PUs: ${pusSet.size}`);

  return {
    meta,
    header,
    rowCount,
    statesCount: statesSet.size,
    lgasCount: lgasSet.size,
    wardsCount: wardsSet.size,
    pusCount: pusSet.size
  };
}

async function inspectSourceE() {
  console.log('\n=== Inspecting Source E: Open Admin Data (nigeria-administrative-divisions) ===');
  const adminDir = path.resolve(sourceDir, 'administrative-cross-check/repo/data');
  if (!fs.existsSync(adminDir)) {
    console.log(`Source E data directory not found at ${adminDir}`);
    return null;
  }

  const statePath = path.join(adminDir, 'all-state.json');
  const lgaPath = path.join(adminDir, 'all-lga.json');
  const wardPath = path.join(adminDir, 'all-ward.json');

  let stateCount = 0;
  let lgaCount = 0;
  let wardCount = 0;

  if (fs.existsSync(statePath)) {
    const data = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    stateCount = Array.isArray(data) ? data.length : Object.keys(data).length;
  }
  if (fs.existsSync(lgaPath)) {
    const data = JSON.parse(fs.readFileSync(lgaPath, 'utf8'));
    lgaCount = Array.isArray(data) ? data.length : Object.keys(data).length;
  }
  if (fs.existsSync(wardPath)) {
    const data = JSON.parse(fs.readFileSync(wardPath, 'utf8'));
    wardCount = Array.isArray(data) ? data.length : Object.keys(data).length;
  }

  console.log(`Source E Administrative Divisions Totals:`);
  console.log(`- States: ${stateCount}`);
  console.log(`- LGAs: ${lgaCount}`);
  console.log(`- Wards: ${wardCount}`);

  return { stateCount, lgaCount, wardCount };
}

async function run() {
  const resultA = await inspectSourceA();
  const resultC = await inspectSourceC();
  const resultE = await inspectSourceE();

  // Write raw manifest
  const manifest = {
    generatedAt: new Date().toISOString(),
    sourceA: {
      description: 'kcemenike/find-my-polling-unit (INEC CVR Portal scrape)',
      statesCount: resultA.stateSummary.length,
      lgasCount: resultA.totalLgas,
      wardsCount: resultA.totalWards,
      pollingUnitsCount: resultA.totalPus,
      coordsCount: resultA.totalCoords,
      nonNullCoordsCount: resultA.totalNonNullCoords,
      stateSummary: resultA.stateSummary
    },
    sourceC: resultC ? {
      description: 'Emeka-Onwuepe/Polling_Units_in_Nigeria (176,846 CSV)',
      rowCount: resultC.rowCount,
      sha256: resultC.meta.hash,
      sizeBytes: resultC.meta.size,
      statesCount: resultC.statesCount,
      lgasCount: resultC.lgasCount,
      wardsCount: resultC.wardsCount,
      pusCount: resultC.pusCount
    } : null,
    sourceE: resultE ? {
      description: 'open-admin-data/nigeria-administrative-divisions',
      statesCount: resultE.stateCount,
      lgasCount: resultE.lgaCount,
      wardsCount: resultE.wardCount
    } : null,
    files: resultA.manifestFiles
  };

  const manifestPath = path.resolve(manifestDir, 'raw-source-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`\nRaw source manifest written to: ${manifestPath}`);
}

run().catch(err => {
  console.error('Inspection failed:', err);
  process.exit(1);
});
