# Smart Electoral Results V2 — Phase 1 Entity-Relationship Diagram (ERD)

## 1. Complete System ERD

The diagram below maps all 21 tables in the Smart Electoral Results V2 schema, illustrating the primary keys, foreign keys, cardinality, and relationships across geography, elections, users, result collation, evidence storage, and audit ledgers.

```mermaid
erDiagram
    STATES ||--o{ LGAS : contains
    LGAS ||--o{ WARDS : contains
    WARDS ||--o{ POLLING_UNITS : contains

    ELECTIONS ||--o{ CONSTITUENCIES : defines
    ELECTIONS ||--o{ CONTESTS : organizes
    CONSTITUENCIES ||--o{ CONTESTS : scopes

    CONTESTS ||--o{ CONTEST_PARTIES : enrolls
    PARTIES ||--o{ CONTEST_PARTIES : participates
    CANDIDATES ||--o{ CONTEST_PARTIES : represents
    PARTIES ||--o{ CANDIDATES : sponsors

    USERS ||--o{ USER_ASSIGNMENTS : assigned
    ELECTIONS ||--o{ USER_ASSIGNMENTS : scopes
    STATES ||--o{ USER_ASSIGNMENTS : scopes

    CONTESTS ||--o{ RESULT_SUBMISSIONS : receives
    POLLING_UNITS ||--o{ RESULT_SUBMISSIONS : submits
    USERS ||--o{ RESULT_SUBMISSIONS : captures

    RESULT_SUBMISSIONS ||--o{ SUBMISSION_PARTY_VOTES : details
    PARTIES ||--o{ SUBMISSION_PARTY_VOTES : tallies

    RESULT_SUBMISSIONS ||--o{ RESULT_CORRECTIONS : audits
    USERS ||--o{ RESULT_CORRECTIONS : authorizes

    RESULT_SUBMISSIONS ||--o{ EVIDENCE_FILES : supports
    EVIDENCE_UPLOAD_SESSIONS ||--o{ EVIDENCE_FILES : completes

    USERS ||--o{ AUDIT_EVENTS : triggers
    RESULT_SUBMISSIONS ||--o{ ADMIN_NOTIFICATIONS : alerts
    CONTESTS ||--o{ ADMIN_NOTIFICATIONS : alerts

    STATES {
        text code PK "CHAR(2)"
        text name "UNIQUE"
        integer is_active
        text created_at
    }

    LGAS {
        text code PK
        text state_code PK, FK
        text name
        integer is_active
        text created_at
    }

    WARDS {
        text code PK
        text state_code PK
        text lga_code PK
        text name
        integer is_active
        text created_at
    }

    POLLING_UNITS {
        text code PK
        text state_code PK
        text lga_code PK
        text ward_code PK
        text name
        text delimitation_code "UNIQUE"
        text location_description
        real latitude
        real longitude
        integer is_active
        text created_at
    }

    ELECTIONS {
        text id PK "UUID"
        text code "UNIQUE"
        text name
        text status
        text opens_at
        text closes_at
        text created_at
    }

    CONSTITUENCIES {
        text id PK "UUID"
        text code "UNIQUE"
        text name
        text type
        text state_code FK
        text created_at
    }

    CONTESTS {
        text id PK "UUID"
        text election_id FK
        text code "UNIQUE"
        text name
        text contest_type
        text geographic_scope
        text state_code FK
        text lga_code
        text ward_code
        text constituency_id FK
        text status
        text created_at
    }

    PARTIES {
        text id PK
        text code "UNIQUE"
        text name
        text registration_code
        integer is_active
        integer display_order
        text created_at
    }

    CANDIDATES {
        text id PK "UUID"
        text contest_id FK
        text party_id FK
        text full_name
        integer is_active
        text created_at
    }

    CONTEST_PARTIES {
        text contest_id PK, FK
        text party_id PK, FK
        text candidate_id FK
        integer is_active
        text created_at
    }

    USERS {
        text id PK "UUID"
        text login_id "UNIQUE"
        text full_name
        text account_status
        integer must_change_password
        integer can_provision_users
        text provisioned_by
        text created_at
    }

    USER_ASSIGNMENTS {
        text id PK "UUID"
        text user_id FK
        text role "CANONICAL_ROLE"
        text election_id FK
        text state_code FK
        text lga_code
        text ward_code
        text polling_unit_code
        integer is_active
        text created_at
    }

    RESULT_SUBMISSIONS {
        text id PK "UUID"
        text contest_id FK
        text state_code
        text lga_code
        text ward_code
        text polling_unit_code
        integer registered_voters
        integer accredited_voters
        integer ballots_issued
        integer ballots_used
        integer ballots_spoiled
        integer ballots_unused
        integer valid_votes
        integer rejected_votes
        integer total_votes_cast
        text submitted_by FK
        text status
        text created_at
    }

    SUBMISSION_PARTY_VOTES {
        text submission_id PK, FK
        text party_id PK, FK
        integer vote_count
        text created_at
    }

    RESULT_CORRECTIONS {
        text id PK "UUID"
        text submission_id FK
        text contest_id FK
        text polling_unit_id
        text modified_by FK
        text reason
        text before_json
        text after_json
        text created_at
    }

    EVIDENCE_FILES {
        text id PK "UUID"
        text submission_id FK
        text r2_key "UNIQUE"
        text file_type
        integer file_size_bytes
        text mime_type
        text sha256_hash
        integer video_duration_seconds
        text status
        text uploaded_by FK
        text created_at
    }

    EVIDENCE_UPLOAD_SESSIONS {
        text id PK "UUID"
        text submission_id FK
        text upload_token
        text file_type
        integer expected_size_bytes
        text status
        text expires_at
        text created_at
    }

    AUDIT_EVENTS {
        text id PK "UUID"
        text actor_id FK
        text action
        text entity_type
        text entity_id
        text request_id
        text before_json
        text after_json
        text reason
        text created_at
    }

    IDEMPOTENCY_KEYS {
        text actor_id PK
        text operation PK
        text idempotency_key PK
        text response_hash
        text created_at
        text expires_at
    }

    OUTBOX_EVENTS {
        text id PK "UUID"
        text event_type
        text aggregate_type
        text aggregate_id
        text payload_json
        text status
        text created_at
    }

    ADMIN_NOTIFICATIONS {
        text id PK "UUID"
        text recipient_role
        text state_code
        text lga_code
        text ward_code
        text submission_id FK
        text contest_id FK
        text notification_type
        text title
        text message
        text payload_json
        integer is_read
        text created_at
    }
```
