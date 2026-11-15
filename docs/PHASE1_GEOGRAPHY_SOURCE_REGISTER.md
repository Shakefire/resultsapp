# Phase 1.1 — Nigerian Electoral Geography Source Register

**Document Version:** 1.0  
**Status:** Approved Reference  
**Last Updated:** 2026-11-15  
**Target Database:** Cloudflare D1 (`ef9179fa-7c3c-4509-94a5-ea8ddd5428c9`)

---

## 1. Executive Summary

This register catalogs all primary, secondary, cross-check, and live verification data sources acquired, audited, and processed for **Smart Electoral Results V2 Phase 1.1**. The objective of this phase is to replace the preliminary geography dataset (125 wards, 238 polling units) with the complete, nationwide Nigerian electoral geography hierarchy:

$$\text{State / FCT (37)} \longrightarrow \text{LGA (774)} \longrightarrow \text{Registration Area / Ward (8,809)} \longrightarrow \text{Polling Unit (176,846)}$$

All data was directly cloned or probed from public repositories and official endpoints, verified via SHA-256 cryptographic checksums, and normalized without synthetic generation or extrapolation.

---

## 2. Source Register & Provenance Matrix

| Identifier | Source Name | Custodian / Author | Primary URL / Repository | Acquisition Method | Commit SHA / Version | Acquisition Date | File Size & Checksum |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Source A** | **INEC CVR Portal Mirror** | Kenechi C. Emenike (`kcemenike`) | `https://github.com/kcemenike/find-my-polling-unit` | Git Clone | `8a5bebf12f2e688ed26c313a632f1b729115d095` | 2026-11-15 | 37 hierarchy JSONs (11.8 MB), 37 coords JSONs (7.8 MB) |
| **Source B** | **Live INEC CVR Public API** | Independent National Electoral Commission (INEC) | `https://cvr.inecnigeria.org/PublicApi/` | HTTP REST Probing | Live Production (`2026-11-15`) | 2026-11-15 | Real-time responses recorded in `probe-report.json` |
| **Source C** | **Independent Polling Units CSV** | Emeka Onwuepe (`Emeka-Onwuepe`) | `https://github.com/Emeka-Onwuepe/Polling_Units_in_Nigeria` | Git Clone | `4e1b9d78175e63014ce08aa39d746e51e0cd99b9` | 2026-11-15 | `Nigeria_polling_units.csv` (31,099,405 bytes, SHA-256: `cce90b52...`) |
| **Source D** | **HDX / World Bank Administrative Boundaries** | OCHA / HDX / eHealth Africa | `https://data.humdata.org/dataset/cod-ab-nga` | Direct Reference | 2018 Administrative Baseline | 2026-11-15 | Boundary cross-check reference |
| **Source E** | **Open Admin Data (Nigeria)** | Open Admin Data Project | `https://github.com/open-admin-data/nigeria-administrative-divisions` | Git Clone | `7b42d69f9cf85136acc6ee1bfa023944831e4d3d` | 2026-11-15 | `all-flat.json` (797 KB), `all-ward.json` (9.39 MB) |

---

## 3. Detailed Source Profiles

### Source A: INEC CVR Portal Mirror (`kcemenike/find-my-polling-unit`)
- **Origin & Description:** Complete national scrape of the INEC Continuous Voter Registration (CVR) portal (`cvr.inecnigeria.org`) and PU locator service.
- **Repository Path:** `backend/data/geography/source/inec-cvr-mirror/repo/`
- **Data Structure:**
  - 37 State hierarchy files: `state_{id}_{name}.json`. Hierarchy: `State` $\rightarrow$ `LGAs` $\rightarrow$ `Wards` $\rightarrow$ `Polling Units`.
  - 37 State coordinate files: `state_{id}_{name}_coords.json`. Keyed by INEC internal polling unit ID mapping to `{ lat: float, lng: float }`.
  - Python scraper source: `scrape_inec.py`.
