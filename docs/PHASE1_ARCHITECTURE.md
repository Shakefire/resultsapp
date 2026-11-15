# Smart Electoral Results V2 — Phase 1 Architecture Document

## 1. System Overview

Smart Electoral Results V2 is an enterprise-grade, verifiable, and tamper-evident election results collation and dissemination infrastructure engineered specifically for the Nigerian electoral landscape. 

The backend is built as a serverless distributed application running on **Cloudflare's Global Network**, utilizing Cloudflare Workers, Hono, Drizzle ORM, Cloudflare D1 (distributed serverless relational SQLite database), Cloudflare R2 (S3-compatible object storage), Cloudflare KV (high-throughput low-latency session and lookup cache), and Cloudflare Queues (asynchronous guaranteed-delivery messaging).

```mermaid
flowchart TD
    subgraph MobileClient ["Flutter Mobile Application (Preserved UI)"]
        UI["Flutter Presentation Layer"]
        LocalDB["Local SQLite Offline Cache"]
        SyncMgr["Sync Engine (Phase 3)"]
        UI <--> LocalDB
        LocalDB <--> SyncMgr
    end

    subgraph CloudflareEdge ["Cloudflare Global Network (Edge Runtime)"]
        CF_Ray["Cloudflare Edge Entry (Ray ID / DDoS / WAF)"]
        
        subgraph Worker ["Cloudflare Worker Backend (Hono)"]
            Router["Hono API Router (src/app.ts)"]
            CORS["CORS & Security Middleware"]
            HealthCheck["Health Check /api/v2/health"]
            GeoAPIs["Geography & Reference Read APIs"]
            QueueConsumer["Queue Consumer (src/queues/consumer.ts)"]
            
            Router --> CORS
            CORS --> HealthCheck
            CORS --> GeoAPIs
        end

        subgraph StorageBindings ["Cloudflare Native Infrastructure"]
            D1["Cloudflare D1 Database\n(electoral-results-v2)\nID: ef9179fa-7c3c-4509-94a5-ea8ddd5428c9"]
            R2["Cloudflare R2 Storage\n(electoral-evidence-v2)"]
            KV["Cloudflare KV\n(electoral-sessions-v2)\nID: a06f54afa1264dcdb4015aae50a58196"]
            Queues["Cloudflare Queues\n(electoral-collation-alerts-v2)"]
            DLQ["Dead Letter Queue\n(electoral-collation-dlq-v2)"]
        end
    end

    SyncMgr -- "HTTPS / TLS 1.3" --> CF_Ray
    CF_Ray --> Router
    Router --> D1
    Router --> R2
    Router --> KV
    Router --> Queues
    Queues --> QueueConsumer
    QueueConsumer --> D1
    QueueConsumer -- "Failures (3 Retries)" --> DLQ
```

---

## 2. Technology Stack & Component Responsibilities

| Component | Technology | Role & Responsibility |
| :--- | :--- | :--- |
| **Edge Compute** | Cloudflare Workers | Serverless, globally distributed execution environment running close to Nigerian network edge colos (Lagos, London, Madrid, Frankfurt). Zero cold-starts. |
| **API Framework** | Hono (`hono@^4.6.14`) | High-performance, lightweight web standards-compliant router with built-in CORS, error logging, and JSON serialization. |
| **Relational Database** | Cloudflare D1 | Serverless SQLite database with global read replicas and serialized ACID writes. 21 normalized relational tables. |
| **Object-Relational Mapping** | Drizzle ORM (`drizzle-orm@^0.38.4`) | Strict TypeScript schema definition, type-safe queries, composite primary keys, and automated SQL migration generation. |
| **Evidence Storage** | Cloudflare R2 | S3-compatible, zero-egress-fee object store housing EC8A ballot photos and video audit evidence up to 10 minutes in duration. |
| **High-Speed Cache** | Cloudflare KV | Globally replicated key-value storage for session tokens, revoked credentials, and distributed rate-limiting. |
| **Asynchronous Message Broker** | Cloudflare Queues | Guaranteed-delivery, at-least-once message queues for decoupled collation recalculation and in-platform administrative alerts. |
| **Dead-Letter Handling** | Cloudflare Queues DLQ | Captures unprocessable alert batches after 3 retry attempts for administrative forensics and zero data loss. |
| **Automated Testing** | Vitest (`vitest@^2.1.8`) | Fast, native ESM unit and integration testing validating infrastructure, geography integrity, database schemas, and queue handlers. |

