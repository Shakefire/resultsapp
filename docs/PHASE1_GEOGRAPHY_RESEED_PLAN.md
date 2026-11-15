# Phase 1.1 — Nigerian Electoral Geography Remote D1 Reseed Plan

**Document Version:** 1.0  
**Status:** Pending Project Owner Approval  
**Last Updated:** 2026-11-15  
**Target Database:** Cloudflare D1 (`ef9179fa-7c3c-4509-94a5-ea8ddd5428c9`)  
**Account ID:** `47716e9c26df83f7d7669ff79d09608e`

> [!IMPORTANT]
> **Strict Owner Directive:** This plan is submitted for review and approval. **NO remote D1 database changes will be executed until the project owner explicitly approves this plan and dry-run report.**

---

## 1. Executive Summary

This plan outlines the safe, phased, and verifiable procedure to reseed the remote production Cloudflare D1 database with the complete Nigerian electoral geography hierarchy:

$$\text{37 States / FCT} \longrightarrow \text{774 LGAs} \longrightarrow \text{8,809 Wards} \longrightarrow \text{176,846 Polling Units}$$

The operation will remediate the incomplete preliminary dataset (125 wards, 238 PUs) with zero data loss to core reference users, parties, elections, or audit logs.

---

## 2. Pre-Reseed Safety & Backup Strategy

Before any SQL statements are sent to the remote D1 instance:

1. **Remote Snapshot & Export:**
   - Execute a complete logical export of the existing remote D1 database:
     ```powershell
     cf d1 export ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --output backend/data/backups/pre-geography-reseed-backup.sql
     ```
   - Store the timestamped snapshot in `backend/data/backups/` and compute its SHA-256 hash.

2. **Snapshot Verification:**
   - Verify that the exported SQL file is non-empty and contains valid DDL and DML statements.

---

## 3. Chunking & Rate-Limiting Architecture

Because Cloudflare D1 is queried over HTTPS via the Cloudflare REST API, sending all 186,557 SQL statements in a single request would trigger HTTP 413 (Payload Too Large) or HTTP 524 (Gateway Timeout).

### Batching Parameters

| Parameter | Value | Rationale |
| :--- | :--- | :--- |
| **Batch Size** | 200 SQL statements per request | Keeps HTTP request body under 50 KB, well within Cloudflare API limits. |
| **Total Batches** | ~933 batches | Entire nationwide dataset divided cleanly. |
| **Inter-Batch Delay** | 200 ms | Prevents Cloudflare rate-limiting (`429 Too Many Requests`). |
| **Max Retries** | 3 attempts per batch | Exponential backoff (500ms, 1000ms, 2000ms) on transient network drops. |
| **Stateful Checkpointing**| `reseed-checkpoint.json` | Records last successfully committed batch; allows resuming without re-seeding from scratch. |
| **Total Estimated Duration**| ~4.5 minutes | $933 \text{ batches} \times 280\text{ms average roundtrip}$. |

---

## 4. Execution Sequence

The reseed execution script (`backend/scripts/reseed-remote.mjs`) executes in 5 sequential tiers:

```mermaid
flowchart TD
    A["1. Create Pre-Reseed Snapshot<br/>(cf d1 export)"] --> B["2. Clean Obsolete Synthetic Hierarchy<br/>(DELETE polling_units, wards, lgas)"]
    B --> C["3. Seed States & LGAs<br/>(37 States, 774 LGAs — 4 batches)"]
    C --> D["4. Seed Wards / Registration Areas<br/>(8,809 Wards — 45 batches)"]
    D --> E["5. Seed Polling Units<br/>(176,846 PUs — 884 batches)"]
    E --> F["6. Update Reference Assignments<br/>(AMAC lgaCode = '06')"]
    F --> G["7. Automated Post-Reseed Audit<br/>(Count checks & foreign key check)"]
```

### Tier 1: Geography Cleanup
- Clear old synthetic polling units and wards:
  ```sql
  PRAGMA defer_foreign_keys = ON;
  DELETE FROM polling_units;
  DELETE FROM wards;
  DELETE FROM lgas;
  ```

### Tier 2: States & LGAs
- Insert 37 States with canonical 2-letter codes.
- Insert 774 LGAs with 2-digit zero-padded codes (`01`-`44`).

### Tier 3: Wards / Registration Areas
- Insert 8,809 Wards with 2-digit zero-padded codes (`01`-`20`).
- Pruned phantom duplicate Benue Ward `8810` is excluded.

### Tier 4: Polling Units
- Insert 176,846 Polling Units with 3-digit zero-padded codes (`001`-`999`), 163,171 geocodes, and canonical delimitation codes (`{STATE}-{LGA}-{WARD}-{PU}`).

### Tier 5: Reference User & Assignment Reconciliation
- Update the FCT AMAC reference administrative user assignment to use the official LGA code:
  ```sql
  UPDATE user_assignments
  SET lga_code = '06'
  WHERE lga_code = 'ABUJAMUNICIPAL02';
  ```

---

## 5. Post-Reseed Verification & Acceptance Criteria

Immediately following the execution of the final batch, an automated verification query will run against remote D1:

```sql
SELECT 
  (SELECT count(*) FROM states) as states_count,
  (SELECT count(*) FROM lgas) as lgas_count,
  (SELECT count(*) FROM wards) as wards_count,
  (SELECT count(*) FROM polling_units) as pu_count,
  (SELECT count(*) FROM polling_units WHERE latitude IS NOT NULL) as geocoded_pu_count;
```

### Acceptance Thresholds

| Metric | Required Value | Tolerance |
| :--- | :--- | :--- |
| `states_count` | 37 | Exactly 37 (Zero tolerance) |
| `lgas_count` | 774 | Exactly 774 (Zero tolerance) |
| `wards_count` | 8,809 | Exactly 8,809 (Zero tolerance) |
| `pu_count` | 176,846 | Exactly 176,846 (Zero tolerance) |
| `geocoded_pu_count` | 163,171 | Exactly 163,171 (Zero tolerance) |
| Foreign Key Check | 0 violations | `PRAGMA foreign_key_check;` must return 0 rows |

---

## 6. Rollback Plan

If any non-recoverable error occurs during execution:

1. **Halt Execution:** The script aborts immediately and logs the exact batch failure details.
2. **Execute Full Restoration:**
   - Restore the remote database to its pre-reseed state from the verified backup:
     ```powershell
     cf d1 execute ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --file=backend/data/backups/pre-geography-reseed-backup.sql
     ```
3. **Verify Restoration:** Confirm that database counts match the pre-reseed state.
4. **Issue Incident Report:** Document failure cause and submit for owner review.
