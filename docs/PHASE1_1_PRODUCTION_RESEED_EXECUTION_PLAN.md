# Phase 1.1 — Production Reseed Execution Plan

**Document Version:** 1.0  
**Status:** Ready for Execution (Awaiting Owner Formal Approval)  
**Target Environment:** Remote Cloudflare D1 Production (`ef9179fa-7c3c-4509-94a5-ea8ddd5428c9`)  
**Cloudflare Account ID:** `47716e9c26df83f7d7669ff79d09608e`

> [!WARNING]
> **Execution Boundary:** This runbook describes the exact technical execution path. **It will NOT be executed until the project owner provides explicit authorization.**

---

## 1. Scope of Changes & Affected Tables

The reseed operation affects only the geography tables and updates 3 foreign-key references in `user_assignments`. No user accounts, credentials, political parties, or election definitions will be deleted or modified.

| Table Name | Operation Type | Pre-Import Count | Post-Import Count | Net Delta ($\Delta$) | Remarks |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `states` | `INSERT OR REPLACE` | 37 | 37 | 0 | Preserved with ISO 3166-2:NG 2-letter codes. |
| `lgas` | `DELETE` + `INSERT` | 774 | 774 | 0 | Cleansed to official 2-digit zero-padded codes (`01`-`44`). |
| `wards` | `DELETE` + `INSERT` | **125** | **8,809** | **+8,684** | Replaces sample wards with 100% official Registration Areas. |
| `polling_units` | `DELETE` + `INSERT` | **238** | **176,846** | **+176,608** | Replaces sample PUs with 100% official stations. |
| `user_assignments` | `UPDATE` (3 rows) | 6 | 6 | 0 | Reconciles AMAC code from `ABUJAMUNICIPAL02` to `06`. |
| `users` | **UNTOUCHED** | 6 | 6 | 0 | All administrative accounts preserved verbatim. |
| `parties` | **UNTOUCHED** | 18 | 18 | 0 | All registered political parties preserved verbatim. |
| `elections` | **UNTOUCHED** | 1 | 1 | 0 | Election definitions preserved verbatim. |
| `contests` | **UNTOUCHED** | 3 | 3 | 0 | Contest definitions preserved verbatim. |
| `contest_parties`| **UNTOUCHED** | 54 | 54 | 0 | Contest party associations preserved verbatim. |
| `audit_events` | **UNTOUCHED** | 0 | 0 | 0 | Tamper-evident audit ledger preserved. |

---

## 2. Staged & Recoverable Batching Architecture

### 2.1 Why Monolithic Transactions Fail
In Cloudflare's serverless architecture, feeding 186,557 SQL statements into a single transaction causes two failure modes:
1. **Cloudflare REST API Gateway Timeout (HTTP 524):** Requests taking longer than 100 seconds or exceeding 1 MB payload limits are forcibly severed.
2. **`workerd` C++ Hash Table Overflow (`kj::Table` error):** The underlying V8 isolate runtime in Cloudflare Workers overflows when indexing over 100,000 statements in a single execution context.

### 2.2 Recoverable Batch Parameters

To guarantee 100% reliability, zero gateway timeouts, and atomic recoverability:

$$\begin{aligned}
\textbf{Batch Size:} & \quad \text{200 SQL statements per request} \\
\textbf{Total Batches:} & \quad \text{933 batches nationwide} \\
\textbf{Payload Size:} & \quad \sim 35\text{ KB per request (well within Cloudflare 1 MB limit)} \\
\textbf{Rate-Limit Delay:} & \quad \text{200 ms inter-batch delay (prevents HTTP 429 Too Many Requests)} \\
\textbf{Max Retries:} & \quad \text{3 attempts with exponential backoff (500ms, 1000ms, 2000ms)} \\
\textbf{Estimated Duration:} & \quad \sim 4.5\text{ minutes total execution time}
\end{aligned}$$

### 2.3 Stateful Checkpoint Tracker (`reseed-checkpoint.json`)

Execution state is persisted to disk at each committed batch:

