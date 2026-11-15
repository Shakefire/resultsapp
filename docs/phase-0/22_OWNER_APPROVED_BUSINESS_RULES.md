# 22. Owner-Approved Business Rules & Verification Scenarios

> **Phase:** 0.2 — Owner-Directed Architecture & Business Rules  
> **Date:** November 2026  
> **Authority:** Project Owners & Principal Architects  
> **Status:** Final & Binding Architectural Baseline  
> **Target:** Smart Electoral Results System V2  

---

## 1. Authoritative Business Rules

These business rules represent the explicit instructions of the project owners. They govern all database designs, backend authorization routines, API contracts, and Flutter integration workflows.

### Rule A: Privileged Result Editing Monopoly
1. **Exclusive Authority:** **ONLY** accounts holding the `SUPER_ADMIN` role possess authority to edit or correct an already submitted Form EC8A result.
2. **Absolute Restrictions:**
   - `STATE_ADMIN`: **Forbidden** from modifying submitted result figures.
   - `LGA_ADMIN`: **Forbidden** from modifying submitted result figures.
   - `WARD_SUPERVISOR`: **Forbidden** from modifying submitted result figures.
   - `ELECTION_OFFICER`: **Forbidden** from modifying submitted result figures.
3. **Backend Enforcement:** This restriction is strictly validated at the Cloudflare Worker API middleware and D1 transaction level. UI restrictions in Flutter are purely cosmetic and cannot be relied upon for security. Any non-Super-Admin edit attempt immediately aborts with `403 Forbidden` (`INSUFFICIENT_PERMISSIONS`).
4. **Mandatory Audit Ledger for Super Admin Edits:**
   Every modification made by a Super Admin must execute within an atomic transaction that:
   - Preserves the original submission record in its entirety.
   - Records the exact modified figures.
   - Records the unique identifier of the acting Super Admin (`modified_by`).
   - Records the authoritative server timestamp (`modified_at`).
   - Records the formal mandatory justification text (`reason`).
   - Records any external legal or tribunal incident reference (`incident_reference`).
   - Recomputes all affected Ward, LGA, Constituency, State, and National collation aggregations.

---

### Rule B: Zero Conflicting or Duplicate Submissions
1. **Uniqueness Scope:** Exactly **ONE** successful original submission is permitted per:
   $$\text{Scope} = \text{ELECTION CONTEST} + \text{POLLING UNIT}$$
2. **First-Commit Invariant:**
   - Once a polling unit result is committed into Cloudflare D1 for a contest, that contest at that polling unit is permanently closed to new original submissions.
   - A second officer attempting to submit figures for the same polling unit and contest is immediately blocked with `409 Conflict` (`SUBMISSION_ALREADY_EXISTS`).
3. **Idempotency & Reconnection Behavior:**
   - If an officer transmits a submission and network drops before receiving the HTTP response, retrying with the client-generated `Idempotency-Key` returns the **existing submission receipt** with `200 OK` rather than generating a secondary record.
4. **Flutter UI Contract:**
   - When an election contest at a polling unit has been submitted, the mobile app reflects `SUBMITTED` status and transitions the operational action button to `VIEW SUBMISSION DETAILS`.
5. **Super Admin Correction Separation:**
   - Super Admin corrections are privileged revision operations targeting existing records; they never create an original submission entry or violate the uniqueness constraint.

---

### Rule C: Submission Confirmation & Administrator Alerts
1. **Immediate Execution Sequence:**
   Upon successful atomic commit of a submission to Cloudflare D1:
   - Generate unique UUID `submission_id`.
   - Generate official alphanumeric `confirmation_code` (e.g. `INEC-EC8A-894721`).
   - Stamp authoritative Cloudflare Edge server timestamp (`submitted_at`).
   - Return HTTP `201 Created` with confirmation receipt payload to Flutter.
   - Enqueue in-platform administrative notification event.
   - Expose the result immediately to scoped Collation Monitors.
