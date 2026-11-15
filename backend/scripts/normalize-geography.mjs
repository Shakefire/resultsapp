// backend/scripts/normalize-geography.mjs
// Normalization Pipeline for Nigerian Electoral Geography
// Ingests Source A (kcemenike/find-my-polling-unit) INEC CVR portal scrape
// Cleanses, standardizes, deduplicates phantom records, attaches geocodes,
// and outputs NDJSON & JSON datasets to backend/data/geography/normalized/ and backend/scripts/data/

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const sourceDir = path.resolve(rootDir, 'data/geography/source/inec-cvr-mirror/repo/inec_scraped');
const normDir = path.resolve(rootDir, 'data/geography/normalized');
const scriptsDataDir = path.resolve(rootDir, 'scripts/data');
const manifestDir = path.resolve(rootDir, 'data/geography/manifests');

for (const d of [normDir, scriptsDataDir, manifestDir]) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

// Canonical State Mapping: INEC CVR Portal ID -> { code, name, inecNumericCode }
const STATE_MAP = {
  '1': { code: 'AB', name: 'Abia', inecNum: '01' },
  '2': { code: 'AD', name: 'Adamawa', inecNum: '02' },
  '3': { code: 'AK', name: 'Akwa Ibom', inecNum: '03' },
  '4': { code: 'AN', name: 'Anambra', inecNum: '04' },
  '5': { code: 'BA', name: 'Bauchi', inecNum: '05' },
  '6': { code: 'BY', name: 'Bayelsa', inecNum: '06' },
  '7': { code: 'BE', name: 'Benue', inecNum: '07' },
  '8': { code: 'BO', name: 'Borno', inecNum: '08' },
  '9': { code: 'CR', name: 'Cross River', inecNum: '09' },
  '10': { code: 'DE', name: 'Delta', inecNum: '10' },
  '11': { code: 'EB', name: 'Ebonyi', inecNum: '11' },
  '12': { code: 'ED', name: 'Edo', inecNum: '12' },
  '13': { code: 'EK', name: 'Ekiti', inecNum: '13' },
  '14': { code: 'EN', name: 'Enugu', inecNum: '14' },
  '15': { code: 'FC', name: 'Federal Capital Territory', inecNum: '15' },
  '16': { code: 'GO', name: 'Gombe', inecNum: '16' },
  '17': { code: 'IM', name: 'Imo', inecNum: '17' },
  '18': { code: 'JI', name: 'Jigawa', inecNum: '18' },
  '19': { code: 'KD', name: 'Kaduna', inecNum: '19' },
  '20': { code: 'KN', name: 'Kano', inecNum: '20' },
  '21': { code: 'KT', name: 'Katsina', inecNum: '21' },
  '22': { code: 'KE', name: 'Kebbi', inecNum: '22' },
  '23': { code: 'KO', name: 'Kogi', inecNum: '23' },
  '24': { code: 'KW', name: 'Kwara', inecNum: '24' },
  '25': { code: 'LA', name: 'Lagos', inecNum: '25' },
  '26': { code: 'NA', name: 'Nasarawa', inecNum: '26' },
  '27': { code: 'NI', name: 'Niger', inecNum: '27' },
  '28': { code: 'OG', name: 'Ogun', inecNum: '28' },
  '29': { code: 'ON', name: 'Ondo', inecNum: '29' },
  '30': { code: 'OS', name: 'Osun', inecNum: '30' },
  '31': { code: 'OY', name: 'Oyo', inecNum: '31' },
  '32': { code: 'PL', name: 'Plateau', inecNum: '32' },
  '33': { code: 'RI', name: 'Rivers', inecNum: '33' },
  '34': { code: 'SO', name: 'Sokoto', inecNum: '34' },
  '35': { code: 'TA', name: 'Taraba', inecNum: '35' },
  '36': { code: 'YO', name: 'Yobe', inecNum: '36' },
  '37': { code: 'ZA', name: 'Zamfara', inecNum: '37' }
};

function titleCaseName(str) {
  if (!str) return '';
  return str.trim();
}

function getFileHashAndSize(filePath) {
  const content = fs.readFileSync(filePath);
  const hash = crypto.createHash('sha256').update(content).digest('hex');
  const stat = fs.statSync(filePath);
  return { hash, size: stat.size };
}

function writeNdjsonSync(filePath, array) {
  const lines = array.map(item => JSON.stringify(item)).join('\n') + '\n';
  fs.writeFileSync(filePath, lines, 'utf8');
}