- **License:** Open Source (MIT-compatible community repository).
- **Audit Findings:**
  - Total States: 37
  - Total LGAs: 774
  - Total Polling Units: **176,846** (100% of official nationwide polling stations).
  - Geocoded Polling Units: **163,171** (92.27% coverage with valid coordinates).
  - Total Polling Units with null coordinates: 13,675 (7.73%, as originally registered in INEC portal).
  - Wards in raw files: 8,810 (contained 1 duplicate phantom entry in Benue state, Ward 8810, resolved during normalization).
- **Verdict:** **Primary authoritative baseline** for V2 electoral geography hierarchy and geocoding.

---

### Source B: Live INEC CVR Public API (`cvr.inecnigeria.org/PublicApi`)
- **Origin & Description:** Live public endpoints exposed by INEC Nigeria for voter registration lookup:
  - `GET /PublicApi/lgas/1/Search?data[Search][state_id]={stateId}`
  - `GET /PublicApi/wards/1/Search?data[Search][local_government_id]={lgaId}`
  - `GET /PublicApi/pus/1/Search?data[Search][registration_area_id]={wardId}`
- **Repository Path:** `backend/data/geography/source/inec-live-api/probe-report.json`
- **Audit Findings:**
  - Probed across 6 geographically and politically diverse states: FCT (ID: 15), Lagos (ID: 25), Kano (ID: 20), Rivers (ID: 33), Anambra (ID: 4), Borno (ID: 8).
  - 100% concordance between live INEC API responses and Source A hierarchy files:
    - FCT: 6 LGAs (Live: 6, Source A: 6) — 100% Match
    - Lagos: 20 LGAs (Live: 20, Source A: 20) — 100% Match
    - Kano: 44 LGAs (Live: 44, Source A: 44) — 100% Match
    - Rivers: 23 LGAs (Live: 23, Source A: 23) — 100% Match
    - Anambra: 21 LGAs (Live: 21, Source A: 21) — 100% Match
    - Borno: 27 LGAs (Live: 27, Source A: 27) — 100% Match
  - Verified code structures: 2-digit zero-padded LGA codes (`01`-`44`), 2-digit zero-padded Ward codes (`01`-`20`), 3-digit zero-padded PU codes (`001`-`087`).
- **Verdict:** Confirms that Source A is an uncorrupted, authentic mirror of the live INEC CVR database.

---

### Source C: Independent Polling Units CSV (`Emeka-Onwuepe/Polling_Units_in_Nigeria`)
- **Origin & Description:** Independent CSV compilation scraped from the INEC Election Result Viewing Portal (IReV) during the 2023 General Elections.
- **Repository Path:** `backend/data/geography/source/independent-pu-csv/repo/Nigeria_polling_units.csv`
- **Audit Findings:**
  - File Size: 31,099,405 bytes (31.1 MB).
  - SHA-256: `cce90b522edf23284f0e5c2c2611a4d1ea8ade44c2d68a7ed08e5dd19b80cc4d`.
  - Header: `state, lg, ward, state_code, lg_code, ward_code, pu_code, code, location, ward_des, lg_des, senatorial, house_of_rep`.
  - Total Polling Unit rows: 176,846.
  - Contains delimitation code column formatted as `{state_code}/{lg_code}/{ward_code}/{pu_code}` (e.g. `10/12/01/033`).
  - Contains senatorial district and federal constituency mappings.
- **Verdict:** Used for independent secondary cross-verification of delimitation codes and constituency names.

---

