# Smart Electoral Results V2 — Phase 1 Known Issues & Nuances

## 1. Disclosed Technical Nuances & Environmental Considerations

### 1.1. Dual CLI Authentication on Windows
- **Nuance:** The Cloudflare official `cf` CLI uses an active OAuth profile stored at `~/.config/cloudflare/config/default.json` (`hassankabeer8935@gmail.com`). However, `wrangler` CLI maintains an independent OAuth store.
- **Resolution:** Remote operations (migrations, remote queries, queue administration) utilize `cf` CLI directly with `$env:CLOUDFLARE_ACCOUNT_ID="47716e9c26df83f7d7669ff79d09608e"`. Local development and test executions utilize `wrangler` local emulation without remote credentials.

### 1.2. Drizzle ORM Type Definitions (.d.cts vs .d.ts)
- **Nuance:** `drizzle-orm@0.38.4` compiles CJS type definitions with `.d.cts` extensions. When running TypeScript with `moduleResolution: "bundler"`, TypeScript looks for `.d.ts`.
- **Resolution:** A postinstall synchronization script (`scripts/sync-types.mjs`) mirrors `.d.cts` to `.d.ts` inside `node_modules/drizzle-orm/`, ensuring 100% clean type-checking with `npm run typecheck`.

### 1.3. Cloudflare D1 Command Line Argument Length Limits on Windows
- **Nuance:** Windows `cmd.exe` imposes an 8,191-character command line buffer. Passing raw SQL statements directly in `cf d1 query --sql "..."` fails when batch sizes exceed ~30 statements.
- **Resolution:** Remote database seeding in `scripts/seed.mjs` writes SQL batches to temporary JSON payloads and invokes `cf d1 query <db> --body @temp.json`, completely bypassing shell argument limitations.

### 1.4. Phase 2 Prerequisites & Boundaries
- **Strict Execution Boundary:** Authentication endpoints, password hashing, JWT signing, result submissions, and evidence upload workflows are intentionally disabled (returning `501 PHASE_BOUNDARY_RESTRICTION`). These features are scheduled for implementation in Phase 2.
- **Mobile UI Preservation:** The Flutter mobile application in `mobile/flutter_app/` has had zero modifications during Phase 1.
