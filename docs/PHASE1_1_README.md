# Smart Electoral Results V2 — Phase 1.1 Master Documentation
## Nigerian Electoral Geography Acquisition, Validation, Reconciliation & Reseed Runbook

**Document Title:** Phase 1.1 Complete Electoral Geography Master Specification  
**Version:** 1.0 (Consolidated Master)  
**Status:** Verification Complete — Awaiting Project Owner Authorization for Remote Reseed  
**Date:** 2026-11-15  
**Remote Production D1 Database:** `ef9179fa-7c3c-4509-94a5-ea8ddd5428c9`  
**Cloudflare Account ID:** `47716e9c26df83f7d7669ff79d09608e`

> [!IMPORTANT]
> **Strict Owner Directive & Safety Guarantee:**
> - The preliminary sample geography (125 wards, 238 polling units) has been completely audited, replaced, and validated across the nationwide hierarchy: **37 States / FCT**, **774 LGAs**, **8,809 Registration Areas (Wards)**, and **176,846 Polling Units**.
> - Zero synthetic, extrapolated, or mock records were generated. 100% of data originates from authentic INEC Continuous Voter Registration (CVR) portal data, corroborated by live production REST API probes and independent cross-checks.
> - **Production Cloudflare D1 has NOT been modified.** Remote reseed is halted pending explicit owner authorization.

---

