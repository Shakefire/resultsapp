# Smart Electoral Results V2 — Phase 1 Migrations Guide

## 1. Migration Management Overview

Database migrations in Smart Electoral Results V2 are generated declaratively via **Drizzle Kit** from schema definitions in `src/database/schema/*.ts`. Migrations are versioned SQL files stored in `drizzle/` and executed through **Cloudflare D1**.

The migration ledger table is `d1_migrations`, tracking applied migration hashes, names, and timestamps.

---

## 2. Migration Execution Commands

### 2.1. Local Environment
Migrations are applied to the local SQLite state within `.wrangler/state/v3/d1`:
```bash
npm run db:migrate:local
# Equivalent to:
wrangler d1 migrations apply electoral-results-v2 --local
```

### 2.2. Remote Cloudflare D1 Database
For the remote database (`ef9179fa-7c3c-4509-94a5-ea8ddd5428c9`), execution is executed via official Cloudflare CLI using OAuth token session:
```bash
cf d1 migrations apply ef9179fa-7c3c-4509-94a5-ea8ddd5428c9 --dir drizzle
```

### 2.3. Generating New Migrations
When schema changes occur in `src/database/schema/`:
```bash
npm run db:generate
# Generates a new versioned migration in drizzle/
```

---

## 3. Applied Migrations Audit Log

### Migration: `0000_unusual_pete_wisdom.sql`
- **Tables Created:** 21 tables
- **Indexes Created:** 47 indexes and unique constraints
- **Status Local:** ✅ Executed successfully (68 commands)
- **Status Remote:** ✅ Applied successfully to remote database `ef9179fa-7c3c-4509-94a5-ea8ddd5428c9`
- **Region:** `WEUR` (Primary: `MAD`)

#### Execution Verification Output:
```json
[
  {
    "name": "0000_unusual_pete_wisdom.sql",
    "status": "✅"
  }
]
```