---

## 3. Data Flow Architecture

### 3.1. Health Check & Diagnostics Flow
```mermaid
sequenceDiagram
    autonumber
    actor Client as Monitoring / Health Probe
    participant Worker as Hono Worker (/api/v2/health)
    participant D1 as Cloudflare D1
    participant R2 as Cloudflare R2
    participant KV as Cloudflare KV
    participant Queue as Cloudflare Queues

    Client->>Worker: GET /api/v2/health
    Worker->>D1: SELECT 1; (Measure roundtrip latency)
    D1-->>Worker: OK (e.g. 0.3ms)
    Worker->>R2: Verify EVIDENCE binding
    Worker->>KV: Verify SESSIONS binding
    Worker->>Queue: Verify COLLATION_ALERTS_QUEUE binding
    Worker-->>Client: 200 OK (Full diagnostics, zero secrets exposed)
```

### 3.2. Asynchronous Queue Processing & Dead Letter Flow
```mermaid
sequenceDiagram
    autonumber
    participant Event as System Trigger / Worker Producer
    participant AlertQueue as electoral-collation-alerts-v2
    participant Consumer as Worker Queue Consumer (queue())
    participant D1 as D1 Database (admin_notifications)
    participant DLQ as electoral-collation-dlq-v2

    Event->>AlertQueue: send(TURNOUT_ANOMALY_ALERT)
    AlertQueue->>Consumer: Batch Delivery (max 10 messages)
    alt Successful Processing
        Consumer->>D1: INSERT INTO admin_notifications
        Consumer->>AlertQueue: message.ack()
    else Processing Failure (e.g. transient D1 error)
        Consumer->>AlertQueue: message.retry() (up to 3 times)
        Note over AlertQueue,DLQ: After 3 failed attempts
        AlertQueue->>DLQ: Route message to DLQ
    end
```

---

## 4. Environment Bindings Configuration

Worker environments are strictly isolated across three tiers (`development`, `staging`, and `production`), mirrored in [wrangler.jsonc](file:///c:/Users/user/Desktop/election/backend/wrangler.jsonc):

```jsonc
{
  "name": "electoral-results-v2",
  "main": "src/index.ts",
  "compatibility_date": "2024-11-01",
  "compatibility_flags": ["nodejs_compat"],
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "electoral-results-v2",
      "database_id": "ef9179fa-7c3c-4509-94a5-ea8ddd5428c9",
      "migrations_dir": "drizzle"
    }
  ],
  "r2_buckets": [
    {
      "binding": "EVIDENCE",
      "bucket_name": "electoral-evidence-v2"
    }
  ],
  "kv_namespaces": [
    {
      "binding": "SESSIONS",
      "id": "a06f54afa1264dcdb4015aae50a58196"
    }
  ],
  "queues": {
    "producers": [
      { "binding": "COLLATION_ALERTS_QUEUE", "queue": "electoral-collation-alerts-v2" },
      { "binding": "COLLATION_DLQ", "queue": "electoral-collation-dlq-v2" }
    ],
    "consumers": [
      {
        "queue": "electoral-collation-alerts-v2",
        "max_batch_size": 10,
        "max_batch_timeout": 5,
        "max_retries": 3,
        "dead_letter_queue": "electoral-collation-dlq-v2"
      }
    ]
  }
}
```
