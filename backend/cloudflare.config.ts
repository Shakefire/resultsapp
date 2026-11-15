import { defineConfig } from "cloudflare:config";

export default defineConfig({
  name: "electoral-results-v2",
  main: "src/index.ts",
  compatibility_date: "2024-11-01",
  compatibility_flags: ["nodejs_compat"],

  // ── D1 Database ──────────────────────────────────────────────────────────
  d1_databases: [
    {
      binding: "DB",
      database_name: "electoral-results-v2",
      database_id: "ef9179fa-7c3c-4509-94a5-ea8ddd5428c9",
      migrations_dir: "migrations",
    },
  ],

  // ── R2 Bucket ────────────────────────────────────────────────────────────
  r2_buckets: [
    {
      binding: "EVIDENCE",
      bucket_name: "electoral-evidence-v2",
    },
  ],

  // ── KV Namespace (sessions + rate-limiting) ───────────────────────────────
  kv_namespaces: [
    {
      binding: "SESSIONS",
      id: "a06f54afa1264dcdb4015aae50a58196",
    },
  ],

  // ── Environment variables ─────────────────────────────────────────────────
  vars: {
    ENVIRONMENT: "production",
    APP_NAME: "Smart Electoral Results V2",
  },

  // ── Secrets (set via cf deploy --secrets-file or npx wrangler secret put) ─
  // JWT_SECRET, ADMIN_BOOTSTRAP_KEY — never commit values here

  // ── Observability ─────────────────────────────────────────────────────────
  observability: {
    enabled: true,
  },
});
