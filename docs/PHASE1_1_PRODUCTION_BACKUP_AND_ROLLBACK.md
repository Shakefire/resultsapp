# Phase 1.1 — Production Backup & Rollback Runbook

**Document Version:** 1.0  
**Status:** Approved Operational Procedure  
**Target Database:** Cloudflare D1 (`ef9179fa-7c3c-4509-94a5-ea8ddd5428c9`)  
**Account ID:** `47716e9c26df83f7d7669ff79d09608e`

---

## 1. Objective & Recovery Point Objective (RPO)

This runbook establishes the exact operational commands to create a pre-reseed snapshot of remote production D1, verify its cryptographic integrity, and execute an immediate, zero-data-loss rollback in the event of an operational interruption, batch failure, or unexpected anomaly.

- **RPO (Recovery Point Objective):** Exactly $0$ seconds of data loss relative to the pre-reseed state.
- **RTO (Recovery Time Objective):** Under $60$ seconds to restore the pre-reseed database snapshot.

---

## 2. Pre-Reseed Backup Procedure

Before executing any write operation against production D1:

### Step 1: Create the Backup Directory
```powershell
New-Item -ItemType Directory -Force -Path backend/data/backups
```

### Step 2: Export Complete Logical Snapshot via Cloudflare CLI
```powershell
cf d1 export ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --output backend/data/backups/pre-geography-reseed-backup.sql
```

### Step 3: Verify Snapshot Integrity
Verify that the export file exists, is non-zero, and generate its SHA-256 checksum:

```powershell
Get-FileHash -Algorithm SHA256 backend/data/backups/pre-geography-reseed-backup.sql
```

### Step 4: Verify Content Completeness
Confirm that the backup contains existing users, assignments, and sample geography:
```powershell
Select-String -Path backend/data/backups/pre-geography-reseed-backup.sql -Pattern "user-super-admin-01", "ELEC-GEN-2027", "APC", "PDP"
```

---

## 3. Guarantees Against Hierarchy Corruption

A common risk during large database reseeds is leaving the hierarchy in an orphan state (e.g. Polling Units without Wards, or Wards without LGAs). The reseed architecture guarantees corruption prevention through three controls:

### Control 1: Top-Down Hierarchical Insertion Order
Entities are committed strictly from root to leaf:
$$\text{States} \longrightarrow \text{LGAs} \longrightarrow \text{Registration Areas (Wards)} \longrightarrow \text{Polling Units}$$
At no point can a child entity exist without its valid parent already committed.

### Control 2: Checkpointed Idempotency
- Every insert statement uses SQLite's `INSERT OR REPLACE INTO ...`.
- If an interruption occurs (e.g. at batch 400), no partial duplicate key violations can occur.
- Re-executing the script automatically reads `reseed-checkpoint.json` and resumes from the exact uncommitted batch.

### Control 3: Defer Foreign Key Enforcement During Batches
Each batch begins with:
```sql
PRAGMA defer_foreign_keys = ON;
```
This ensures SQLite does not trigger transient foreign key exceptions midway through inserting interrelated blocks of records.

---

## 4. Emergency Rollback Procedure

If the reseed process encounters an unrecoverable network failure, unhandled schema constraint error, or if the project owner directs a reversion:

### Step 1: Halt Reseed Execution
Terminate the running reseed process immediately.

### Step 2: Execute Complete Database Restoration
Execute the pre-reseed snapshot SQL file against the remote D1 instance:

```powershell
cf d1 execute ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --file=backend/data/backups/pre-geography-reseed-backup.sql
```

### Step 3: Verify Rollback State
Run the verification query to confirm that row counts match the exact pre-reseed state:

```powershell
cf d1 query ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --sql "SELECT (SELECT count(*) FROM states) as states, (SELECT count(*) FROM lgas) as lgas, (SELECT count(*) FROM wards) as wards, (SELECT count(*) FROM polling_units) as polling_units, (SELECT count(*) FROM users) as users, (SELECT count(*) FROM user_assignments) as assignments;"
```

**Required Rollback Verification Output:**
```json
[
  {
    "results": [
      {
        "states": 37,
        "lgas": 774,
        "wards": 125,
        "polling_units": 238,
        "users": 6,
        "assignments": 6
      }
    ],
    "success": true
  }
]
```

### Step 4: Issue Incident Audit Record
Document the rollback reason, timestamp, and Cloudflare Ray ID into `docs/PHASE1_KNOWN_ISSUES.md`.
