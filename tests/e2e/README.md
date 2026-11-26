# Chrome end-to-end harness

Google Chrome via Playwright (`channel: chrome`). The suite talks to an already running Flutter web app and the existing Hono worker. It does not reinstall dependencies on each run, does not start a seeder, and does not apply migrations.

`BASE_URL` and `API_BASE_URL` are independent. Neither is inferred from the other, and neither falls back to localhost. `TEST_ENV=production` runs read-only smoke and public GETs only. Do not run destructive tests, submissions, publishing, or account changes against production.

## One-time setup

```powershell
cd C:\Users\user\Desktop\election
npm install --prefix tests/e2e
copy tests\e2e\.env.example tests\e2e\.env
```

Fill `tests/e2e/.env` locally. The file is gitignored. Variable names:

- `BASE_URL`
- `API_BASE_URL`
- `BROWSER` (`chrome`)
- `HEADLESS` (`true` or `false`)
- `TEST_ENV` (`local`, `staging`, or `production`)
- `TEST_USER_SUPER_ADMIN_LOGIN_ID` and `TEST_USER_SUPER_ADMIN_PASSWORD`
- `TEST_USER_STATE_ADMIN_LOGIN_ID` and `TEST_USER_STATE_ADMIN_PASSWORD`
- `TEST_USER_LGA_ADMIN_LOGIN_ID` and `TEST_USER_LGA_ADMIN_PASSWORD`
- `TEST_USER_WARD_SUPERVISOR_LOGIN_ID` and `TEST_USER_WARD_SUPERVISOR_PASSWORD`
- `TEST_USER_ELECTION_OFFICER_LOGIN_ID` and `TEST_USER_ELECTION_OFFICER_PASSWORD`
- `E2E_D1_READ` (`true` only when a local or staging D1 read should follow an API read)

## Start the existing app

Leave these running. Re-running a spec does not rebuild them.

```powershell
cd C:\Users\user\Desktop\election\backend
npm run dev
```

```powershell
cd C:\Users\user\Desktop\election\mobile\flutter_app
C:\src\flutter\bin\flutter.bat run -d web-server --web-hostname=127.0.0.1 --web-port=8080
```

Point `BASE_URL` at the Flutter origin and `API_BASE_URL` at the worker origin you actually started. The Flutter development build uses its own `API_BASE_URL` dart-define, which defaults to `http://127.0.0.1:8787` only inside the app, not inside this harness.

## Commands

From the repo root:

```powershell
npm run test:e2e
npm run test:e2e:headed
npm run test:e2e:smoke
npm run test:e2e:feature -- smoke
npm run test:e2e:report
```

A single file, without reinstalling:

```powershell
cd C:\Users\user\Desktop\election\tests\e2e
npx playwright test auth/login.spec.ts
```

The HTML report is `tests/e2e/artifacts/playwright-report`. The consolidated report is `tests/e2e/artifacts/e2e-report.md`. Session storage written for repeat logins is `tests/e2e/artifacts/storage/` and is gitignored. Reports redact bearer tokens and passwords.