2. **Notification Payload Content:**
   The alert received by relevant administrators identifies:
   - **Election:** Parent election name and code.
   - **Contest:** Specific contest (e.g. *Presidential* or *Senatorial*).
   - **Geographic Delimitation:** State, LGA, Ward, Polling Unit Code & Name.
   - **Confirmation Code:** Official receipt identifier.
   - **Timestamp:** Authoritative UTC server commit timestamp.
3. **Infrastructure Isolation (Zero Third-Party Dependencies):**
   - Per owner instruction, **NO** Firebase Cloud Messaging, third-party SMS gateways, or external push vendors are permitted.
   - Alerts are delivered via Cloudflare-native architecture:
     - **D1 Administrative Notification Inbox (`admin_notifications`):** Persisted in-platform notifications queryable by administrator dashboards.
     - **Cloudflare Queues (`collation-alerts-queue`):** Guarantees at-least-once delivery with automatic exponential backoff retry.
4. **Non-Reversible Invariant:**
   - A background notification delivery failure or delay **must never** rollback, cancel, or delete a successfully committed result submission.

---

### Rule D: Scoped Immediate Collation Visibility
1. **Zero Approval Gate for Administrative Observers:**
   - Results submitted by polling unit officers are immediately visible to authorized administrators on their Collation Monitors.
   - There is **no intermediary review stage or approval lock** required before an administrator can view submitted figures.
2. **Strict Geographic Scoping:**
   - `SUPER_ADMIN`: Nationwide visibility across all 36 States + FCT.
   - `STATE_ADMIN`: Strictly limited to polling units within their assigned State.
   - `LGA_ADMIN`: Strictly limited to polling units within their assigned LGA.
   - `WARD_SUPERVISOR`: Strictly limited to polling units within their assigned Ward.
   - `ELECTION_OFFICER`: Limited to their assigned polling unit's history and receipt.
3. **Submission vs Public Publication:**
   - Administrative collation visibility is immediate.
   - Public visibility on the unauthenticated Public Results Platform is governed by an explicit **Publication Status** requiring owner release.

---

### Rule E: Accurate, Repeatable & Recoverable Aggregation
1. **Automatic Collation Eligibility:**
   - Every valid submission in Cloudflare D1 immediately participates in collation calculations.
2. **Hierarchical Collation Pipeline:**
   - Aggregations are calculated directly from normalized relational tables (`submission_party_votes`):
     $$\text{PU Votes} \longrightarrow \text{Ward Totals} \longrightarrow \text{LGA Totals} \longrightarrow \text{State Totals} \longrightarrow \text{National Totals}$$
3. **Fault Tolerance:**
   - Real-time SQL queries compute live totals directly from active submissions.
   - Background failure of a cache worker or queue consumer can **never** cause authoritative submitted figures to disappear or be corrupted.
   - Collation is fully recoverable and re-computable at any time from raw D1 records.

---

## 2. Updated Permission Matrix

| Capability / Action | SUPER_ADMIN | STATE_ADMIN | LGA_ADMIN | WARD_SUPERVISOR | ELECTION_OFFICER |
|---|:---:|:---:|:---:|:---:|:---:|
| **Submit Original Form EC8A** | ❌ | ❌ | ❌ | ❌ | ✅ (Assigned PU only) |
| **Edit Submitted Result Figures** | ✅ (Audited) | ❌ | ❌ | ❌ | ❌ |
| **Collation Monitor (Assigned Scope)** | ✅ (National) | ✅ (State) | ✅ (LGA) | ✅ (Ward) | ❌ |
| **Receive Submission Alerts (Scope)** | ✅ (National) | ✅ (State) | ✅ (LGA) | ✅ (Ward) | ❌ |
| **Export Collation Summaries / CSV** | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Inspect Individual PU Evidence** | ✅ | ✅ | ✅ | ✅ | ❌ |
| **Provision User Accounts** | ✅ (All tiers) | ✅ (LGA/Ward/PU)* | ✅ (Ward/PU)* | ✅ (PU Staff)* | ❌ |
| **Manage Elections & Contests** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Manage Master Party Registry** | ✅ | ❌ | ❌ | ❌ | ❌ |
| **Authorize Public Results Release** | ✅ | ❌ | ❌ | ❌ | ❌ |

