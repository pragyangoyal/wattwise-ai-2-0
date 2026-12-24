# WattWise AI 2.0 backend status — 2026-10-25

This record supersedes older statements that Supabase was unavailable or no cloud migration had been applied. The application is not yet fully verified for a live hackathon demonstration.

## Applied and verified

Target: **WattWise AI 2.0**, `saltnmsixbyjlgzkznrd`, `https://saltnmsixbyjlgzkznrd.supabase.co`. No unrelated project was changed.

Supabase returned `success:true` for both migrations:

- `20261025093042_wattwise_initial_backend`
- `20261025093544_wattwise_foreign_key_indexes`

Local migration filenames match hosted history. The initial remote operation included the existing catalogue seed. The seed remains independently repeatable locally.

Hosted read-only verification confirmed:

- 20 application tables, all with RLS enabled; 40 illustrative catalogue entries.
- Private `bills` bucket, 10 MiB/object, JPEG/PNG/WebP/PDF only.
- Authenticated users can insert properties, but cannot TRUNCATE them.
- Anonymous users cannot read properties or execute quota/event-trigger functions.
- Authenticated users can execute the bounded quota RPC.
- Bill/extraction composite relationship is deferrable for transactional moves.
- The 13 foreign-key index findings were resolved by the second migration.
- Security advisor has no WARN/ERROR findings. One INFO finding remains for `api_rate_limits`: RLS has no client policies intentionally, with no direct client table privileges; access is through the bounded private quota implementation.
- Performance advisor has only unused-index INFO findings (46) on the newly created database. Do not remove ownership/FK indexes just because no production workload has used them yet.

## Runtime configuration

The ignored `.env.local` now contains this project's public URL and its existing modern publishable key under the application's compatible `NEXT_PUBLIC_SUPABASE_ANON_KEY` variable. Values were not displayed. No new key was created.

Live, read-only app service checks passed outside the sandbox's network restriction:

- Auth health HTTP 200.
- All 40 catalogue entries readable using the public app credential.
- Anonymous personal data access denied.

Public hosted Auth settings returned HTTP 200 and confirmed email enabled, signup enabled, anonymous sign-ins disabled, and email confirmation required. No Auth settings were changed. Site URL, callback allowlist and email delivery are still unverified.

`SUPABASE_SERVICE_ROLE_KEY` and `OPENAI_API_KEY` are still missing. They are server-only. Normal user CRUD uses the public credential plus a verified user session and RLS; the admin key is needed for the current account-deletion path and current admin-created two-user test harness. Real OCR/LLM calls remain untested and unavailable without configuration and approved provider costs.

## Verification performed in this work

- Full automated suite: 66 passed; 5 hosted integration tests skipped for missing admin credentials.
- Actual local PostgreSQL schema/RLS/transaction suite: 20 passed, including both migration files and catalogue seed.
- Production build passed, including its TypeScript check. A sandboxed attempt failed with EPERM writing generated output; the successful run used the permitted unsandboxed build.
- All 19 protected API route/method combinations returned HTTP 401 without a session: property CRUD, account GET/PATCH/DELETE, generic data CRUD, estimate GET/POST, assistant, and bill upload/register/extract/move/preview. These unauthenticated probes did not write data.
- Production Chromium regressions: **15 passed, 1 skipped** in 56.2 seconds. The skipped case specifically targets missing Auth configuration, which is now present. These are synthetic-demo/UI regressions, not live-account persistence tests. An initial run reused a stale server started before the build; it was interrupted and is not counted as successful. The old WattWise-only preview was restarted with the current production build, available at http://localhost:3000.
- No lint script exists yet; do not report lint as passing.

Local tests and synthetic demo journeys do not prove hosted signup, confirmed-email login, two-user REST/Storage isolation, password recovery or account deletion. No real provider OCR/assistant requests, paid services, Vercel project creation or Vercel deployment were performed.

## Next verification steps

1. Verify the local and eventual production Auth callback allowlist and Site URL.
2. Use dedicated test identities to exercise registration, confirmation, login, recovery, persisted CRUD and owner isolation through the actual app and Storage HTTP APIs. Current automated hosted tests need secure server admin configuration; never paste that secret into chat.
3. Finish the application feature audit, add linting, and verify real bill fixtures/provider behavior only after the relevant configuration and cost approval.
4. Inspect the existing Vercel projects under Techz (`techz5`) and prepare deployment. Project creation and deployment still require separate approval.

Original pre-change sources are retained under `docs/backups/phase1/`. The earlier approval proposal is an audit record; its old migration filename refers to the preserved pre-deployment source, not the current hosted migration ledger.

## Local authentication redirect repair

Reproduced the reported browser failure: requests to `localhost:3000/auth/callback` and `127.0.0.1:3000/auth/callback` returned redirects to `http://0.0.0.0:3000/...`. Next reconstructed the request origin from its wildcard listening address. Updated the callback to return validated relative Location headers on both success and failure, preserving the browser's actual host without trusting forwarded host headers. Redirect target validation remains in place. All 12 targeted Auth unit tests and the production build/TypeScript check passed. The production preview was rebuilt and restarted. Existing confirmation links may already be consumed; confirmed users should open `http://localhost:3000/login` and sign in with their existing email/password.

## Repeatable hackathon demonstration

`/demo/walkthrough.html` now provides a verified 36-second recording and a plain-language guide. `/dashboard?demo=1&tour=hackathon` adds and selects a dedicated synthetic household without replacing existing demo households. A demo-only sample preview displays a fictional bill for manual review; it never claims a private upload or OCR result. See `docs/HACKATHON_DEMO.md` for the presentation flow and exact example calculations. The updated production build and typecheck passed, 67 automated tests passed with 5 hosted skips, and the recorded walkthrough browser test passed. Hosted Auth, real OCR/assistant and deployment limitations remain as above.

Advisor references: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy and https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index.
