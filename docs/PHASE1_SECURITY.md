# Smart Electoral Results V2 — Phase 1 Security Specification

## 1. Security Architecture Principles

Smart Electoral Results V2 is designed according to **Zero Trust** and **Defense in Depth** principles. The application processes sensitive electoral data in an adversarial environment.

### Core Security Tenets:
1. **Server-Side Enforcement:** Permissions, duplicate checks, and field modifications are strictly enforced by backend logic and database constraints, never trusted from Flutter client inputs.
2. **Least Privilege & Role Isolation:** Canonical roles (`SUPER_ADMIN`, `STATE_ADMIN`, `LGA_ADMIN`, `WARD_SUPERVISOR`, `ELECTION_OFFICER`) are checked against geographic delimitations.
3. **No External Attack Surface:** In-platform notifications operate without Firebase, Twilio, or third-party webhooks.
4. **Tamper-Evident Append-Only Auditing:** Modifying results creates permanent audit entries in `result_corrections` and `audit_events`.

---

## 2. Infrastructure Security Controls

### 2.1. Cloudflare Edge Perimeter
- **DDoS Mitigation & WAF:** Automated edge rate-limiting and DDoS mitigation through Cloudflare Global Network.
- **TLS 1.3 Strict Mode:** All client-to-edge communication requires TLS 1.3 with modern cipher suites.
- **Ray ID Traceability:** Every HTTP request receives a unique `cf-ray` identifier persisted in audit logs for end-to-end request tracing.

### 2.2. D1 Database Protections
- **SQL Injection Prevention:** 100% parameterized queries via Drizzle ORM. Zero string concatenation of user-supplied variables into SQL.
- **ACID Serialized Writes:** Concurrent submissions for the same PU/Contest fail immediately due to the unique index constraint (`idx_pu_contest_submission`), preventing race conditions.
- **Append-Only Ledgers:** `audit_events`, `result_corrections`, and `idempotency_keys` operate with zero non-admin UPDATE or DELETE capabilities.

### 2.3. R2 Evidence Protection
- **Presigned Upload URLs:** Mobile clients never obtain R2 administrative credentials. All uploads use temporary, scoped presigned URLs with 15-minute expiration.
- **SHA-256 Digest Verification:** Client-provided hashes are validated against object contents before metadata is committed to D1.
- **Content-Length & Duration Enforcement:** Photos strictly capped at 10MB; videos strictly capped at 100MB and **10 minutes (600s)**.

---

## 3. Secret & Credential Management

- **Zero Hardcoded Secrets:** Neither `wrangler.jsonc` nor git repository contains production secrets.
- **Environment Secrets:** Secrets such as `JWT_SECRET` and `ADMIN_BOOTSTRAP_KEY` are injected exclusively at runtime via Cloudflare Secrets Store or `wrangler secret put`.
- **Diagnostics Isolation:** The health check endpoint `GET /api/v2/health` verifies connectivity without returning passwords, tokens, connection strings, or internal infrastructure keys.