async function run() {
  console.log('=== Starting Nigerian Electoral Geography Normalization Pipeline ===');

  const allFiles = fs.readdirSync(sourceDir);
  const stateFiles = allFiles
    .filter(f => f.startsWith('state_') && f.endsWith('.json') && !f.endsWith('_coords.json'))
    .sort((a, b) => {
      const idA = parseInt(a.split('_')[1], 10);
      const idB = parseInt(b.split('_')[1], 10);
      return idA - idB;
    });

  console.log(`Processing ${stateFiles.length} state files...`);

  const states = [];
  const lgas = [];
  const wards = [];
  const pollingUnits = [];

  let phantomWardsFiltered = 0;
  let totalPusProcessed = 0;
  let totalPusWithCoords = 0;

  // Track primary keys for integrity assertions
  const statePkSet = new Set();
  const lgaPkSet = new Set();
  const wardPkSet = new Set();
  const puPkSet = new Set();
  const delimCodeSet = new Set();

  for (const sf of stateFiles) {
    const stateRaw = JSON.parse(fs.readFileSync(path.join(sourceDir, sf), 'utf8'));
    const stateMeta = STATE_MAP[String(stateRaw.id)];
    if (!stateMeta) {
      throw new Error(`Unmapped state ID ${stateRaw.id} in file ${sf}`);
    }

    // Load coordinates map for this state
    const coordsFile = sf.replace('.json', '_coords.json');
    let coordsMap = {};
    const coordsPath = path.join(sourceDir, coordsFile);
    if (fs.existsSync(coordsPath)) {
      coordsMap = JSON.parse(fs.readFileSync(coordsPath, 'utf8'));
    }

    // 1. State Record
    const stateRecord = {
      code: stateMeta.code,
      name: stateMeta.name,
      isActive: 1
    };
    if (statePkSet.has(stateRecord.code)) {
      throw new Error(`Duplicate state PK: ${stateRecord.code}`);
    }
    statePkSet.add(stateRecord.code);
    states.push(stateRecord);

    // 2. LGAs
    for (const lgaRaw of (stateRaw.lgas || [])) {
      const lgaCode = String(lgaRaw.code).padStart(2, '0');
      const lgaRecord = {
        code: lgaCode,
        stateCode: stateRecord.code,
        name: titleCaseName(lgaRaw.name),
        isActive: 1
      };

      const lgaPk = `${lgaRecord.stateCode}:${lgaRecord.code}`;
      if (lgaPkSet.has(lgaPk)) {
        throw new Error(`Duplicate LGA PK: ${lgaPk} (${lgaRaw.name})`);
      }
      lgaPkSet.add(lgaPk);
      lgas.push(lgaRecord);

      // 3. Wards
      for (const wardRaw of (lgaRaw.wards || [])) {
        const wardCode = String(wardRaw.code).padStart(2, '0');
        const wardPk = `${stateRecord.code}:${lgaRecord.code}:${wardCode}`;

        // Deduplicate phantom wards: if ward has 0 PUs and an identical PK already exists
        if (wardPkSet.has(wardPk)) {
          if ((wardRaw.pus || []).length === 0) {
            console.log(`[Deduplication] Filtered phantom empty ward: ${wardRaw.name} (ID: ${wardRaw.id}, Code: ${wardCode}) in LGA ${lgaRaw.name}`);
            phantomWardsFiltered++;
            continue;
          } else {
            throw new Error(`Duplicate Ward PK with active PUs: ${wardPk}`);
          }
        }

        const wardRecord = {
          code: wardCode,
          stateCode: stateRecord.code,
          lgaCode: lgaRecord.code,
          name: titleCaseName(wardRaw.name),
          isActive: 1
        };
        wardPkSet.add(wardPk);
        wards.push(wardRecord);

        // 4. Polling Units
        for (const puRaw of (wardRaw.pus || [])) {
          const puCode = String(puRaw.code).padStart(3, '0');
          const puPk = `${stateRecord.code}:${lgaRecord.code}:${wardRecord.code}:${puCode}`;
          const delimCode = `${stateRecord.code}-${lgaRecord.code}-${wardRecord.code}-${puCode}`;
          const inecDelim = `${stateMeta.inecNum}/${lgaRecord.code}/${wardRecord.code}/${puCode}`;

          if (puPkSet.has(puPk)) {
            throw new Error(`Duplicate Polling Unit PK: ${puPk}`);
          }
          if (delimCodeSet.has(delimCode)) {
            throw new Error(`Duplicate Delimitation Code: ${delimCode}`);
          }
          puPkSet.add(puPk);
          delimCodeSet.add(delimCode);

          // Get coordinates
          let lat = null;
          let lng = null;
          const puCoords = coordsMap[String(puRaw.id)];
          if (puCoords && puCoords.lat !== null && puCoords.lng !== null) {
            const pLat = parseFloat(puCoords.lat);
            const pLng = parseFloat(puCoords.lng);
            if (!isNaN(pLat) && !isNaN(pLng)) {
              lat = pLat;
              lng = pLng;
              totalPusWithCoords++;
            }
          }

          const puRecord = {
            code: puCode,
            stateCode: stateRecord.code,
            lgaCode: lgaRecord.code,
            wardCode: wardRecord.code,
            name: titleCaseName(puRaw.name),
            delimitationCode: delimCode,
            locationDescription: `INEC Delimitation: ${inecDelim}`,
            latitude: lat,
            longitude: lng,
            isActive: 1
          };

          pollingUnits.push(puRecord);
          totalPusProcessed++;
        }
      }
    }
  }

  console.log(`\n=== Normalization Summary ===`);
  console.log(`- Total States: ${states.length}`);
  console.log(`- Total LGAs: ${lgas.length}`);
  console.log(`- Total Wards (cleaned): ${wards.length} (${phantomWardsFiltered} phantom wards pruned)`);
  console.log(`- Total Polling Units: ${pollingUnits.length}`);
  console.log(`- Polling Units with Geocodes: ${totalPusWithCoords} (${((totalPusWithCoords / pollingUnits.length) * 100).toFixed(2)}%)`);

  // Write NDJSON and JSON files
  console.log('\nWriting normalized files to disk...');

  // 1. NDJSON in normalized directory
  writeNdjsonSync(path.join(normDir, 'states.ndjson'), states);
  writeNdjsonSync(path.join(normDir, 'lgas.ndjson'), lgas);
  writeNdjsonSync(path.join(normDir, 'wards.ndjson'), wards);
  writeNdjsonSync(path.join(normDir, 'polling_units.ndjson'), pollingUnits);

  // 2. JSON in normalized directory
  fs.writeFileSync(path.join(normDir, 'states.json'), JSON.stringify(states, null, 2), 'utf8');
  fs.writeFileSync(path.join(normDir, 'lgas.json'), JSON.stringify(lgas, null, 2), 'utf8');
  fs.writeFileSync(path.join(normDir, 'wards.json'), JSON.stringify(wards, null, 2), 'utf8');
  fs.writeFileSync(path.join(normDir, 'polling_units.json'), JSON.stringify(pollingUnits, null, 2), 'utf8');

  // 3. Sync to backend/scripts/data/ for tests and seeder
  fs.writeFileSync(path.join(scriptsDataDir, 'states.json'), JSON.stringify(states, null, 2), 'utf8');
  fs.writeFileSync(path.join(scriptsDataDir, 'lgas.json'), JSON.stringify(lgas, null, 2), 'utf8');
  fs.writeFileSync(path.join(scriptsDataDir, 'wards.json'), JSON.stringify(wards, null, 2), 'utf8');
  fs.writeFileSync(path.join(scriptsDataDir, 'polling_units.json'), JSON.stringify(pollingUnits, null, 2), 'utf8');

  // 4. Generate Normalized Manifest with hashes
  const filesToHash = [
    'states.ndjson', 'lgas.ndjson', 'wards.ndjson', 'polling_units.ndjson',
    'states.json', 'lgas.json', 'wards.json', 'polling_units.json'
  ];

  const manifest = {
    generatedAt: new Date().toISOString(),
    recordCounts: {
      states: states.length,
      lgas: lgas.length,
      wards: wards.length,
      pollingUnits: pollingUnits.length,
      geocodedPollingUnits: totalPusWithCoords,
      phantomWardsPruned: phantomWardsFiltered
    },
    files: filesToHash.map(f => {
      const fPath = path.join(normDir, f);
      const meta = getFileHashAndSize(fPath);
      return {
        fileName: f,
        relPath: `backend/data/geography/normalized/${f}`,
        sizeBytes: meta.size,
        sha256: meta.hash
      };
    })
  };

  const manifestPath = path.join(manifestDir, 'normalized-data-manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
  console.log(`Normalized manifest written to: ${manifestPath}`);

  console.log('Normalization pipeline completed successfully!');
}

run().catch(err => {
  console.error('Normalization pipeline error:', err);
  process.exit(1);
});
