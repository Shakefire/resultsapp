# 20. Data Integrity, Concurrency & Collation Architecture

> **Phase:** 0.1 — Data Integrity & Database Concurrency  
> **Date:** November 2026  
> **Status:** Implementation-Ready  
> **Target:** Cloudflare D1 (Distributed SQLite)  

---

## 1. Relational vs Unstructured Party Vote Modeling

The legacy V1 implementation stored all party votes in an unindexed `figures_json` blob (`figures_json TEXT NOT NULL DEFAULT '{}'`). 

### 1.1 Architectural Evaluation

| Criteria | Unstructured JSON Blob (`figures_json`) | Normalized Relational Table (`submission_party_votes`) | Approved V2 Hybrid Architecture |
|---|---|---|---|
| **SQL Aggregations** | Requires slow SQLite `json_extract()` runtime parsing; cannot index dynamic keys. | Highly efficient SQL `SUM(vote_count)` grouped by `party_id` with covering B-tree indexes. | Normalized table is the **authoritative calculation source**. |
| **Referential Integrity** | No foreign keys; invalid party IDs can be written silently without DB error. | Strict foreign key constraints to `parties(id)` and `contests(id)`. | Enforced foreign keys prevent invalid or phantom party records. |
| **Audit Immutability** | Perfect for signing a static canonical snapshot of what the client submitted. | Requires reconstructing a JSON view to re-verify cryptographic signatures. | `figures_json` retained as an **immutable audit payload**. |

### 1.2 Approved V2 Hybrid Data Model

1. **Structured Header (`result_submissions`):** Stores structured integers for registered voters, accredited voters, ballots issued, ballots unused, spoiled ballots, rejected ballots, total valid votes, and total votes cast, alongside an immutable signed `figures_json` snapshot.
2. **Normalized Child Rows (`submission_party_votes`):** Exactly one row per eligible political party in that contest, with strongly typed foreign keys.

```sql
-- Authoritative Header
CREATE TABLE result_submissions (
  id TEXT PRIMARY KEY,                       -- UUID v4
  contest_id TEXT NOT NULL REFERENCES contests(id),
  state_code TEXT NOT NULL,
  lga_code TEXT NOT NULL,
  ward_code TEXT NOT NULL,
  polling_unit_code TEXT NOT NULL,
  submitted_by TEXT NOT NULL REFERENCES users(id),
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'superseded', 'quarantined')),
  
  -- Strongly Typed Ballot Statistics
  registered_voters INTEGER NOT NULL CHECK (registered_voters >= 0),
  accredited_voters INTEGER NOT NULL CHECK (accredited_voters >= 0),
  ballots_issued INTEGER CHECK (ballots_issued IS NULL OR ballots_issued >= 0),
  ballots_unused INTEGER CHECK (ballots_unused IS NULL OR ballots_unused >= 0),
  spoiled_ballots INTEGER CHECK (spoiled_ballots IS NULL OR spoiled_ballots >= 0),
  rejected_ballots INTEGER NOT NULL CHECK (rejected_ballots >= 0),
  total_valid_votes INTEGER NOT NULL CHECK (total_valid_votes >= 0),
  total_votes_cast INTEGER NOT NULL CHECK (total_votes_cast >= 0),
  
  -- Tamper-Evident Snapshot
  figures_json TEXT NOT NULL CHECK (json_valid(figures_json)),
  submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  
  FOREIGN KEY (state_code, lga_code, ward_code, polling_unit_code)
    REFERENCES polling_units(state_code, lga_code, ward_code, code),
  CONSTRAINT chk_votes_math CHECK (total_votes_cast = total_valid_votes + rejected_ballots)
);

-- Exactly one ACTIVE submission per Polling Unit per Contest:
CREATE UNIQUE INDEX uq_active_pu_contest_submission
  ON result_submissions (contest_id, state_code, lga_code, ward_code, polling_unit_code)
  WHERE is_active = 1;

-- Normalized Relational Party Scores
CREATE TABLE submission_party_votes (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES result_submissions(id) ON DELETE CASCADE,
  party_id TEXT NOT NULL REFERENCES parties(id),
  candidate_id TEXT REFERENCES candidates(id),
  vote_count INTEGER NOT NULL CHECK (vote_count >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (submission_id, party_id)
);

CREATE INDEX idx_party_votes_calc ON submission_party_votes (party_id, vote_count);
```

