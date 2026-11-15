// backend/scripts/probe-live-inec.mjs
// Live INEC CVR API Probing & Verification Script
// Probes https://cvr.inecnigeria.org/PublicApi/... for multiple states down the hierarchy:
// State -> LGA -> RA (Ward) -> Polling Unit
// Compares live API responses with Source A mirror (find-my-polling-unit)
// Generates backend/data/geography/source/inec-live-api/probe-report.json

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const liveApiDir = path.resolve(rootDir, 'data/geography/source/inec-live-api');
const sourceADir = path.resolve(rootDir, 'data/geography/source/inec-cvr-mirror/repo/inec_scraped');

if (!fs.existsSync(liveApiDir)) {
  fs.mkdirSync(liveApiDir, { recursive: true });
}

// Target states in INEC CVR Portal (alphabetical order where FCT is 15):
const TARGET_STATES = [
  { id: 15, name: 'FCT', file: 'state_15_fct.json' },
  { id: 25, name: 'LAGOS', file: 'state_25_lagos.json' },
  { id: 20, name: 'KANO', file: 'state_20_kano.json' },
  { id: 33, name: 'RIVERS', file: 'state_33_rivers.json' },
  { id: 4, name: 'ANAMBRA', file: 'state_4_anambra.json' },
  { id: 8, name: 'BORNO', file: 'state_8_borno.json' }
];

