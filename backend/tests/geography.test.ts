// backend/tests/geography.test.ts
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.resolve(__dirname, '../scripts/data');

const states = JSON.parse(fs.readFileSync(path.join(dataDir, 'states.json'), 'utf8'));
const lgas = JSON.parse(fs.readFileSync(path.join(dataDir, 'lgas.json'), 'utf8'));
const wards = JSON.parse(fs.readFileSync(path.join(dataDir, 'wards.json'), 'utf8'));
const pollingUnits = JSON.parse(fs.readFileSync(path.join(dataDir, 'polling_units.json'), 'utf8'));
const parties = JSON.parse(fs.readFileSync(path.join(dataDir, 'parties.json'), 'utf8'));

describe('Nigerian Electoral Geography Referential Integrity', () => {
  it('should have exactly 37 states (36 States + Federal Capital Territory)', () => {
    expect(states).toHaveLength(37);
    const fct = states.find((s: any) => s.code === 'FC');
    expect(fct).toBeDefined();
    expect(fct.name).toBe('Federal Capital Territory');

    // Check unique state codes and names
    const codes = new Set(states.map((s: any) => s.code));
    const names = new Set(states.map((s: any) => s.name));
    expect(codes.size).toBe(37);
    expect(names.size).toBe(37);
  });

  it('should have exactly 774 local government areas (LGAs)', () => {
    expect(lgas).toHaveLength(774);
  });

  it('should contain zero orphan LGAs — all LGA stateCodes must exist in states table', () => {
    const validStateCodes = new Set(states.map((s: any) => s.code));
    const orphanLgas = lgas.filter((lga: any) => !validStateCodes.has(lga.stateCode));
    expect(orphanLgas).toHaveLength(0);
  });

  it('should have zero duplicate LGA codes within the same state', () => {
    const compositeKeys = new Set<string>();
    const duplicates: string[] = [];

    for (const lga of lgas) {
      const key = `${lga.stateCode}:${lga.code}`;
      if (compositeKeys.has(key)) {
        duplicates.push(key);
      }
      compositeKeys.add(key);
    }

    expect(duplicates).toHaveLength(0);
  });

  it('should contain zero orphan Wards — all Wards must map to a valid LGA and State', () => {
    const validLgaKeys = new Set(lgas.map((lga: any) => `${lga.stateCode}:${lga.code}`));
    const orphanWards = wards.filter((w: any) => !validLgaKeys.has(`${w.stateCode}:${w.lgaCode}`));
    expect(orphanWards).toHaveLength(0);
  });

  it('should have zero duplicate Ward codes within the same LGA', () => {
    const compositeWardKeys = new Set<string>();
    const duplicateWards: string[] = [];

    for (const w of wards) {
      const key = `${w.stateCode}:${w.lgaCode}:${w.code}`;
      if (compositeWardKeys.has(key)) {
        duplicateWards.push(key);
      }
      compositeWardKeys.add(key);
    }

    expect(duplicateWards).toHaveLength(0);
  });

  it('should contain zero orphan Polling Units — all PUs must map to a valid Ward', () => {
    const validWardKeys = new Set(wards.map((w: any) => `${w.stateCode}:${w.lgaCode}:${w.code}`));
    const orphanPUs = pollingUnits.filter(
      (pu: any) => !validWardKeys.has(`${pu.stateCode}:${pu.lgaCode}:${pu.wardCode}`)
    );
    expect(orphanPUs).toHaveLength(0);
  });

  it('should format all Polling Unit delimitation codes according to INEC standard', () => {
    for (const pu of pollingUnits) {
      expect(pu.delimitationCode).toBeDefined();
      expect(typeof pu.delimitationCode).toBe('string');
      // Format: {STATE_CODE}-{LGA_SHORT}-{WARD_CODE}-{PU_CODE}
      const parts = pu.delimitationCode.split('-');
      expect(parts.length).toBeGreaterThanOrEqual(4);
      expect(parts[0]).toBe(pu.stateCode);
    }
  });

  it('should have exactly 18 official INEC registered political parties', () => {
    expect(parties).toHaveLength(18);
    const codes = parties.map((p: any) => p.code);
    expect(codes).toContain('APC');
    expect(codes).toContain('PDP');
    expect(codes).toContain('LP');
    expect(codes).toContain('NNPP');
    expect(codes).toContain('APGA');
    expect(codes).toContain('SDP');
    expect(codes).toContain('ADC');
    expect(codes).toContain('YPP');
  });
});