*\* Requires `can_provision_users = 1` granted by supervisor.*

---

## 3. Database Integrity & Constraints Specification

```sql
-- 1. Authoritative Submission Header
CREATE TABLE result_submissions (
  id TEXT PRIMARY KEY,                       -- UUID v4
  contest_id TEXT NOT NULL REFERENCES contests(id),
  state_code TEXT NOT NULL,
  lga_code TEXT NOT NULL,
  ward_code TEXT NOT NULL,
  polling_unit_code TEXT NOT NULL,
  submitted_by TEXT NOT NULL REFERENCES users(id),
  confirmation_code TEXT NOT NULL UNIQUE,     -- Official receipt code (e.g. INEC-EC8A-894721)
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'superseded', 'quarantined')),
  
  -- Ballot Statistics
  registered_voters INTEGER NOT NULL CHECK (registered_voters >= 0),
  accredited_voters INTEGER NOT NULL CHECK (accredited_voters >= 0),
  ballots_issued INTEGER CHECK (ballots_issued IS NULL OR ballots_issued >= 0),
  ballots_unused INTEGER CHECK (ballots_unused IS NULL OR ballots_unused >= 0),
  spoiled_ballots INTEGER CHECK (spoiled_ballots IS NULL OR spoiled_ballots >= 0),
  rejected_ballots INTEGER NOT NULL CHECK (rejected_ballots >= 0),
  total_valid_votes INTEGER NOT NULL CHECK (total_valid_votes >= 0),
  total_votes_cast INTEGER NOT NULL CHECK (total_votes_cast >= 0),
  
  figures_json TEXT NOT NULL CHECK (json_valid(figures_json)),
  server_timestamp TEXT NOT NULL DEFAULT (datetime('now')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  
  FOREIGN KEY (state_code, lga_code, ward_code, polling_unit_code)
    REFERENCES polling_units(state_code, lga_code, ward_code, code),
  CONSTRAINT chk_ballot_balance CHECK (total_votes_cast = total_valid_votes + rejected_ballots)
);

-- CRITICAL RULE B: Exactly ONE original active submission per contest per PU
CREATE UNIQUE INDEX uq_pu_contest_submission
  ON result_submissions (contest_id, state_code, lga_code, ward_code, polling_unit_code)
  WHERE is_active = 1;

-- 2. Super Admin Modification Audit Trail (Rule A)
CREATE TABLE result_corrections (
  id TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL REFERENCES result_submissions(id),
  contest_id TEXT NOT NULL REFERENCES contests(id),
  super_admin_id TEXT NOT NULL REFERENCES users(id),
  previous_revision INTEGER NOT NULL,
  new_revision INTEGER NOT NULL,
  original_figures_json TEXT NOT NULL CHECK (json_valid(original_figures_json)),
  modified_figures_json TEXT NOT NULL CHECK (json_valid(modified_figures_json)),
  diff_summary TEXT NOT NULL,
  reason TEXT NOT NULL,
  incident_reference TEXT,
  corrected_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_corrections_submission ON result_corrections(submission_id);
CREATE INDEX idx_corrections_admin ON result_corrections(super_admin_id);

-- 3. In-Platform Administrator Notifications (Rule C)
CREATE TABLE admin_notifications (
  id TEXT PRIMARY KEY,
  recipient_role TEXT NOT NULL CHECK (recipient_role IN ('SUPER_ADMIN', 'STATE_ADMIN', 'LGA_ADMIN', 'WARD_SUPERVISOR')),
  state_code TEXT,
  lga_code TEXT,
  ward_code TEXT,
  submission_id TEXT NOT NULL REFERENCES result_submissions(id),
  contest_id TEXT NOT NULL REFERENCES contests(id),
  notification_type TEXT NOT NULL DEFAULT 'RESULT_SUBMITTED',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX idx_notifications_scope ON admin_notifications (recipient_role, state_code, lga_code, ward_code, is_read);
CREATE INDEX idx_notifications_submission ON admin_notifications (submission_id);
```

