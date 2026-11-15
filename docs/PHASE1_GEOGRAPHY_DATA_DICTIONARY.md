# Phase 1.1 — Nigerian Electoral Geography Data Dictionary

**Document Version:** 1.0  
**Status:** Approved Reference  
**Last Updated:** 2026-11-15  
**Target Schema:** `backend/src/database/schema/geography.ts`  
**Engine:** Cloudflare D1 (SQLite)

---

## 1. Electoral Geography Hierarchy Overview

The Smart Electoral Results V2 electoral geography hierarchy represents Nigeria's 4-tier delimitation architecture established by the Independent National Electoral Commission (INEC):

```
Level 1: Federal Republic of Nigeria
 └── States (36 Federal States + 1 Federal Capital Territory = 37 Entities)
      └── Local Government Areas / Area Councils (774 Entities)
           └── Registration Areas / Electoral Wards (8,809 Entities)
                └── Polling Units / Voting Stations (176,846 Entities)
```

Every level in the hierarchy strictly enforces referential integrity through compound primary keys, cascade rules, composite indexes, and immutable official delimitation codes.

---

## 2. Table Specifications

### 2.1 Table: `states`
Represents the 36 federating states of Nigeria and the Federal Capital Territory (FCT).

- **Primary Key:** `code` (Text, 2 characters)
- **Total Expected Rows:** 37

| Column Name | SQL Type | Constraints | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `code` | `TEXT(2)` | `PRIMARY KEY NOT NULL` | Standard 2-character ISO 3166-2:NG state code. Stable uppercase string identifier. | `'LA'`, `'FC'`, `'KN'`, `'RI'` |
| `name` | `TEXT` | `NOT NULL UNIQUE` | Official title-cased state name. | `'Lagos'`, `'Federal Capital Territory'` |
| `is_active` | `INTEGER` | `NOT NULL DEFAULT 1` | Operational flag. `1` = Active, `0` = Archived / Inactive. | `1` |
| `created_at` | `TEXT` | `NOT NULL DEFAULT (datetime('now'))` | ISO 8601 UTC creation timestamp. | `'2026-11-15 16:00:00'` |

#### Indices
- Primary Key index on `code`.
- Unique index on `name`.

---

### 2.2 Table: `lgas`
Represents the 774 constitutionally recognised Local Government Areas and FCT Area Councils.

- **Primary Key:** `(state_code, code)`
- **Total Expected Rows:** 774

| Column Name | SQL Type | Constraints | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `code` | `TEXT` | `NOT NULL` | Official 2-digit zero-padded INEC LGA code (`01` to `44`) within the parent state. | `'01'`, `'06'`, `'20'` |
| `state_code` | `TEXT(2)` | `NOT NULL REFERENCES states(code) ON DELETE CASCADE` | Foreign key referencing the parent state. | `'FC'`, `'LA'` |
| `name` | `TEXT` | `NOT NULL` | Canonical LGA / Area Council name. | `'MUNICIPAL'`, `'AGEGE'`, `'BWARI'` |
| `is_active` | `INTEGER` | `NOT NULL DEFAULT 1` | Operational flag. `1` = Active, `0` = Inactive. | `1` |
| `created_at` | `TEXT` | `NOT NULL DEFAULT (datetime('now'))` | ISO 8601 UTC creation timestamp. | `'2026-11-15 16:00:00'` |

#### Indices
- Primary Key index: `PRIMARY KEY (state_code, code)`.
- `idx_lgas_state`: Index on `(state_code)`.
- `idx_lgas_name`: Index on `(state_code, name)`.

---

### 2.3 Table: `wards`
Represents the 8,809 Registration Areas (RAs) / Electoral Wards.

- **Primary Key:** `(state_code, lga_code, code)`
- **Total Expected Rows:** 8,809

| Column Name | SQL Type | Constraints | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `code` | `TEXT` | `NOT NULL` | Official 2-digit zero-padded INEC Registration Area code (`01` to `20`) within the parent LGA. | `'01'`, `'05'`, `'12'` |
| `state_code` | `TEXT(2)` | `NOT NULL` | State code of parent LGA. | `'FC'`, `'LA'` |
| `lga_code` | `TEXT` | `NOT NULL` | LGA code of parent LGA. | `'06'`, `'01'` |
| `name` | `TEXT` | `NOT NULL` | Official name of the Registration Area / Ward. | `'CITY CENTRE'`, `'GARKI'`, `'ISALE/IDIMANGORO'` |
| `is_active` | `INTEGER` | `NOT NULL DEFAULT 1` | Operational flag. `1` = Active, `0` = Inactive. | `1` |
| `created_at` | `TEXT` | `NOT NULL DEFAULT (datetime('now'))` | ISO 8601 UTC creation timestamp. | `'2026-11-15 16:00:00'` |

