# 21. Final Open Decisions & Phase 1 Readiness Checklist

> **Phase:** 0.1 — Architectural Sign-Off & Open Decision Log  
> **Date:** November 2026  
> **Status:** Awaiting Explicit User Approval Before Phase 1  
> **Target:** Smart Electoral Results System V2  

---

## 1. Overview of Key Decisions & Architectural Consensus

This document consolidates the architectural decisions established during Phase 0 and Phase 0.1, highlights items requiring explicit executive sign-off, and presents the Phase 1 readiness verification checklist.

---

## 2. Table of Owner-Approved Business Rules & Binding Decisions

| # | Domain | Architectural Decision | Confirmed Rule | Status |
|---|---|---|---|:---:|
| **D-01** | **Election Hierarchy** | Distinction between Parent Election and Child Contests | Separate `elections` (e.g. *General Election 2027*) from `contests` (e.g. *Presidential*, *Lagos West Senatorial*). Polling units receive results per **contest**. | **APPROVED BY OWNERS** |
| **D-02** | **Party Vote Storage** | Unstructured JSON vs Relational Rows | **Hybrid Approach:** Structured ballot stats header + normalized `submission_party_votes` child rows + signed `figures_json` immutable snapshot. | **APPROVED BY OWNERS** |
| **D-03** | **Video Evidence Policy** | Cloudflare R2 Multipart Chunked Uploads | 5MB chunked multipart uploads to R2 for declaration videos up to 10 minutes (150MB), with chunk-level auto-resume. | **APPROVED BY OWNERS** |
| **D-04** | **Result Editing Monopoly** | Permission to modify submitted Form EC8A figures | **ONLY `SUPER_ADMIN`** can edit submitted results. `STATE_ADMIN`, `LGA_ADMIN`, `WARD_SUPERVISOR`, `ELECTION_OFFICER` are strictly blocked. Complete before/after audit trail preserved. | **APPROVED BY OWNERS** |
| **D-05** | **Zero Duplicate Submissions** | Submission uniqueness constraint | Exactly **ONE** original submission per `CONTEST + POLLING_UNIT`. Second submissions rejected with `409 Conflict`. Retries return existing receipt. | **APPROVED BY OWNERS** |
| **D-06** | **Administrator Alerts** | In-platform notifications upon submission | Immediate alert generated for scoped administrators (Super Admin, State Admin, LGA Admin, Ward Supervisor) via native Cloudflare D1/Queue. Notification failure never reverses submission. | **APPROVED BY OWNERS** |
| **D-07** | **Zero Review Gate for Collation** | Visibility of submitted results to administrators | Submitted results become visible immediately to authorized collation monitors within geographic scope. No approval gate required. | **APPROVED BY OWNERS** |
| **D-08** | **Public Portal Access** | Unauthenticated public results release policy | Public exposure requires explicit owner/Super Admin release. Public view redacts declaration videos containing officer faces. | **Awaiting Final Release Policy** |

---

## 3. Phase 1 Readiness Checklist

Phase 1 (Database Migration & Cloudflare Workers Backend Implementation) must **NOT** begin until all items below are satisfied:

- [x] **Flutter Mobile Application Preserved:** 100% of UI screens, widgets, design tokens, and local offline validation preserved in `mobile/flutter_app/`.
- [x] **Zero Obsolete Backend Dependencies:** Old Cloudflare worker URLs, legacy migrations (0001–0010), and deprecated backend scripts completely excised.
- [x] **Complete Screen Inventory Verified:** 22 screen classes, 12 named routes, 3 dashboard variants, and 4 workflow steps fully mapped.
- [x] **Standardised Role Taxonomy:** Canonical uppercase roles (`SUPER_ADMIN`, `STATE_ADMIN`, `LGA_ADMIN`, `WARD_SUPERVISOR`, `ELECTION_OFFICER`) established across all schemas and API specifications.
- [x] **Multi-Contest Data Model Designed:** Parent election $\rightarrow$ contest $\rightarrow$ constituency $\rightarrow$ candidate $\rightarrow$ party $\rightarrow$ PU architecture validated.
- [x] **Hybrid Relational Result Schema Specified:** Transactional insertion, duplicate prevention, and zero-lag collation SQL specified.
- [x] **Evidence Upload Protocols Specified:** Presigned PUT for photos, S3 multipart chunked uploads for 10-minute declaration videos.
- [x] **Exhaustive API Contracts Defined:** Complete endpoint specifications covering all 18 functional domains.
- [ ] **Explicit User Architectural Approval:** User reviews Phase 0.1 deliverables and grants formal approval to proceed to Phase 1.

---

## 4. Next Step: Phase 1 Scope

Upon receipt of explicit approval:
1. **D1 Migration Execution:** Create `database/migrations/0001_initial_v2_schema.sql` implementing the approved hybrid relational schema.
2. **Cloudflare Worker Backend:** Implement typed Hono routes in `backend/src/` matching the approved API contracts.
3. **Integration Verification:** Connect Flutter mobile app to the real backend and verify end-to-end result capture, multipart upload, and live collation.
