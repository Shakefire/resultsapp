# Smart Electoral Results V2 — Phase 1 R2 Evidence Storage Specification

## 1. Storage Overview

Cloudflare R2 provides zero-egress fee, S3-compatible object storage for electoral evidence files uploaded by field officers. Evidence files authenticate and substantiate result submissions.

- **Bucket Name:** `electoral-evidence-v2`
- **Worker Binding:** `env.EVIDENCE`
- **Permitted Evidence Types:**
  - `photo`: INEC Form EC8A polling unit result sheet photos.
  - `video`: Live polling unit declaration video recordings (strictly capped at **10 minutes** maximum duration).

---

## 2. Evidence Storage Key Convention

To guarantee immutable, collision-free object paths and deterministic prefix querying, R2 keys adhere to this strict hierarchy:

```
evidence/{election_id}/{contest_id}/{state_code}/{lga_code}/{ward_code}/{polling_unit_code}/{evidence_id}.{ext}
```

### Example R2 Paths:
- **EC8A Result Sheet Photo:**
  `evidence/ELEC-GEN-2027/CONT-PRES-2027/LA/IKEJA08/01/001/ev-photo-8f7a2c10.jpg`
- **Announcement Video (under 10 mins):**
  `evidence/ELEC-GEN-2027/CONT-PRES-2027/FC/ABUJAMUNICIPAL02/01/001/ev-video-91e4b3c2.mp4`

---

## 3. Metadata Schema ([evidence_files](file:///c:/Users/user/Desktop/election/backend/src/database/schema/evidence.ts))

Every object stored in R2 is indexed in the relational D1 database:

| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `text` | Primary Key (UUID v4) | Unique evidence record identifier. |
| `submission_id` | `text` | Foreign Key -> `result_submissions.id` | Associated result submission. |
| `r2_key` | `text` | NOT NULL, UNIQUE | Canonical R2 object key. |
| `file_type` | `text` | `'photo'` \| `'video'` | Media category. |
| `file_size_bytes` | `integer` | NOT NULL | Exact byte length (max 10MB photo, 100MB video). |
| `mime_type` | `text` | NOT NULL | `image/jpeg`, `image/png`, `video/mp4`, `video/quicktime`. |
| `sha256_hash` | `text` | NOT NULL | SHA-256 cryptographic digest calculated at client and verified at edge. |
| `video_duration_seconds`| `integer`| Check `<= 600` | Mandatory for video uploads; enforced <= 600s (10 minutes). |
| `status` | `text` | `'pending'` \| `'verified'` \| `'rejected'` | Quarantine / validation status. |
| `uploaded_by` | `text` | Foreign Key -> `users.id` | Presiding officer account ID. |
| `created_at` | `text` | Default `datetime('now')` | ISO timestamp of upload. |

---

## 4. Evidence Upload Flow Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Officer as Flutter Mobile App (Officer)
    participant Worker as Cloudflare Worker (/api/v2/evidence)
    participant D1 as D1 Database (evidence_upload_sessions)
    participant R2 as Cloudflare R2 Bucket (electoral-evidence-v2)

    Officer->>Worker: POST /initiate-upload (filename, size, type, sha256, durationSeconds)
    Note over Worker: Validate video <= 600 seconds (10 min limit)<br/>Validate MIME type and size limits
    Worker->>D1: INSERT INTO evidence_upload_sessions (status: 'active', expires_at: +15min)
    Worker->>R2: Generate Presigned Put URL (TTL 15 min)
    Worker-->>Officer: 200 OK (uploadUrl, sessionId)
    
    Officer->>R2: Direct HTTP PUT (Binary payload, Content-Type, Content-Length)
    R2-->>Officer: 200 OK (ETag header)

    Officer->>Worker: POST /complete-upload (sessionId, sha256)
    Worker->>R2: HEAD object (verify size, verify existence)
    Worker->>D1: INSERT INTO evidence_files, UPDATE session ('completed')
    Worker-->>Officer: 201 Created (evidenceId, status: 'verified')
```

---

## 5. Lifecycle & Retention Policies

- **Immutable Retention:** Submitted evidence files in `electoral-evidence-v2` cannot be overwritten or deleted by non-admin accounts.
- **Abort Incomplete Multipart Uploads:** Upload sessions older than 24 hours that were never marked completed are automatically aborted by R2 lifecycle policy.
