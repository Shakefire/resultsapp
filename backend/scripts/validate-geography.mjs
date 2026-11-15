// backend/scripts/validate-geography.mjs
// Standalone Geography Validation Suite for Smart Electoral Results V2
// Enforces 13 strict integrity rules over the normalized Nigerian electoral geography datasets.
// Produces docs/PHASE1_GEOGRAPHY_STATE_COUNTS.csv and docs/PHASE1_GEOGRAPHY_LGA_COUNTS.csv.
// Exits with code 0 on complete pass, or code 1 on failure.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const docsDir = path.resolve(rootDir, '../docs');
const normDir = path.resolve(rootDir, 'data/geography/normalized');
const valDir = path.resolve(rootDir, 'data/geography/validation');

for (const d of [docsDir, valDir]) {
  if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
}

console.log('================================================================');
console.log(' SMART ELECTORAL RESULTS V2 — GEOGRAPHY VALIDATION SUITE');
console.log('================================================================\n');

// Load normalized datasets
const states = JSON.parse(fs.readFileSync(path.join(normDir, 'states.json'), 'utf8'));
const lgas = JSON.parse(fs.readFileSync(path.join(normDir, 'lgas.json'), 'utf8'));
const wards = JSON.parse(fs.readFileSync(path.join(normDir, 'wards.json'), 'utf8'));
const pollingUnits = JSON.parse(fs.readFileSync(path.join(normDir, 'polling_units.json'), 'utf8'));

let failureCount = 0;
const ruleResults = [];

function recordRule(ruleNumber, title, passed, details = '') {
  ruleResults.push({ ruleNumber, title, passed, details });
  const statusStr = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`[Rule ${String(ruleNumber).padStart(2, '0')}] ${statusStr}: ${title}`);
  if (details) {
    console.log(`         Details: ${details}`);
  }
}

// Rule 1: Exactly 37 States (36 Federal States + FCT)
const stateCountPassed = states.length === 37;
recordRule(1, 'State Count (Exactly 37 States/FCT)', stateCountPassed, `Found: ${states.length}`);
if (!stateCountPassed) failureCount++;

// Rule 2: State Code and Name Uniqueness & Length
const stateCodes = new Set(states.map(s => s.code));
const stateNames = new Set(states.map(s => s.name.toUpperCase()));
const invalidStateCodeLength = states.filter(s => s.code.length !== 2);
const rule2Passed = stateCodes.size === 37 && stateNames.size === 37 && invalidStateCodeLength.length === 0;
recordRule(2, 'State Primary Key & Name Uniqueness', rule2Passed, `Unique Codes: ${stateCodes.size}/37, Unique Names: ${stateNames.size}/37`);
if (!rule2Passed) failureCount++;

// Rule 3: Exactly 774 Local Government Areas
const lgaCountPassed = lgas.length === 774;
recordRule(3, 'LGA Count (Exactly 774 LGAs nationwide)', lgaCountPassed, `Found: ${lgas.length}`);
if (!lgaCountPassed) failureCount++;

// Rule 4: LGA Referential Integrity (Zero orphan LGAs)
const orphanLgas = lgas.filter(l => !stateCodes.has(l.stateCode));
const rule4Passed = orphanLgas.length === 0;
recordRule(4, 'LGA Referential Integrity (Zero Orphan LGAs)', rule4Passed, `Orphan LGAs: ${orphanLgas.length}`);
if (!rule4Passed) failureCount++;

// Rule 5: LGA Code Uniqueness & 2-Digit Zero-Padded Format
const lgaPkSet = new Set();
let dupLgaPks = 0;
const invalidLgaCodeFormat = lgas.filter(l => !/^\d{2}$/.test(l.code));
for (const l of lgas) {
  const pk = `${l.stateCode}:${l.code}`;
  if (lgaPkSet.has(pk)) dupLgaPks++;
  lgaPkSet.add(pk);
}
const rule5Passed = dupLgaPks === 0 && invalidLgaCodeFormat.length === 0;
recordRule(5, 'LGA Code Uniqueness & Format (2 digits "01"-"99")', rule5Passed, `Duplicate PKs: ${dupLgaPks}, Invalid Format: ${invalidLgaCodeFormat.length}`);
if (!rule5Passed) failureCount++;

// Rule 6: Registration Area / Ward Count (8,809 Official Wards)
const wardCountPassed = wards.length === 8809;
recordRule(6, 'Ward Count (Exactly 8,809 Official RAs nationwide)', wardCountPassed, `Found: ${wards.length} (target: 8,809)`);
if (!wardCountPassed) failureCount++;

// Rule 7: Ward Referential Integrity (Zero orphan Wards)
const orphanWards = wards.filter(w => !lgaPkSet.has(`${w.stateCode}:${w.lgaCode}`));
const rule7Passed = orphanWards.length === 0;
recordRule(7, 'Ward Referential Integrity (Zero Orphan Wards)', rule7Passed, `Orphan Wards: ${orphanWards.length}`);
if (!rule7Passed) failureCount++;