---

## 2. Transactional Insertion & Concurrency Control

When an officer submits a Form EC8A result, the Cloudflare Worker executes an atomic batch transaction inside Cloudflare D1:

```typescript
// Atomic D1 Transaction via batch execution
await env.DB.batch([
  // 1. Record idempotency reservation
  env.DB.prepare(
    `INSERT INTO idempotency_keys (actor_id, operation, idempotency_key, request_hash, expires_at)
     VALUES (?, ?, ?, ?, datetime('now', '+24 hours'))`
  ).bind(officerId, 'SUBMIT_EC8A', idempotencyKey, requestHash),

  // 2. Insert authoritative submission header
  env.DB.prepare(
    `INSERT INTO result_submissions (
       id, contest_id, state_code, lga_code, ward_code, polling_unit_code,
       submitted_by, revision, is_active, status, registered_voters,
       accredited_voters, rejected_ballots, total_valid_votes, total_votes_cast, figures_json
     ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 'submitted', ?, ?, ?, ?, ?, ?)`
  ).bind(...headerParams),

  // 3. Batch insert normalized party votes
  ...partyVoteRows.map(row =>
    env.DB.prepare(
      `INSERT INTO submission_party_votes (id, submission_id, party_id, vote_count)
       VALUES (?, ?, ?, ?)`
    ).bind(row.id, submissionId, row.partyId, row.voteCount)
  ),

  // 4. Attach evidence records
  ...evidenceRows.map(ev =>
    env.DB.prepare(
      `INSERT INTO evidence_files (id, submission_id, object_key, evidence_type, mime_type, file_size_bytes, sha256)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).bind(ev.id, submissionId, ev.objectKey, ev.type, ev.mime, ev.size, ev.sha256)
  ),

  // 5. Enqueue outbox aggregation event
  env.DB.prepare(
    `INSERT INTO outbox_events (id, event_type, aggregate_type, aggregate_id, payload_json)
     VALUES (?, 'SUBMISSION_RECORDED', 'result_submission', ?, ?)`
  ).bind(eventId, submissionId, payloadJson),
]);
```

---

## 3. Duplicate Prevention & Idempotency Protocol

1. **Client-Generated Key:** The Flutter app generates a unique UUID v4 `Idempotency-Key` when the user taps "SUBMIT RESULTS" and persists it in the local draft store.
2. **Reconnection Deduplication:** If cellular connectivity drops before the response is received, the app retries with the **exact same** `Idempotency-Key`.
3. **Server Resolution:**
   - If the key exists in `idempotency_keys` with a cached response, the worker returns the cached 201 Created receipt immediately.
   - The unique partial index `uq_active_pu_contest_submission` ensures that even in the event of concurrent duplicate requests, SQLite raises an immediate constraint violation (`SQLITE_CONSTRAINT`), completely preventing duplicate records.

---

## 4. Multi-Level Collation Aggregation Pipeline

Collation totals are calculated hierarchically from the normalized `submission_party_votes` table:

$$\text{Ward Tally} = \sum_{PU \in Ward} \text{Votes}_{PU}$$
$$\text{LGA Tally} = \sum_{Ward \in LGA} \text{Ward Tally}$$
$$\text{State Tally} = \sum_{LGA \in State} \text{LGA Tally}$$
$$\text{National Tally} = \sum_{State \in National} \text{State Tally}$$

### Zero-Lag Collation Query with Edge Caching
Collation dashboards query aggregated results directly:
```sql
SELECT 
  spv.party_id,
  p.code AS party_code,
  p.name AS party_name,
  SUM(spv.vote_count) AS total_votes
FROM submission_party_votes spv
JOIN result_submissions rs ON spv.submission_id = rs.id
JOIN parties p ON spv.party_id = p.id
WHERE rs.contest_id = ?
  AND rs.is_active = 1
  AND (? IS NULL OR rs.state_code = ?)
  AND (? IS NULL OR rs.lga_code = ?)
  AND (? IS NULL OR rs.ward_code = ?)
GROUP BY spv.party_id, p.code, p.name
ORDER BY total_votes DESC;
```
Collation responses are cached at the Cloudflare Edge using Cloudflare KV with a 30-second TTL (`Cache-Control: s-maxage=30`), insulating D1 from high-concurrency read spikes during election night.