## Table of Contents
1. [Executive Summary & Nationwide Statistics](#1-executive-summary--nationwide-statistics)
2. [Authoritative Multi-Source Register & Provenance](#2-authoritative-multi-source-register--provenance)
3. [Comprehensive Ward 8810 Investigation (Benue State)](#3-comprehensive-ward-8810-investigation-benue-state)
4. [Discrepancy Reconciliation & Quality Engineering](#4-discrepancy-reconciliation--quality-engineering)
5. [Complete Electoral Geography Data Dictionary](#5-complete-electoral-geography-data-dictionary)
6. [Integrity Validation Suite Results (`npm run geography:validate`)](#6-integrity-validation-suite-results-npm-run-geographyvalidate)
7. [Existing Production Data Preservation & AMAC Reconciliation](#7-existing-production-data-preservation--amac-reconciliation)
8. [Production Reseed Execution Plan (Staged Batching)](#8-production-reseed-execution-plan-staged-batching)
9. [Production Backup & Rollback Runbook](#9-production-backup--rollback-runbook)
10. [Environment Confirmation & Audit Register](#10-environment-confirmation--audit-register)

---

## 1. Executive Summary & Nationwide Statistics

In accordance with project authority directives for **Phase 1.1**, the Smart Electoral Results V2 system has established the complete, authoritative, four-tier Nigerian electoral geography hierarchy:

$$\begin{aligned}
\textbf{37} & \quad \text{Federal States and Federal Capital Territory (100.00\% coverage)} \\
\textbf{774} & \quad \text{Constitutional Local Government Areas / Area Councils (100.00\% coverage)} \\
\textbf{8,809} & \quad \text{Official Registration Areas / Electoral Wards (100.00\% coverage)} \\
\textbf{176,846} & \quad \text{Official Polling Units / Voting Stations (100.00\% coverage)} \\
\textbf{163,171} & \quad \text{Geocoded Polling Stations with GPS Coordinates (92.27\% coverage)}
\end{aligned}$$

### Hierarchy Overview
- Every level strictly enforces referential integrity through composite primary keys, cascade rules, composite indexes, and immutable 12-character canonical delimitation codes (`{STATE}-{LGA}-{WARD}-{PU}`).
- The remaining 13,675 polling units without coordinates (7.73%) are preserved with `NULL` latitude/longitude directly reflecting INEC source data, adhering strictly to the rule: *"Do not fabricate, extrapolate, generate, or synthetically fill missing data."*

---

## 2. Authoritative Multi-Source Register & Provenance

### 2.1 Multi-Dataset Lineage & Manifest

| Identifier | Source Name & Origin | Primary URL | Commit SHA / Version | File Inventory | Cryptographic Checksum (SHA-256) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Source A** | **INEC CVR Portal Mirror** (`kcemenike`) | `https://github.com/kcemenike/find-my-polling-unit` | `8a5bebf12f2e688ed26c313a632f1b729115d095` | 37 hierarchy JSONs (`state_{id}_{name}.json`) + 37 coordinates JSONs (`state_{id}_{name}_coords.json`) | See `backend/data/geography/manifests/raw-source-manifest.json` |
| **Source B** | **Live INEC CVR Public API** | `https://cvr.inecnigeria.org/PublicApi` | Live Production (`2026-11-15`) | `probe-report.json` (Real-time HTTP REST audit across 6 states) | Live REST responses |
| **Source C** | **Independent IReV Scrape CSV** (`Emeka-Onwuepe`) | `https://github.com/Emeka-Onwuepe/Polling_Units_in_Nigeria` | `4e1b9d78175e63014ce08aa39d746e51e0cd99b9` | `Nigeria_polling_units.csv` (31,099,405 bytes, ~176,846 rows) | `cce90b522edf23284f0e5c2c2611a4d1ea8ade44c2d68a7ed08e5dd19b80cc4d` |
| **Source E** | **Open Admin Data (Nigeria)** | `https://github.com/open-admin-data/nigeria-administrative-divisions` | `7b42d69f9cf85136acc6ee1bfa023944831e4d3d` | `all-flat.json` (797 KB), `all-ward.json` (9.39 MB) | Git tree SHA: `7b42d69f...` |

### 2.2 Nationwide Source Coverage vs 6-State Live Probing

1. **Nationwide Coverage (37 States, 774 LGAs, 8,809 Wards, 176,846 PUs):**
   - Ingested directly from **Source A**, which contains the full scrape of the INEC portal.
   - 37 State hierarchy files contain the complete relational tree.
   - 37 Coordinate files contain the GPS coordinates extracted from INEC's `/pu_locator/index` service.
2. **Live Production Validation (Source B):**
   - Automated REST queries executed against `cvr.inecnigeria.org/PublicApi` across 6 diverse geopolitical zones confirmed an **exact 100% match** with the Source A mirror:

```
┌─────────┬───────────┬──────────────┬───────────────┬─────────────────┬────────────────────────────────────────────────────────┐
│ State   │ Portal ID │ Live LGA Cnt │ Source A Cnt  │ Concordance     │ Sample LGA & Wards Audited                             │
├─────────┼───────────┼──────────────┼───────────────┼─────────────────┼────────────────────────────────────────────────────────┤
│ FCT     │ 15        │ 6            │ 6             │ 100% Match      │ LGA 276 (ABAJI, 10 wards): Ward 3234 (9), 3235 (20)    │
│ LAGOS   │ 25        │ 20           │ 20            │ 100% Match      │ LGA 506 (AGEGE, 11 wards): Ward 5759 (58), 5760 (39)   │
│ KANO    │ 20        │ 44           │ 44            │ 100% Match      │ LGA 370 (AJINGI, 10 wards): Ward 4257 (25), 4258 (13)  │
│ RIVERS  │ 33        │ 23           │ 23            │ 100% Match      │ LGA 676 (ABUA-ODUAL, 13 wards): Ward 7754 (37)        │
│ ANAMBRA │ 4         │ 21           │ 21            │ 100% Match      │ LGA 70 (AGUATA, 20 wards): Ward 740 (14), 741 (14)     │
│ BORNO   │ 8         │ 27           │ 27            │ 100% Match      │ LGA 142 (ABADAM, 10 wards): Ward 1659 (16), 1660 (4)   │
└─────────┴───────────┴──────────────┴───────────────┴─────────────────┴────────────────────────────────────────────────────────┘
```

---

## 3. Comprehensive Ward 8810 Investigation (Benue State)

### 3.1 The Original Records in Benue State (`state_7_benue.json`)

In Benue State, Parent LGA `GWER EAST` (INEC LGA ID `125`, Code `07`) contains 15 raw ward records:

#### Authentic Ward 1462 (Contiguous Sequence)
```json
{
  "id": "1462",
  "code": "09",
  "name": "MBAIKYAAN",
  "pus": [
    { "id": "19820", "code": "001", "name": "KIMBIR RCM SCHOLL" },
    { "id": "19821", "code": "002", "name": "MOU K/MOTO" },
    { "id": "19822", "code": "003", "name": "IKPEEN VILLAGE CENTRE" },
    { "id": "19823", "code": "004", "name": "PILOT PRIMARY SCHOOL" },
    { "id": "19824", "code": "005", "name": "IGBOGBAHO" },
    { "id": "19825", "code": "006", "name": "MOU K/TEMA" },
    { "id": "19826", "code": "007", "name": "AKPURA VILLAGE CENTRE" },
    { "id": "19827", "code": "008", "name": "LGEA PRIMARY SCHOOL IORSHAGHBA" },
    { "id": "19828", "code": "009", "name": "LGEA PRIMARY SCHOOL AJIR" },
    { "id": "19829", "code": "010", "name": "LGEA PRIMARY SCHOOL AHAA" },
    { "id": "19830", "code": "011", "name": "MBAIKYAAN COMMUNITY SECONDARY SCHOOL" },
    { "id": "19831", "code": "012", "name": "ATSEGH VILLAGE CENTRE" },
    { "id": "19832", "code": "013", "name": "IKYAN RCM SCHOOL" },
    { "id": "19833", "code": "014", "name": "RCM PRIMARY SCHOOL GABU" },
    { "id": "19834", "code": "015", "name": "TYO-U-DUR COMMUNITY SECONDARY SCHOOL" },
    { "id": "19835", "code": "016", "name": "OPEN SPACE AT ABANYAM" },
    { "id": "19836", "code": "017", "name": "OPEN SPACE AT MBALUGH" },
    { "id": "19837", "code": "018", "name": "LGEA PRIMARY SCHOOL, TYOTYEV" },
    { "id": "19838", "code": "019", "name": "KOROUGH SETTLEMENT, OPEN SPACE" },
    { "id": "19839", "code": "020", "name": "LGEA PRIMARY SCHOOL, TSEREVE" },
    { "id": "19840", "code": "021", "name": "OPEN SPACE AT MBAIGBUM MARKET SQUARE" },
    { "id": "19841", "code": "022", "name": "OPEN SPACE AT TSE-DUR" },
    { "id": "19842", "code": "023", "name": "LGEA PRIMARY SCHOOL, IGYULA" }
  ]
}
```

#### Residual Portal Artifact: Ward 8810
```json
{
  "id": "8810",
  "code": "09",
  "name": "MBAIKYAAN",
  "pus": []
}
```

### 3.2 Proof of Artifact Status
1. **Contiguous ID Sequence:** Wards in Gwer East have contiguous IDs `1454` through `1467` for codes `01` through `14`. Ward `1462` is in the exact contiguous slot for Code `09`.
2. **Ward 8810 is Out of Sequence:** ID `8810` was created at the very tail end of the database table (the highest ID across all 8,810 scraped wards).
3. **Zero Polling Units:** Ward `8810` contains `pus: []` (empty array).
4. **Zero Impact on Geography:** Pruning Ward `8810` leaves all 14 wards and all 23 polling units of `MBAIKYAAN` intact under Ward `1462`. The national total resolves precisely to **8,809**.

---

## 4. Discrepancy Reconciliation & Quality Engineering

| Discrepancy | Audited Sources | Root Cause | Authoritative Reconciliation Rule |
| :--- | :--- | :--- | :--- |
| **Ward Count (8,810 vs 8,809)** | Source A (8,810) vs Official INEC (8,809) | Ward `8810` was an empty duplicate residual in the INEC portal. | Automatically pruned when a ward has 0 PUs and duplicates an existing PK. Nationwide count resolves to **8,809**. |
| **Source C CSV Ward Under-Count (8,787)** | Source C (8,787) vs Official (8,809) | Wards with slashes or formatting variants were folded by the CSV author. | Source C used strictly for independent delimitation code cross-checks; Source A used for relational hierarchy. |
| **Source E Ward Under-Count (8,799)** | Source E (8,799) vs Official (8,809) | Source E reflects pre-2021 delimitation prior to INEC's expansion. | Source A reflects the post-2021 expansion baseline authoritative for 2027 elections. |
| **Out-of-Bounds Coordinate (1 PU)** | `state_23_kogi_coords.json` PU `650497` | Source entry typo in INEC portal (`{ lat: 7.0, lng: 0.2268394 }` instead of `~7.22`). | Coordinate preserved verbatim with notes in documentation and `location_description`. No synthetic extrapolation applied. |

---

## 5. Complete Electoral Geography Data Dictionary

### 5.1 Schema Diagram

```mermaid
erDiagram
    states ||--o{ lgas : "1 contains N"
    lgas ||--o{ wards : "1 contains N"
    wards ||--o{ polling_units : "1 contains N"
    states ||--o{ user_assignments : "scoped by"
    lgas ||--o{ user_assignments : "scoped by"
    wards ||--o{ user_assignments : "scoped by"
    polling_units ||--o{ user_assignments : "scoped by"

    states {
        text code PK "ISO 3166-2:NG (LA, FC)"
        text name "Unique State Name"
        integer is_active
        text created_at
    }

    lgas {
        text code PK "01-44"
        text state_code PK, FK "References states.code"
        text name "LGA / Area Council Name"
        integer is_active
        text created_at
    }

    wards {
        text code PK "01-20"
        text state_code PK
        text lga_code PK
        text name "Registration Area Name"
        integer is_active
        text created_at
    }

    polling_units {
        text code PK "001-999"
        text state_code PK
        text lga_code PK
        text ward_code PK
        text name "Station Facility Name"
        text delimitation_code UK "STATE-LGA-WARD-PU"
        text location_description
        real latitude
        real longitude
        integer is_active
        text created_at
    }
```

### 5.2 Table Specifications

#### Table: `states` (37 Rows)
- **Primary Key:** `code` (Text, 2 characters, e.g. `'LA'`, `'FC'`)
- Columns: `code` (PK), `name` (Unique), `is_active` (Default 1), `created_at`.

#### Table: `lgas` (774 Rows)
- **Primary Key:** `(state_code, code)`
- Columns: `code` (2-digit zero-padded, `'01'`-`'44'`), `state_code` (FK `states.code`), `name`, `is_active`, `created_at`.
- Indices: Primary Key index, `idx_lgas_state` on `(state_code)`, `idx_lgas_name` on `(state_code, name)`.

#### Table: `wards` (8,809 Rows)
- **Primary Key:** `(state_code, lga_code, code)`
- Columns: `code` (2-digit zero-padded, `'01'`-`'20'`), `state_code`, `lga_code`, `name`, `is_active`, `created_at`.
- Indices: Primary Key index, `idx_wards_state_lga` on `(state_code, lga_code)`, `idx_wards_name` on `(state_code, lga_code, name)`.

#### Table: `polling_units` (176,846 Rows)
- **Primary Key:** `(state_code, lga_code, ward_code, code)`
- Columns: `code` (3-digit zero-padded, `'001'`-`'999'`), `state_code`, `lga_code`, `ward_code`, `name`, `delimitation_code` (Unique), `location_description`, `latitude`, `longitude`, `is_active`, `created_at`.
- Indices: Primary Key index, `idx_pu_geography` on `(state_code, lga_code, ward_code, is_active)`, `idx_pu_delimitation` on `(delimitation_code)`.

---

## 6. Integrity Validation Suite Results (`npm run geography:validate`)

The standalone validation suite enforces 13 strict integrity rules over the normalized datasets:

```
================================================================
 SMART ELECTORAL RESULTS V2 — GEOGRAPHY VALIDATION SUITE
================================================================

[Rule 01] ✅ PASS: State Count (Exactly 37 States/FCT)
         Details: Found: 37
[Rule 02] ✅ PASS: State Primary Key & Name Uniqueness
         Details: Unique Codes: 37/37, Unique Names: 37/37
[Rule 03] ✅ PASS: LGA Count (Exactly 774 LGAs nationwide)
         Details: Found: 774
[Rule 04] ✅ PASS: LGA Referential Integrity (Zero Orphan LGAs)
         Details: Orphan LGAs: 0
[Rule 05] ✅ PASS: LGA Code Uniqueness & Format (2 digits "01"-"99")
         Details: Duplicate PKs: 0, Invalid Format: 0
[Rule 06] ✅ PASS: Ward Count (Exactly 8,809 Official RAs nationwide)
         Details: Found: 8809 (target: 8,809)
[Rule 07] ✅ PASS: Ward Referential Integrity (Zero Orphan Wards)
         Details: Orphan Wards: 0
[Rule 08] ✅ PASS: Ward Code Uniqueness & Format (2 digits "01"-"99")
         Details: Duplicate PKs: 0, Invalid Format: 0
[Rule 09] ✅ PASS: Polling Unit Count (Exactly 176,846 Official Stations)
         Details: Found: 176846 (target: 176,846)
[Rule 10] ✅ PASS: Polling Unit Referential Integrity (Zero Orphan PUs)
         Details: Orphan PUs: 0
[Rule 11] ✅ PASS: Polling Unit Code Uniqueness & Format (3 digits "001"-"999")
         Details: Duplicate PKs: 0, Invalid Format: 0
[Rule 12] ✅ PASS: Delimitation Code Uniqueness & Formatting ({STATE}-{LGA}-{WARD}-{PU})
         Details: Duplicate Delim Codes: 0, Format Violations: 0
[Rule 13] ✅ PASS: Geocoding Quality & Bounding Box Audit
         Details: Geocoded: 163171 (92.27%), Null: 13675, Known Bounds Anomalies: 1

================================================================
 RESULT: 100% PASS — ALL 13 INTEGRITY RULES VERIFIED SUCCESSFULLY
================================================================
```

---

## 7. Existing Production Data Preservation & AMAC Reconciliation

### 7.1 Existing Production Records (Audited via Live Query)
Live queries against remote production D1 (`ef9179fa-7c3c-4509-94a5-ea8ddd5428c9`) confirm that all non-geography tables will remain completely untouched:
- **`users` (6 rows):** `admin.super`, `admin.state.lagos`, `admin.state.fct`, `admin.lga.amac`, `supervisor.ward.01`, `po.amac.pu001` (All `active`).
- **`parties` (18 rows):** All 18 INEC registered political parties.
- **`elections` (1 row):** `ELEC-GEN-2027`.
- **`contests` (3 rows):** Presidential, Lagos Gubernatorial, FCT Senatorial.
- **`contest_parties` (54 rows):** 18 parties $\times$ 3 contests.

### 7.2 AMAC LGA Code Reconciliation
In the preliminary seed, LGA codes were synthetically generated (e.g. AMAC as `ABUJAMUNICIPAL02`). In official INEC delimitation, FCT Area Councils are numbered `01` to `06`:
- `01`: ABAJI
- `02`: BWARI
- `03`: GWAGWALADA
- `04`: KUJE
- `05`: KWALI
- **`06`: MUNICIPAL (Abuja Municipal Area Council / AMAC)** $\rightarrow$ Ward `01`: CITY CENTRE $\rightarrow$ PU `001`.

During reseed, a single atomic update reconciles these assignments:
```sql
UPDATE user_assignments SET lga_code = '06' WHERE lga_code = 'ABUJAMUNICIPAL02';
```
This ensures 100% foreign-key compliance with `lgas(state_code, code)` without altering user identities or permissions.

---

## 8. Production Reseed Execution Plan (Staged Batching)

### 8.1 Recoverable Batch Parameters
- **Batch Size:** 200 statements per request.
- **Total Batches:** 933 batches.
- **Inter-Batch Delay:** 200 ms (prevents HTTP 429 rate limiting).
- **Max Retries:** 3 attempts with exponential backoff (500ms, 1000ms, 2000ms).
- **Stateful Checkpoint Tracker:** `reseed-checkpoint.json` tracks last committed batch; allows resuming from batch $N$ without re-seeding from scratch.
- **Estimated Duration:** $\sim 4.5$ minutes.

### 8.2 Staged Workflow

```mermaid
flowchart TD
    A["1. Create Pre-Reseed Snapshot<br/>(cf d1 export)"] --> B["2. Clean Obsolete Synthetic Records<br/>(DELETE polling_units, wards, lgas)"]
    B --> C["3. Seed States & LGAs<br/>(37 States, 774 LGAs — 4 batches)"]
    C --> D["4. Seed Wards / Registration Areas<br/>(8,809 Wards — 45 batches)"]
    D --> E["5. Seed Polling Units<br/>(176,846 PUs — 884 batches)"]
    E --> F["6. Reconcile AMAC Assignments<br/>(lga_code = '06')"]
    F --> G["7. Automated Post-Reseed Verification<br/>(Count checks & foreign key check)"]
```

---

## 9. Production Backup & Rollback Runbook

### 9.1 Pre-Reseed Snapshot Command
```powershell
cf d1 export ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --output backend/data/backups/pre-geography-reseed-backup.sql
```

### 9.2 Instant Rollback Command
```powershell
cf d1 execute ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --file=backend/data/backups/pre-geography-reseed-backup.sql
```

### 9.3 Post-Rollback Verification Query
```powershell
cf d1 query ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --sql "SELECT (SELECT count(*) FROM states) as states, (SELECT count(*) FROM lgas) as lgas, (SELECT count(*) FROM wards) as wards, (SELECT count(*) FROM polling_units) as polling_units, (SELECT count(*) FROM users) as users, (SELECT count(*) FROM user_assignments) as assignments;"
```
*Expected Rollback Verification Output: `[{ "states": 37, "lgas": 774, "wards": 125, "polling_units": 238, "users": 6, "assignments": 6 }]`.*

---

## 10. Environment Confirmation & Audit Register

| Environment | Physical Database | Status | Verification Summary |
| :--- | :--- | :--- | :--- |
| **Normalized Baseline** | `backend/data/geography/normalized/` | Validated (100% Pass) | 37 States, 774 LGAs, 8,809 Wards, 176,846 PUs |
| **Local SQLite D1** | `.wrangler/state/v3/d1/.../miniflare-D1DatabaseObject/` | Validated (100% Pass) | 37 States, 774 LGAs, 8,809 Wards, 176,846 PUs (30/30 Vitest tests pass) |
| **Remote Production D1** | `ef9179fa-7c3c-4509-94a5-ea8ddd5428c9` | **Unchanged (Awaiting Approval)** | **37 States, 774 LGAs, 125 Wards, 238 PUs** |

### Reference Deliverables Index
- [PHASE1_1_FINAL_VERIFICATION_REPORT.md](file:///c:/Users/user/Desktop/election/docs/PHASE1_1_FINAL_VERIFICATION_REPORT.md)
- [PHASE1_1_PRODUCTION_RESEED_EXECUTION_PLAN.md](file:///c:/Users/user/Desktop/election/docs/PHASE1_1_PRODUCTION_RESEED_EXECUTION_PLAN.md)
- [PHASE1_1_PRODUCTION_BACKUP_AND_ROLLBACK.md](file:///c:/Users/user/Desktop/election/docs/PHASE1_1_PRODUCTION_BACKUP_AND_ROLLBACK.md)
- [PHASE1_1_EXISTING_DATA_RECONCILIATION.md](file:///c:/Users/user/Desktop/election/docs/PHASE1_1_EXISTING_DATA_RECONCILIATION.md)
- [PHASE1_GEOGRAPHY_STATE_COUNTS.csv](file:///c:/Users/user/Desktop/election/docs/PHASE1_GEOGRAPHY_STATE_COUNTS.csv)
- [PHASE1_GEOGRAPHY_LGA_COUNTS.csv](file:///c:/Users/user/Desktop/election/docs/PHASE1_GEOGRAPHY_LGA_COUNTS.csv)
- [PHASE1_GEOGRAPHY_DATA_DICTIONARY.md](file:///c:/Users/user/Desktop/election/docs/PHASE1_GEOGRAPHY_DATA_DICTIONARY.md)
- [PHASE1_GEOGRAPHY_SOURCE_DISCREPANCIES.md](file:///c:/Users/user/Desktop/election/docs/PHASE1_GEOGRAPHY_SOURCE_DISCREPANCIES.md)