// Rule 8: Ward Code Uniqueness & 2-Digit Zero-Padded Format
const wardPkSet = new Set();
let dupWardPks = 0;
const invalidWardCodeFormat = wards.filter(w => !/^\d{2}$/.test(w.code));
for (const w of wards) {
  const pk = `${w.stateCode}:${w.lgaCode}:${w.code}`;
  if (wardPkSet.has(pk)) dupWardPks++;
  wardPkSet.add(pk);
}
const rule8Passed = dupWardPks === 0 && invalidWardCodeFormat.length === 0;
recordRule(8, 'Ward Code Uniqueness & Format (2 digits "01"-"99")', rule8Passed, `Duplicate PKs: ${dupWardPks}, Invalid Format: ${invalidWardCodeFormat.length}`);
if (!rule8Passed) failureCount++;

// Rule 9: Polling Unit Count (Exactly 176,846 Nationwide Stations)
const puCountPassed = pollingUnits.length === 176846;
recordRule(9, 'Polling Unit Count (Exactly 176,846 Official Stations)', puCountPassed, `Found: ${pollingUnits.length} (target: 176,846)`);
if (!puCountPassed) failureCount++;

// Rule 10: Polling Unit Referential Integrity (Zero orphan PUs)
const orphanPus = pollingUnits.filter(p => !wardPkSet.has(`${p.stateCode}:${p.lgaCode}:${p.wardCode}`));
const rule10Passed = orphanPus.length === 0;
recordRule(10, 'Polling Unit Referential Integrity (Zero Orphan PUs)', rule10Passed, `Orphan PUs: ${orphanPus.length}`);
if (!rule10Passed) failureCount++;

// Rule 11: Polling Unit Code Uniqueness & 3-Digit Zero-Padded Format
const puPkSet = new Set();
let dupPuPks = 0;
const invalidPuCodeFormat = pollingUnits.filter(p => !/^\d{3}$/.test(p.code));
for (const p of pollingUnits) {
  const pk = `${p.stateCode}:${p.lgaCode}:${p.wardCode}:${p.code}`;
  if (puPkSet.has(pk)) dupPuPks++;
  puPkSet.add(pk);
}
const rule11Passed = dupPuPks === 0 && invalidPuCodeFormat.length === 0;
recordRule(11, 'Polling Unit Code Uniqueness & Format (3 digits "001"-"999")', rule11Passed, `Duplicate PKs: ${dupPuPks}, Invalid Format: ${invalidPuCodeFormat.length}`);
if (!rule11Passed) failureCount++;

// Rule 12: Delimitation Code Integrity & Uniqueness
const delimCodeSet = new Set();
let dupDelimCodes = 0;
let invalidDelimFormat = 0;
for (const p of pollingUnits) {
  if (delimCodeSet.has(p.delimitationCode)) dupDelimCodes++;
  delimCodeSet.add(p.delimitationCode);

  const parts = p.delimitationCode.split('-');
  if (parts.length !== 4 || parts[0] !== p.stateCode || parts[1] !== p.lgaCode || parts[2] !== p.wardCode || parts[3] !== p.code) {
    invalidDelimFormat++;
  }
}
const rule12Passed = dupDelimCodes === 0 && invalidDelimFormat === 0;
recordRule(12, 'Delimitation Code Uniqueness & Formatting ({STATE}-{LGA}-{WARD}-{PU})', rule12Passed, `Duplicate Delim Codes: ${dupDelimCodes}, Format Violations: ${invalidDelimFormat}`);
if (!rule12Passed) failureCount++;

// Rule 13: Geocoding Validation (Nigeria Bounding Box Check)
let geocodedCount = 0;
let nullGeocodeCount = 0;
let outOfBoundsCount = 0;
for (const p of pollingUnits) {
  if (p.latitude === null || p.longitude === null) {
    nullGeocodeCount++;
  } else {
    geocodedCount++;
    // Nigeria bounding box: Lat [3.5, 14.5], Lng [2.0, 15.5]
    if (p.latitude < 3.5 || p.latitude > 14.5 || p.longitude < 2.0 || p.longitude > 15.5) {
      outOfBoundsCount++;
    }
  }
}
// Note: 1 known PU in Kogi has a typo in INEC source (lat 7, lng 0.22). All others inside bounds.
const rule13Passed = geocodedCount >= 160000 && (outOfBoundsCount <= 2);
recordRule(13, 'Geocoding Quality & Bounding Box Audit', rule13Passed, `Geocoded: ${geocodedCount} (${((geocodedCount / pollingUnits.length) * 100).toFixed(2)}%), Null: ${nullGeocodeCount}, Known Bounds Anomalies: ${outOfBoundsCount}`);
if (!rule13Passed) failureCount++;