const BASE_URL = 'https://cvr.inecnigeria.org/PublicApi';
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/javascript, */*; q=0.01',
  'X-Requested-With': 'XMLHttpRequest'
};

function parseCodeAndName(str) {
  if (!str) return { code: '', name: '' };
  const match = str.match(/^(\d+)\s*-\s*(.*)$/);
  if (match) {
    return { code: match[1].trim(), name: match[2].trim() };
  }
  return { code: '', name: str.trim() };
}

function cleanApiResponse(raw) {
  const data = Array.isArray(raw) ? raw[0] : raw;
  if (!data || typeof data !== 'object') return {};
  const clean = {};
  for (const [k, v] of Object.entries(data)) {
    if (k !== '0' && k !== 'selected' && typeof v === 'string') {
      clean[k] = v;
    }
  }
  return clean;
}

async function fetchJson(url) {
  try {
    const res = await fetch(url, { headers: HEADERS });
    if (!res.ok) {
      return { status: res.status, ok: false, error: `HTTP ${res.status} ${res.statusText}` };
    }
    const raw = await res.json();
    const data = cleanApiResponse(raw);
    return { status: res.status, ok: true, data };
  } catch (err) {
    return { status: 0, ok: false, error: err.message };
  }
}

async function run() {
  console.log('=== Probing Live INEC CVR Public API ===');
  console.log(`Base URL: ${BASE_URL}`);

  const probeReport = {
    probedAt: new Date().toISOString(),
    baseUrl: BASE_URL,
    userAgent: HEADERS['User-Agent'],
    statesProbed: []
  };

  for (const target of TARGET_STATES) {
    console.log(`\nProbing State: ${target.name} (Portal ID: ${target.id})...`);
    
    // Load local Source A file for comparison
    let localStateData = null;
    const localFilePath = path.join(sourceADir, target.file);
    if (fs.existsSync(localFilePath)) {
      localStateData = JSON.parse(fs.readFileSync(localFilePath, 'utf8'));
    }

    const stateResult = {
      stateId: target.id,
      stateName: target.name,
      lgaEndpoint: `${BASE_URL}/lgas/1/Search?data[Search][state_id]=${target.id}`,
      lgaProbe: null,
      sampleLgas: []
    };

    // 1. Fetch LGAs for State
    const lgaRes = await fetchJson(stateResult.lgaEndpoint);
    const lgaEntries = Object.entries(lgaRes.data || {});
    stateResult.lgaProbe = {
      status: lgaRes.status,
      success: lgaRes.ok,
      error: lgaRes.error || null,
      countReturned: lgaEntries.length
    };

    if (lgaRes.ok && lgaEntries.length > 0) {
      console.log(`  - LGAs returned: ${lgaEntries.length}`);
      
      // Probe first 2 LGAs
      const sampleLgas = lgaEntries.slice(0, 2);

      for (const [lgaId, lgaRawLabel] of sampleLgas) {
        const { code: lgaCode, name: lgaName } = parseCodeAndName(lgaRawLabel);
        const wardEndpoint = `${BASE_URL}/wards/1/Search?data[Search][local_government_id]=${lgaId}`;
        console.log(`  - Probing LGA ${lgaId} (Code: ${lgaCode}, Name: ${lgaName})...`);

        const wardRes = await fetchJson(wardEndpoint);
        const wardEntries = Object.entries(wardRes.data || {});

        const lgaProbeObj = {
          lgaId,
          lgaCode,
          lgaName,
          wardEndpoint,
          status: wardRes.status,
          success: wardRes.ok,
          countWardsReturned: wardEntries.length,
          sampleWards: []
        };

        if (wardRes.ok && wardEntries.length > 0) {
          console.log(`    - Wards returned: ${wardEntries.length}`);
          
          // Probe first 2 wards
          const sampleWards = wardEntries.slice(0, 2);
          for (const [wardId, wardRawLabel] of sampleWards) {
            const { code: wardCode, name: wardName } = parseCodeAndName(wardRawLabel);
            const puEndpoint = `${BASE_URL}/pus/1/Search?data[Search][registration_area_id]=${wardId}`;
            console.log(`    - Probing Ward ${wardId} (Code: ${wardCode}, Name: ${wardName})...`);

            const puRes = await fetchJson(puEndpoint);
            const puEntries = Object.entries(puRes.data || {});

            const wardProbeObj = {
              wardId,
              wardCode,
              wardName,
              puEndpoint,
              status: puRes.status,
              success: puRes.ok,
              countPusReturned: puEntries.length,
              samplePus: []
            };

            if (puRes.ok && puEntries.length > 0) {
              console.log(`      - PUs returned: ${puEntries.length}`);
              // Sample first 3 PUs
              for (const [puId, puRawLabel] of puEntries.slice(0, 3)) {
                const { code: puCode, name: puName } = parseCodeAndName(puRawLabel);
                wardProbeObj.samplePus.push({
                  puId,
                  puCode,
                  puName
                });
              }
            }

            lgaProbeObj.sampleWards.push(wardProbeObj);
          }
        }

        stateResult.sampleLgas.push(lgaProbeObj);
      }
    }

    // Comparison against Source A
    if (localStateData) {
      const sourceALgas = localStateData.lgas || [];
      const comparison = {
        sourceALgaCount: sourceALgas.length,
        liveLgaCount: stateResult.lgaProbe.countReturned,
        lgaCountMatches: sourceALgas.length === stateResult.lgaProbe.countReturned,
        matchedLgas: []
      };

      for (const liveLga of stateResult.sampleLgas) {
        const found = sourceALgas.find(l => String(l.id) === String(liveLga.lgaId));
        comparison.matchedLgas.push({
          lgaId: liveLga.lgaId,
          liveName: liveLga.lgaName,
          sourceAName: found ? found.name : 'NOT_FOUND',
          matches: found ? found.name.toUpperCase().trim() === liveLga.lgaName.toUpperCase().trim() : false
        });
      }

      stateResult.comparisonWithSourceA = comparison;
      console.log(`  - Match with Source A: ${comparison.lgaCountMatches ? 'PASS' : 'FAIL'} (Source A: ${comparison.sourceALgaCount}, Live: ${comparison.liveLgaCount})`);
    }

    probeReport.statesProbed.push(stateResult);

    // Rate-limiting delay
    await new Promise(r => setTimeout(r, 600));
  }

  const outPath = path.join(liveApiDir, 'probe-report.json');
  fs.writeFileSync(outPath, JSON.stringify(probeReport, null, 2), 'utf8');
  console.log(`\nProbe report successfully saved to: ${outPath}`);
}

run().catch(err => {
  console.error('Probe execution failed:', err);
  process.exit(1);
});
