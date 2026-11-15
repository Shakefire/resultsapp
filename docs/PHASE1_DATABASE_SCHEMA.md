# Smart Electoral Results V2 — Phase 1 Database Schema Specification

## 1. Overview & Architectural Principles

The database layer for Smart Electoral Results V2 is implemented on **Cloudflare D1**, leveraging SQLite's relational and transaction model. The schema is defined, type-checked, and managed using **Drizzle ORM** (`drizzle-orm@^0.38.4`).

### Core Design Rules
1. **Rule A (Super Admin Exclusivity for Modifications):** Submitted figures are strictly immutable for officers and field admins. Only `SUPER_ADMIN` can modify an approved submission, creating an immutable audit record in `result_corrections`.
2. **Rule B (Uniqueness of Original Submissions):** The composite index `idx_pu_contest_submission` on `result_submissions(contest_id, polling_unit_id)` prevents conflicting or duplicate submissions.
3. **Rule C (Scoped In-Platform Notifications):** Zero external push notification providers (no Firebase FCM, no Twilio SMS). Native notifications are stored in `admin_notifications` and dispatched via Cloudflare Queues.
4. **Hierarchical Referential Integrity:** Cascading and restrictive foreign keys link `states` -> `lgas` -> `wards` -> `polling_units` without orphan records.

---

## 2. Complete Inventory of Tables (21 Tables)

### Group 1: Nigerian Electoral Geography
1. `states`: 36 Federal States + FCT (Primary Key: `code` CHAR(2)).
2. `lgas`: 774 Local Government Areas (Composite PK: `[state_code, code]`).
3. `wards`: Electoral Wards (Composite PK: `[state_code, lga_code, code]`).
4. `polling_units`: Official voting stations with INEC delimitation codes (Composite PK: `[state_code, lga_code, ward_code, code]`).

### Group 2: Elections & Contests
5. `elections`: Parent election cycles (e.g., `ELEC-GEN-2027`).
6. `constituencies`: Senatorial districts, federal and state constituencies.
7. `contests`: Distinct races under an election (`presidential`, `gubernatorial`, `senatorial`, etc.).
8. `parties`: Master registry of 18 INEC registered political parties.
9. `candidates`: Official candidates standing for contests.
10. `contest_parties`: Junction linking political parties and candidates to specific contests.

### Group 3: Users & Access Control
11. `users`: Core user accounts with login IDs and status flags (`active`, `disabled`, `locked`).
12. `user_assignments`: Multi-assignment role foundation binding users to roles (`SUPER_ADMIN`, `STATE_ADMIN`, `LGA_ADMIN`, `WARD_SUPERVISOR`, `ELECTION_OFFICER`) and geographic scopes.

### Group 4: Results & Collation
13. `result_submissions`: Polling unit results ledger with voter counts, ballot counts, and validation metrics.
14. `submission_party_votes`: Normalized party vote breakdown per submission (Composite PK: `[submission_id, party_id]`).
15. `result_corrections`: Tamper-evident audit ledger capturing original and revised figures, admin actor ID, and formal justification for modifications.

### Group 5: Evidence Management
16. `evidence_files`: Metadata for photos (EC8A result sheets) and videos (up to 10 minutes) stored in Cloudflare R2.
17. `evidence_upload_sessions`: Chunked or direct upload tracking session state with expiration.

### Group 6: Auditing, Queues & Messaging
18. `audit_events`: Tamper-evident append-only ledger tracking all system events, mutations, and Ray IDs.
19. `idempotency_keys`: 24-hour TTL replay-prevention ledger.
20. `outbox_events`: Transactional outbox pattern for guaranteed messaging.
21. `admin_notifications`: In-platform administrative alerts scoped by role and geographic delimitation.

---

## 3. Schema DDL Definitions & Constraints

### 3.1. States Table
```sql
CREATE TABLE `states` (
  `code` text(2) PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `is_active` integer DEFAULT 1 NOT NULL,
  `created_at` text DEFAULT (datetime('now')) NOT NULL
);
CREATE UNIQUE INDEX `states_name_unique` ON `states` (`name`);
```

### 3.2. LGAs Table
```sql
CREATE TABLE `lgas` (
  `code` text NOT NULL,
  `state_code` text NOT NULL,
  `name` text NOT NULL,
  `is_active` integer DEFAULT 1 NOT NULL,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  PRIMARY KEY(`state_code`, `code`),
  FOREIGN KEY (`state_code`) REFERENCES `states`(`code`) ON UPDATE no action ON DELETE cascade
);
CREATE INDEX `idx_lgas_state` ON `lgas` (`state_code`);
CREATE INDEX `idx_lgas_name` ON `lgas` (`state_code`,`name`);
```

### 3.3. Result Submissions & Anti-Duplication Constraint
```sql
CREATE TABLE `result_submissions` (
  `id` text PRIMARY KEY NOT NULL,
  `contest_id` text NOT NULL,
  `state_code` text NOT NULL,
  `lga_code` text NOT NULL,
  `ward_code` text NOT NULL,
  `polling_unit_code` text NOT NULL,
  `registered_voters` integer NOT NULL,
  `accredited_voters` integer NOT NULL,
  `ballots_issued` integer NOT NULL,
  `ballots_used` integer NOT NULL,
  `ballots_spoiled` integer DEFAULT 0 NOT NULL,
  `ballots_unused` integer NOT NULL,
  `valid_votes` integer NOT NULL,
  `rejected_votes` integer NOT NULL,
  `total_votes_cast` integer NOT NULL,
  `submitted_by` text NOT NULL,
  `status` text DEFAULT 'submitted' NOT NULL,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`contest_id`) REFERENCES `contests`(`id`) ON DELETE cascade,
  FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`)
);
CREATE UNIQUE INDEX `idx_pu_contest_submission` ON `result_submissions` (`contest_id`, `state_code`, `lga_code`, `ward_code`, `polling_unit_code`);
```

### 3.4. Super Admin Result Corrections Ledger
```sql
CREATE TABLE `result_corrections` (
  `id` text PRIMARY KEY NOT NULL,
  `submission_id` text NOT NULL,
  `contest_id` text NOT NULL,
  `polling_unit_id` text NOT NULL,
  `modified_by` text NOT NULL,
  `reason` text NOT NULL,
  `before_json` text NOT NULL,
  `after_json` text NOT NULL,
  `created_at` text DEFAULT (datetime('now')) NOT NULL,
  FOREIGN KEY (`submission_id`) REFERENCES `result_submissions`(`id`) ON DELETE cascade,
  FOREIGN KEY (`modified_by`) REFERENCES `users`(`id`)
);
CREATE INDEX `idx_corrections_submission` ON `result_corrections` (`submission_id`);
CREATE INDEX `idx_corrections_contest` ON `result_corrections` (`contest_id`);
```
