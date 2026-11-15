// backend/src/types/env.ts
// Cloudflare Worker environment bindings — mirrors wrangler.jsonc exactly

export interface Env {
  // D1 — primary relational database
  DB: D1Database;

  // R2 — evidence file storage (photos, videos)
  EVIDENCE: R2Bucket;

  // KV — sessions and rate-limiting
  SESSIONS: KVNamespace;

  // Cloudflare Queues
  COLLATION_ALERTS_QUEUE: Queue<any>;
  COLLATION_DLQ: Queue<any>;

  // Variables
  ENVIRONMENT: string;
  APP_NAME: string;
  API_VERSION?: string;

  // Secrets (set at deploy time, never in config)
  JWT_SECRET?: string;
  ADMIN_BOOTSTRAP_KEY?: string;
}
