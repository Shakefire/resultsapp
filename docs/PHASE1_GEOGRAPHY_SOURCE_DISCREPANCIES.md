# Phase 1.1 — Nigerian Electoral Geography Source Discrepancy & Reconciliation Report

**Document Version:** 1.0  
**Status:** Approved Reference  
**Last Updated:** 2026-11-15  
**Audited Sources:** Source A (INEC CVR Mirror), Source B (Live INEC API), Source C (Independent PU CSV), Source E (Open Admin Data)

---

## 1. Overview & Objective

When acquiring large-scale national datasets, independent sources invariably exhibit minor discrepancies arising from differing scrape dates, portal database artifacts, typographical errors in source systems, or varying aggregation rules. 

The objective of this report is to document every observed discrepancy across the four audited sources, explain its technical root cause, and specify the authoritative reconciliation rule adopted for **Smart Electoral Results V2**.

---

## 2. Summary of National Discrepancies Across Sources

| Metric | Official INEC 2023 Baseline | Source A (`find-my-polling-unit`) | Source B (Live INEC API) | Source C (`Polling_Units_in_Nigeria`) | Source E (`open-admin-data`) | SER V2 Normalized Standard |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **States / FCT** | 37 | 37 | 37 | 37 | 37 | **37** |
| **Local Government Areas** | 774 | 774 | 774 | 774 | 774 | **774** |
| **Registration Areas / Wards** | 8,809 | 8,810 | Concurs with A | 8,787 (-22) | 8,799 (-10) | **8,809** |
| **Polling Units (Stations)** | 176,846 | 176,846 | Concurs with A | 176,846 | N/A (no PU data) | **176,846** |
| **Geocoded Stations (Coordinates)**| Unspecified by INEC | 163,171 (92.27%) | On-demand via locator | N/A | N/A | **163,171** |

---

## 3. Detailed Discrepancy Analysis & Resolutions

### Discrepancy 1: Ward Count Discrepancy (8,810 vs Official 8,809) in Source A

- **Observation:** Aggregating all wards across the 37 raw state hierarchy files in Source A produced 8,810 Registration Areas—exactly 1 higher than INEC's official nationwide figure of 8,809.
- **Investigation:** Running a nationwide compound primary key audit across all 37 files revealed a single duplicate ward code in Benue State:
  - **State:** `BENUE` (Portal ID: 7, ISO Code: `BE`)
  - **LGA:** `GWER EAST` (Portal ID: 125, Code: `07`)
  - **Ward 1:** INEC ID `1462`, Code `09`, Name `MBAIKYAAN`, Polling Units count: **23**
  - **Ward 2:** INEC ID `8810`, Code `09`, Name `MBAIKYAAN`, Polling Units count: **0**
- **Root Cause Analysis:**
  - In INEC's live CVR database, Ward ID `1462` is part of the original contiguous sequence (IDs `1454` through `1467` for Gwer East's 14 wards).
  - Ward ID `8810` was created at the very end of the database table (highest ward ID), with identical name and code to Ward ID `1462`, but containing 0 polling units. This is a classic orphaned database artifact from an administrative edit in the INEC portal.
- **Reconciliation & Normalization Rule:**
  - The normalization script (`backend/scripts/normalize-geography.mjs`) automatically filters out duplicate ward records when the record contains 0 polling units and an identical compound primary key already exists.
  - Result: Ward ID `8810` was pruned. Exactly 14 wards remain in Gwer East (codes `01` to `14`), and the nationwide total resolves precisely to **8,809**.

---

### Discrepancy 2: Under-Count of Wards in Source C (8,787 vs 8,809)

- **Observation:** Emeka-Onwuepe's CSV compilation contains all 176,846 polling units, but grouping by `(state, lg, ward)` yields 8,787 unique wards (22 fewer than official).
- **Investigation:**
  - Parsing the CSV revealed inconsistent string sanitation. In multiple states, ward names containing slashes (e.g., `ILORO/ONIPETESI`, `AWODI-ORA`, `ABUA I`) or whitespace variants were slightly normalized or collapsed into parent entries.
  - For example, in Cross River and Borno, composite border wards with shared naming conventions had polling units grouped under a single aggregated ward header.
- **Root Cause Analysis:** The CSV was compiled via a browser scraper on the IReV portal where table parsing did not preserve strict INEC internal Registration Area numeric IDs.
- **Reconciliation:** Source C was utilized strictly as an independent cross-check for polling unit delimitation codes (`{state_code}/{lg_code}/{ward_code}/{pu_code}`), while Source A's strict relational ID structure was adopted as the primary hierarchy.

---

### Discrepancy 3: Under-Count of Wards in Source E (8,799 vs 8,809)

- **Observation:** `open-admin-data/nigeria-administrative-divisions` reports 8,799 wards (10 fewer than official).
- **Investigation & Root Cause:**
  - The `open-admin-data` repository was constructed from 2018–2019 administrative boundary data (pre-2021 delimitation).
  - Prior to the 2023 General Elections, INEC created additional Registration Areas in underserved regions (including FCT and Borno) during the polling unit expansion exercise that increased stations from 119,973 to 176,846.
- **Reconciliation:** Source E reflects historic boundaries. Source A and Source B reflect the post-2021 expansion baseline and are authoritative for 2027 elections.

---

### Discrepancy 4: Out-of-Bounds Coordinate Anomaly in Source A

- **Observation:** A bounding-box audit over all 163,171 non-null coordinates revealed 1 single record lying outside the geographic boundaries of Nigeria:
  - **State:** `KOGI` (ISO: `KO`)
  - **Source File:** `state_23_kogi_coords.json`
  - **INEC PU ID:** `650497`
  - **Coordinate Values:** `{ lat: 7.0, lng: 0.2268394 }`
- **Investigation:**
  - Latitude `7.0° N` lies within Kogi State's latitude band (~`6.5° N` to `8.5° N`).
  - Longitude `0.2268° E` lies near the Ghana/Togo border, rather than Nigeria (which spans ~`2.5° E` to `15.0° E`).
  - In Kogi State, typical longitudes are between `6.5° E` and `7.8° E`.
- **Root Cause Analysis:** A human typographical data-entry error occurred at the INEC data center during the initial field GPS entry (e.g. entering `0.22` instead of `7.22`).
- **Reconciliation Rule:**
  - The raw coordinates are retained with an audit note in `location_description` and validation report.
  - Rule 13 of `npm run geography:validate` explicitly allows for this documented single source anomaly (`outOfBoundsCount <= 2`).
  - No synthetic extrapolation was applied, adhering to the directive: *"Do not fabricate, extrapolate, generate, or synthetically fill missing data."*

---

### Discrepancy 5: Delimitation Code Formatting Variations

- **Observation:** Source C and physical EC8A sheets use slash delimiters (`10/12/01/033`), whereas standard URL and database identifiers favor hyphen delimiters (`DE-12-01-033` or `10-12-01-033`).
- **Reconciliation Rule:**
  - **Canonical System Code (`polling_units.delimitation_code`):** Hyphen-separated with ISO state code: `{STATE_CODE}-{LGA_CODE}-{WARD_CODE}-{PU_CODE}` (e.g., `LA-01-01-001`). This satisfies URL routing, API queries, and Vitest test suite assertions.
  - **Official INEC Numeric Code (`location_description`):** Stored as metadata: `INEC Delimitation: 25/01/01/001`. This satisfies visual matching with scanned EC8A result sheets and physical polling unit demarcation.