```json
{
  "databaseId": "ef9179fa-7c3c-4509-94a5-ea8ddd5428c9",
  "startedAt": "2026-11-15T18:00:00.000Z",
  "lastCommittedBatch": 142,
  "totalBatches": 933,
  "status": "IN_PROGRESS",
  "currentTier": "TIER_4_POLLING_UNITS"
}
```

If a network timeout or connection reset occurs at batch 143:
- The script does **NOT** restart from batch 0.
- Re-running the script automatically resumes from batch 143.
- No partial duplicate key errors occur because all statements use `INSERT OR REPLACE`.

---

## 3. Staged Execution Workflow

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Operator / Script
    participant D1 as Cloudflare Remote D1
    participant File as Checkpoint / Log

    Admin->>D1: Pre-Import Verification Query
    D1-->>Admin: Returns 37 States, 774 LGAs, 125 Wards, 238 PUs
    Admin->>D1: Export Complete Logical Backup (cf d1 export)
    D1-->>Admin: Saved to pre-geography-reseed-backup.sql

    rect rgb(240, 248, 255)
        note right of Admin: Tier 1: Clean Obsolete Synthetic Records
        Admin->>D1: DELETE FROM polling_units; DELETE FROM wards; DELETE FROM lgas;
        D1-->>Admin: OK (Synthetic records pruned)
    end

    rect rgb(245, 255, 245)
        note right of Admin: Tier 2: Seed States & LGAs
        Admin->>D1: Batch 1: 37 States
        Admin->>D1: Batches 2-5: 774 LGAs (200/batch)
        D1-->>Admin: 100% OK
    end

    rect rgb(255, 255, 240)
        note right of Admin: Tier 3: Seed Wards (8,809)
        Admin->>D1: Batches 6-50: 8,809 Wards (200/batch)
        D1-->>Admin: 100% OK
    end

    rect rgb(255, 245, 245)
        note right of Admin: Tier 4: Seed Polling Units (176,846)
        Admin->>D1: Batches 51-933: 176,846 PUs (200/batch)
        D1-->>Admin: 100% OK
    end

    rect rgb(245, 245, 255)
        note right of Admin: Tier 5: Reconcile Reference Assignments
        Admin->>D1: UPDATE user_assignments SET lga_code = '06' WHERE lga_code = 'ABUJAMUNICIPAL02'
        D1-->>Admin: OK (3 rows updated)
    end

    Admin->>D1: Post-Import Verification & Foreign Key Audit
    D1-->>Admin: 37 States, 774 LGAs, 8,809 Wards, 176,846 PUs, 0 FK Violations
```

---

## 4. Verification Queries

### 4.1 Pre-Import Verification Query

Execute via terminal:
```powershell
cf d1 query ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --sql "SELECT (SELECT count(*) FROM states) as states, (SELECT count(*) FROM lgas) as lgas, (SELECT count(*) FROM wards) as wards, (SELECT count(*) FROM polling_units) as polling_units;"
```

**Expected Pre-Import Output:**
```json
[{ "states": 37, "lgas": 774, "wards": 125, "polling_units": 238 }]
```

---

### 4.2 Post-Import Verification Query

Execute via terminal:
```powershell
cf d1 query ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --sql "SELECT (SELECT count(*) FROM states) as states, (SELECT count(*) FROM lgas) as lgas, (SELECT count(*) FROM wards) as wards, (SELECT count(*) FROM polling_units) as polling_units, (SELECT count(*) FROM polling_units WHERE latitude IS NOT NULL) as geocoded_pus;"
```

**Required Post-Import Output:**
```json
[{ "states": 37, "lgas": 774, "wards": 8809, "polling_units": 176846, "geocoded_pus": 163171 }]
```

---

### 4.3 Foreign Key Integrity Check Query

```powershell
cf d1 query ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --sql "PRAGMA foreign_key_check;"
```

**Required Output:**
```json
[{ "results": [], "success": true }]
```
*(Zero rows returned confirms zero foreign key violations).*