### Source E: Open Admin Data (`open-admin-data/nigeria-administrative-divisions`)
- **Origin & Description:** Structured open-source administrative divisions database for Nigeria.
- **Repository Path:** `backend/data/geography/source/administrative-cross-check/repo/`
- **Audit Findings:**
  - States: 37
  - LGAs: 774
  - Wards: 8,799 (reflects pre-2021 delimitation prior to INEC's registration area expansion to 8,809).
- **Verdict:** Validated LGA naming conventions and state boundaries.

---

## 4. Cryptographic Checksum Registry

### Raw Source Files (Sample of Key Baselines)

| File Path | Size (Bytes) | SHA-256 Checksum |
| :--- | :--- | :--- |
| `source/independent-pu-csv/repo/Nigeria_polling_units.csv` | 31,099,405 | `cce90b522edf23284f0e5c2c2611a4d1ea8ade44c2d68a7ed08e5dd19b80cc4d` |
| `source/inec-cvr-mirror/repo/inec_scraped/state_25_lagos.json` | 986,527 | `b299e51c8e19c9085ecabdaec6382ea0f4d3ff5e0c5d5e2e873dcbff85333f2b` |
| `source/inec-cvr-mirror/repo/inec_scraped/state_25_lagos_coords.json` | 647,025 | `496bfa87950c4dbce31fec22a7ae782fcdd4a9ecae3ee43f25608d13b4fa817a` |
| `source/inec-cvr-mirror/repo/inec_scraped/state_15_fct.json` | 239,944 | `85a9df6ce8cb12353381aeb9ec407ff7cfa5572ec1eb8152cbe9b7d5bf636306` |
| `source/inec-cvr-mirror/repo/inec_scraped/state_15_fct_coords.json` | 137,847 | `e439545ca80946261c1df7976e1f0e47012015fa2566ecbda2ec1c828ca1ff85` |
| `source/inec-cvr-mirror/repo/inec_scraped/state_20_kano.json` | 896,076 | `f949c258380e2d5ec92f15e8cbb6209ee85f0ef12ea2687bf4cbbff4f9ee9f14` |
| `source/inec-cvr-mirror/repo/inec_scraped/state_20_kano_coords.json` | 550,224 | `a61621379bb5eeffcf968eb41961e93899fe0bfcfc3f8f19253457a1b6a37452` |

### Normalized Delivery Artifacts

| Normalized File Path | Size (Bytes) | SHA-256 Checksum |
| :--- | :--- | :--- |
| `backend/data/geography/normalized/states.ndjson` | 1,593 | `d146eeada3db6f278e0f8098c36cc6ec408b50851f5ae74e92fa81c4056dedbf` |
| `backend/data/geography/normalized/lgas.ndjson` | 47,686 | `5de549d61faed5e4a2cb1a9fbf7651648013c5a884ab9ec65d4188505fe8d7f2` |
| `backend/data/geography/normalized/wards.ndjson` | 692,828 | `ed021f6078b00f16b95ea39b62c176a1ebfbca6d1ca0d5afcda3cad6ca660ef4` |
| `backend/data/geography/normalized/polling_units.ndjson` | 42,815,390 | `f63b632cbdcaf4ee72958284e00e1a8255e5bbbb7a0387b33701a3180993dd25` |
| `backend/data/geography/normalized/states.json` | 2,483 | `e549ce6a549fc25a9f192a067e0eeb38a6aaeed000d15558d0090336c8b15547` |
| `backend/data/geography/normalized/lgas.json` | 70,908 | `2892923ca30beb60efa04346aea31db487196e1a3ea2ff508bc7cdd3e59ff17b` |
| `backend/data/geography/normalized/wards.json` | 1,009,954 | `9f13655da62f2c7118478ec25f4b2719f2fca24e7f689a5e349bcb5c0a878591` |
| `backend/data/geography/normalized/polling_units.json` | 54,487,228 | `e815eb115479c001e619493e1827337698b69cce53610aeed7d2a9c766b31be5` |

---

## 5. Storage and Directory Governance

The acquired sources and normalized datasets are strictly organised under `backend/data/geography/`:

```
backend/data/geography/
├── manifests/
│   ├── raw-source-manifest.json          # Complete inventory of raw downloads and SHA-256 hashes
│   └── normalized-data-manifest.json     # Checksums, sizes, and record counts of normalized files
├── normalized/
│   ├── lgas.json / lgas.ndjson           # 774 official LGAs
│   ├── polling_units.json / .ndjson      # 176,846 official Polling Units
│   ├── states.json / states.ndjson       # 37 States / FCT
│   └── wards.json / wards.ndjson         # 8,809 Registration Areas
├── source/
│   ├── administrative-cross-check/       # Source E (open-admin-data git clone)
│   ├── independent-pu-csv/               # Source C (Emeka-Onwuepe git clone)
│   ├── inec-cvr-mirror/                  # Source A (kcemenike git clone)
│   └── inec-live-api/                    # Source B (probe-report.json live API audit)
└── validation/
    ├── dry-run-report.json               # Local D1 dry-run execution report
    └── validation-report.json            # 13-rule test suite results
```