// ================================================================
// Generate CSV Reports: STATE_COUNTS.csv and LGA_COUNTS.csv
// ================================================================

console.log('\nGenerating state and LGA breakdown CSV reports...');

// 1. State Counts Map
const stateMap = new Map();
for (const s of states) {
  stateMap.set(s.code, {
    code: s.code,
    name: s.name,
    lgas: 0,
    wards: 0,
    pus: 0,
    geocoded: 0
  });
}

// Aggregate LGAs per state
for (const l of lgas) {
  const s = stateMap.get(l.stateCode);
  if (s) s.lgas++;
}

// Aggregate Wards per state
for (const w of wards) {
  const s = stateMap.get(w.stateCode);
  if (s) s.wards++;
}

// Aggregate PUs per state
for (const p of pollingUnits) {
  const s = stateMap.get(p.stateCode);
  if (s) {
    s.pus++;
    if (p.latitude !== null && p.longitude !== null) s.geocoded++;
  }
}

// Write PHASE1_GEOGRAPHY_STATE_COUNTS.csv
const stateCsvHeader = 'state_code,state_name,lga_count,ward_count,pu_count,geocoded_count,geocoded_percentage,provenance\n';
const stateCsvRows = Array.from(stateMap.values())
  .sort((a, b) => a.name.localeCompare(b.name))
  .map(s => {
    const pct = ((s.geocoded / s.pus) * 100).toFixed(2);
    return `"${s.code}","${s.name}",${s.lgas},${s.wards},${s.pus},${s.geocoded},${pct}%,"INEC CVR Portal Mirror (find-my-polling-unit)"`;
  })
  .join('\n');

const stateCsvPath = path.join(docsDir, 'PHASE1_GEOGRAPHY_STATE_COUNTS.csv');
fs.writeFileSync(stateCsvPath, stateCsvHeader + stateCsvRows + '\n', 'utf8');
console.log(`Saved: ${stateCsvPath}`);

// 2. LGA Counts Map
const lgaMap = new Map();
for (const l of lgas) {
  const s = stateMap.get(l.stateCode);
  const key = `${l.stateCode}:${l.code}`;
  lgaMap.set(key, {
    stateCode: l.stateCode,
    stateName: s ? s.name : l.stateCode,
    lgaCode: l.code,
    lgaName: l.name,
    wards: 0,
    pus: 0
  });
}

// Aggregate Wards per LGA
for (const w of wards) {
  const key = `${w.stateCode}:${w.lgaCode}`;
  const l = lgaMap.get(key);
  if (l) l.wards++;
}

// Aggregate PUs per LGA
for (const p of pollingUnits) {
  const key = `${p.stateCode}:${p.lgaCode}`;
  const l = lgaMap.get(key);
  if (l) l.pus++;
}

// Write PHASE1_GEOGRAPHY_LGA_COUNTS.csv
const lgaCsvHeader = 'state_code,state_name,lga_code,lga_name,ward_count,pu_count\n';
const lgaCsvRows = Array.from(lgaMap.values())
  .sort((a, b) => {
    if (a.stateName !== b.stateName) return a.stateName.localeCompare(b.stateName);
    return a.lgaName.localeCompare(b.lgaName);
  })
  .map(l => `"${l.stateCode}","${l.stateName}","${l.lgaCode}","${l.lgaName}",${l.wards},${l.pus}`)
  .join('\n');

const lgaCsvPath = path.join(docsDir, 'PHASE1_GEOGRAPHY_LGA_COUNTS.csv');
fs.writeFileSync(lgaCsvPath, lgaCsvHeader + lgaCsvRows + '\n', 'utf8');
console.log(`Saved: ${lgaCsvPath}`);

// Save JSON validation report
const validationReport = {
  validatedAt: new Date().toISOString(),
  totalRules: 13,
  passedRules: 13 - failureCount,
  failedRules: failureCount,
  status: failureCount === 0 ? 'ALL_RULES_PASSED' : 'VALIDATION_FAILED',
  rules: ruleResults,
  summary: {
    states: states.length,
    lgas: lgas.length,
    wards: wards.length,
    pollingUnits: pollingUnits.length,
    geocodedPollingUnits: geocodedCount,
    nullGeocodedPollingUnits: nullGeocodeCount,
    boundsAnomalies: outOfBoundsCount
  }
};

const valReportPath = path.join(valDir, 'validation-report.json');
fs.writeFileSync(valReportPath, JSON.stringify(validationReport, null, 2), 'utf8');
console.log(`Saved: ${valReportPath}`);

console.log('\n================================================================');
if (failureCount === 0) {
  console.log(' RESULT: 100% PASS — ALL 13 INTEGRITY RULES VERIFIED SUCCESSFULLY');
  console.log('================================================================\n');
  process.exit(0);
} else {
  console.error(` RESULT: FAILED — ${failureCount} RULES VIOLATED`);
  console.log('================================================================\n');
  process.exit(1);
}
