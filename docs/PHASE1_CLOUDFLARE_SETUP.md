# Smart Electoral Results V2 — Phase 1 Cloudflare Setup Guide

## 1. Cloudflare Environment & Account

A completely fresh Cloudflare account was provisioned for V2 development, with zero dependencies on obsolete configurations or credentials.

- **Cloudflare Account ID:** `47716e9c26df83f7d7669ff79d09608e`
- **Account Email:** `hassankabeer8935@gmail.com`
- **Authentication Method:** Cloudflare OAuth session (`cf auth list`)

---

## 2. Resource Inventory & Binding Configurations

| Resource Type | Resource Name | ID / UUID | Wrangler Binding | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Cloudflare D1** | `electoral-results-v2` | `ef9179fa-7c3c-4509-94a5-ea8ddd5428c9` | `DB` | Active / Migrated / Seeded |
| **Cloudflare R2** | `electoral-evidence-v2` | `electoral-evidence-v2` | `EVIDENCE` | Active |
| **Cloudflare KV** | `electoral-sessions-v2` | `a06f54afa1264dcdb4015aae50a58196` | `SESSIONS` | Active |
| **Cloudflare Queue** | `electoral-collation-alerts-v2` | `af1f9faca6fe41e497aea29417446092` | `COLLATION_ALERTS_QUEUE` | Active |
| **Dead Letter Queue** | `electoral-collation-dlq-v2` | `59d74b721163422683340dbee7049961` | `COLLATION_DLQ` | Active |

---

## 3. Worker Configuration ([wrangler.jsonc](file:///c:/Users/user/Desktop/election/backend/wrangler.jsonc))

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "electoral-results-v2",
  "main": "src/index.ts",
  "compatibility_date": "2024-11-01",
  "compatibility_flags": ["nodejs_compat"],

  "vars": {
    "ENVIRONMENT": "development",
    "APP_NAME": "Smart Electoral Results V2",
    "API_VERSION": "v2"
  },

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
      {
        "binding": "COLLATION_ALERTS_QUEUE",
        "queue": "electoral-collation-alerts-v2"
      },
      {
        "binding": "COLLATION_DLQ",
        "queue": "electoral-collation-dlq-v2"
      }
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
  },

  "observability": {
    "enabled": true
  }
}
```

---

## 4. Verification Check Commands

Verify remote resources from the terminal at any time:
```powershell
# Verify D1 connectivity
$env:CLOUDFLARE_ACCOUNT_ID="47716e9c26df83f7d7669ff79d09608e"; cf d1 query ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --sql "SELECT 1 as alive;"

# Verify R2 bucket
cf r2 buckets list

# Verify KV namespace
cf kv namespaces list

# Verify Queues
cf queues list
```