---

## 4. The 17 Required Test Scenarios

These 17 scenarios define the acceptance criteria for Phase 1 backend implementation and integration testing.

| Scenario # | Test Title | Execution Steps | Expected Outcome |
|---|---|---|---|
| **01** | **Normal Result Submission** | Election Officer transmits valid figures, photo, video, and affirmation for assigned PU and open contest. | HTTP `201 Created`. Receipt returned with confirmation code, timestamp, and UUID. Submission saved in D1. |
| **02** | **Network Timeout Retry (Idempotency)** | Officer's client drops connection before response; client retries with identical `Idempotency-Key`. | HTTP `200 OK`. Server returns existing receipt without inserting a duplicate row. |
| **03** | **Conflicting Submission Attempt** | A second officer attempts to submit an original result for the same PU and contest. | HTTP `409 Conflict` (`SUBMISSION_ALREADY_EXISTS`). Database uniqueness constraint blocks insertion. |
| **04** | **Backend Duplicate Rejection** | Malicious or buggy script bypasses client and calls `POST /api/v2/results/submit` for an already-submitted PU. | HTTP `409 Conflict`. Request aborted; zero data altered. |
| **05** | **Administrator Submission Alert** | PU result committed; background notification job fires. | Rows inserted in `admin_notifications` matching the Ward Supervisor, LGA Admin, State Admin, and Super Admin scopes. |
| **06** | **State Admin Edit Attempt** | State Admin attempts `PATCH /api/v2/results/{id}/figures`. | HTTP `403 Forbidden` (`ONLY_SUPER_ADMIN_CAN_EDIT_RESULTS`). |
| **07** | **State Admin Backend Rejection** | State Admin injects raw SQL or bypassed payload. | Worker middleware rejects prior to database layer; audit security alert logged. |
| **08** | **LGA Admin Edit Attempt** | LGA Admin attempts `PATCH /api/v2/results/{id}/figures`. | HTTP `403 Forbidden` (`ONLY_SUPER_ADMIN_CAN_EDIT_RESULTS`). |
| **09** | **LGA Admin Backend Rejection** | LGA Admin attempts to mutate submission via API. | Rejected with HTTP `403 Forbidden`; zero modification. |
| **10** | **Ward Supervisor Edit Attempt** | Ward Supervisor attempts `PATCH /api/v2/results/{id}/figures`. | HTTP `403 Forbidden` (`ONLY_SUPER_ADMIN_CAN_EDIT_RESULTS`). |
| **11** | **Ward Supervisor Backend Rejection** | Ward Supervisor attempts to mutate submission. | Rejected with HTTP `403 Forbidden`; zero modification. |
| **12** | **Super Admin Authorized Edit** | Super Admin submits correction with reason and incident ID via `POST /api/v2/admin/results/{id}/correct`. | HTTP `200 OK`. `result_corrections` row written; original submission superseded; Revision 2 created. |
| **13** | **Audit History Preservation** | Query historical revisions of corrected submission. | Both Revision 1 and Revision 2 are fully preserved, with exact diff, timestamp, reason, and admin identity. |
| **14** | **Collation Recalculation after Edit** | Collation monitor queried for Ward, LGA, State, and National tallies following Super Admin correction. | Tallies reflect Revision 2 numbers immediately; Revision 1 figures excluded from active sum. |
| **15** | **Out-of-Scope Geopermission Probe** | State Admin for Lagos attempts `GET /api/v2/collation/overview?state_code=KN` (Kano). | HTTP `403 Forbidden` (`GEOGRAPHIC_SCOPE_VIOLATION`). |
| **16** | **Backend Geographic Access Rejection** | LGA Admin attempts to inspect a polling unit submission belonging to a neighboring LGA. | HTTP `403 Forbidden` (`GEOGRAPHIC_SCOPE_VIOLATION`). |
| **17** | **Notification Worker Failure Resilience** | Cloudflare Queue consumer fails to process alert event on first attempt. | Message retried via dead-letter queue. Original D1 submission remains 100% committed, intact, and durable. |
