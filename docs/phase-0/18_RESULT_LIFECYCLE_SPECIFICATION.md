# 18. Result Lifecycle Specification & State Machine

> **Phase:** 0.1 — Result Lifecycle & Workflow Architecture  
> **Date:** November 2026  
> **Status:** Implementation-Ready  
> **Target:** Smart Electoral Results System V2  

---

## 1. Principle of Direct Collation

In the Smart Electoral Results System V2, the legacy multi-tier approval gate is discarded. A verified election officer at a physical polling unit transmits Form EC8A results directly into Cloudflare D1. 

**Core Tenets:**
1. **Immediate Durability:** Once transmitted, the submission is immediately written to the database; it does not sit in a "pending approval" state waiting for an intermediary.
2. **Immutable Audit Trail:** Once written, a submission record is never overwritten or mutated.
3. **Controlled Publication:** Direct submission means immediate database persistence and live administrative collation observation. It does **not** mean automatic public release. Public availability remains controlled by explicit publication authority.

---

## 2. Complete 9-State Result Lifecycle

```mermaid
stateDiagram-v2
    [*] --> LOCAL_DRAFT : Officer enters figures locally
    LOCAL_DRAFT --> LOCAL_DRAFT : Auto-save & edit
    LOCAL_DRAFT --> PENDING_EVIDENCE_UPLOAD : Officer taps "Continue to Evidence"
    
    PENDING_EVIDENCE_UPLOAD --> EVIDENCE_UPLOADED : Presigned R2 uploads succeed & verified
    PENDING_EVIDENCE_UPLOAD --> PENDING_EVIDENCE_UPLOAD : Network retry / chunk resume
    
    EVIDENCE_UPLOADED --> READY_FOR_SUBMISSION : Payload assembled & validated locally
    
    READY_FOR_SUBMISSION --> SUBMITTED : POST /api/v2/results/submit (Atomic D1 write)
    READY_FOR_SUBMISSION --> READY_FOR_SUBMISSION : Network timeout (Client retries with Idempotency-Key)
    
    SUBMITTED --> AGGREGATION_PROCESSING : Async Queue Event dispatched
    AGGREGATION_PROCESSING --> AGGREGATED : Ward / LGA / State / National tallies updated
    
    AGGREGATED --> PUBLISHED : Authorized Administrator releases results
    
    AGGREGATED --> CORRECTED_SUPERSEDED : Form EC8A Correction Processed (Revision N+1 created)
    CORRECTED_SUPERSEDED --> AGGREGATION_PROCESSING : Recalculate collation tallies
```

---

## 3. State Definitions & Transitions

| State Code | State Name | Storage Location | Description | Permitted Actions |
|---|---|---|---|---|
| **01** | `LOCAL_DRAFT` | Client SQLite / SharedPreferences | Figures being transcribed from physical Form EC8A. | Edit figures, auto-save, discard |
| **02** | `PENDING_EVIDENCE_UPLOAD` | Local Filesystem & R2 In-flight | EC8A photo and declaration video being uploaded in 5MB chunks to Cloudflare R2. | Resume upload, retry failed part, abort |
| **03** | `EVIDENCE_UPLOADED` | Cloudflare R2 (Confirmed) | All media files uploaded and confirmed via SHA-256 and ETag verification. | Assemble submission payload |
| **04** | `READY_FOR_SUBMISSION` | Client Memory / Draft Store | Final review modal active; figures, evidence keys, and device metadata ready for transmit. | Tap submit, review figures again |
| **05** | `SUBMITTED` | Cloudflare D1 (Primary DB) | Atomic transaction completed. Receipt generated with confirmation code. Official record established. | View receipt, inspect certified figures |
| **06** | `AGGREGATION_PROCESSING` | Cloudflare Queue / Worker | Event consumed from Outbox queue; background worker aggregates numbers up the geographical tree. | Read-only |
| **07** | `AGGREGATED` | Cloudflare D1 & KV Cache | Polling unit numbers successfully integrated into Ward, LGA, State, and National Collation Monitors. | Administrative inspection, dispute flagging |
| **08** | `CORRECTED_SUPERSEDED` | Cloudflare D1 (Historical Table) | An authorized post-submission mathematical correction was applied. Original record marked superseded (Revision $N$); new active record created (Revision $N+1$). | Audit inspection, historical review |
| **09** | `PUBLISHED` | Cloudflare D1 & Edge CDN | Formally certified results published to the unauthenticated Public Results Platform. | Public viewing, CSV download, share |

---

## 4. Discrepancy Management & Dispute Handling

### 4.1 Automatic Discrepancy Tagging
When a result is committed to `SUBMITTED` state, the worker validates arithmetic balance and stamps discrepancy flags on the record without rejecting or altering the submission:

1. **`ARITHMETIC_MISMATCH`**: Total valid votes does not equal the sum of individual party scores.
2. **`OVER_VOTING_FLAG`**: Total votes cast exceeds accredited voters.
3. **`GEOFENCE_DEVIATION`**: Submission coordinates deviate by $> 500$ meters from registered polling unit coordinates.
4. **`EVIDENCE_MISSING`**: Form EC8A photo or declaration video failed verification or missing.

### 4.2 Non-Destructive Administrative Corrections
If an official tribunal or authorized Returning Officer verifies that an arithmetic transcription error occurred:
1. The original submission record remains **untouched** in `result_submissions` with `is_active = 0` and `superseded_by = [new_submission_id]`.
2. A formal correction record is logged in `result_corrections` containing:
   - Reason for correction (e.g. *"Transcription error corrected against physical certified Form EC8A inspected by Returning Officer"*).
   - Authorizing officer ID.
   - Legal reference / incident ticket ID.
   - Complete before-and-after diff.
3. A new submission revision (Revision $N+1$) is committed into `result_submissions`.
4. An aggregation event is triggered to automatically recompute totals up the hierarchy.