#### Indices
- Primary Key index: `PRIMARY KEY (state_code, lga_code, code)`.
- `idx_wards_state_lga`: Composite index on `(state_code, lga_code)`.
- `idx_wards_name`: Composite index on `(state_code, lga_code, name)`.

---

### 2.4 Table: `polling_units`
Represents all 176,846 official polling stations where voters cast ballots and where Form EC8A results originate.

- **Primary Key:** `(state_code, lga_code, ward_code, code)`
- **Total Expected Rows:** 176,846

| Column Name | SQL Type | Constraints | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `code` | `TEXT` | `NOT NULL` | Official 3-digit zero-padded INEC Polling Unit code (`001` to `999`) within the ward. | `'001'`, `'024'`, `'087'` |
| `state_code` | `TEXT(2)` | `NOT NULL` | State code of parent Ward. | `'LA'`, `'FC'` |
| `lga_code` | `TEXT` | `NOT NULL` | LGA code of parent Ward. | `'01'`, `'06'` |
| `ward_code` | `TEXT` | `NOT NULL` | Ward code of parent Ward. | `'01'`, `'02'` |
| `name` | `TEXT` | `NOT NULL` | Descriptive name of the station facility (e.g. school, civic center, junction). | `'OPEN SPACE AT ABEBI STREET'` |
| `delimitation_code` | `TEXT` | `NOT NULL UNIQUE` | Canonical delimitation code formatted as `{state_code}-{lga_code}-{ward_code}-{code}`. | `'LA-01-01-001'` |
| `location_description` | `TEXT` | `NULL` | Contains supplementary location cues, landmarks, and INEC numeric delimitation string. | `'INEC Delimitation: 25/01/01/001'` |
| `latitude` | `REAL` | `NULL` | GPS WGS84 latitude coordinate in decimal degrees. `NULL` if station has not been geocoded by INEC. | `6.524379` |
| `longitude` | `REAL` | `NULL` | GPS WGS84 longitude coordinate in decimal degrees. `NULL` if station has not been geocoded by INEC. | `3.379205` |
| `is_active` | `INTEGER` | `NOT NULL DEFAULT 1` | Operational status. `1` = Active, `0` = Decommissioned / Merged. | `1` |
| `created_at` | `TEXT` | `NOT NULL DEFAULT (datetime('now'))` | ISO 8601 UTC creation timestamp. | `'2026-11-15 16:00:00'` |

#### Indices
- Primary Key index: `PRIMARY KEY (state_code, lga_code, ward_code, code)`.
- `idx_pu_geography`: Composite index on `(state_code, lga_code, ward_code, is_active)` for ultra-fast hierarchical filtering.
- `idx_pu_delimitation`: Unique index on `(delimitation_code)`.

---

## 3. Delimitation Code Specifications

INEC's electoral delimitation system identifies stations via an authoritative hierarchical code. In Smart Electoral Results V2:

1. **Canonical Delimitation Code (`delimitation_code`):**
   - Format: `{STATE_CODE}-{LGA_CODE}-{WARD_CODE}-{PU_CODE}`
   - Length: 12 characters (e.g. `LA-01-01-001`)
   - Guaranteed unique across all 176,846 stations.
   - Used for system-wide primary lookups, QR code encoding, and ballot tracking.

2. **INEC Official Numeric Delimitation (`location_description`):**
   - Format: `{INEC_STATE_NUM}/{LGA_CODE}/{WARD_CODE}/{PU_CODE}`
   - Example: `25/01/01/001` (where `25` is the official INEC numeric state ID for Lagos).
   - Preserved verbatim to support matching with physical EC8A result sheets and IReV portal exports.

3. **Code Formatting Rules:**
   - **State Code:** Exactly 2 alphabetic uppercase characters (`AB`, `AD`, ... `ZA`).
   - **LGA Code:** Exactly 2 numeric digits zero-padded (`01`, `02`, ... `44`). Never stripped of leading zero.
   - **Ward Code:** Exactly 2 numeric digits zero-padded (`01`, `02`, ... `20`). Never stripped of leading zero.
   - **PU Code:** Exactly 3 numeric digits zero-padded (`001`, `002`, ... `120`). Never stripped of leading zeroes.

---

## 4. Referential Integrity Graph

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
