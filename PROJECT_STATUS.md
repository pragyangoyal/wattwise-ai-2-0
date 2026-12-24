# Current preview and recruiter availability

The latest verification is in [PRE_PRODUCTION_REVIEW.md](docs/PRE_PRODUCTION_REVIEW.md) and [RECRUITER_AVAILABILITY.md](docs/RECRUITER_AVAILABILITY.md). The security-patched public Demo passed 22 browser checks and a separate backend-independence test. Hosted redirects now match the Git-main preview. Actual inbox verification on that origin remains pending; Gemini currently rejects free-tier generation, real-user browser transport checks are not fully passing, and production release remains on hold. Older results below are historical and must not be treated as current inbox/provider certification.

# Historical: actual inbox signup and recovery verified — 26 October 2026

See [actual email verification](docs/ACTUAL_EMAIL_VERIFICATION_2026-10-26.md). After the user completed redirect/SMTP settings, genuine signup confirmation and recovery emails were received in the connected Google inbox for a unique disposable address. Actual confirmation reached onboarding; actual recovery changed the test password; old password rejected/new accepted. Disposable account cleanup verified. Existing accounts/passwords, application code, settings and production deployment were unchanged by this test. This supersedes the earlier mail-delivery NOT VERIFIED/SMTP redirect blockers for the tested preview flow. Cross-device handling and broad deliverability/throughput remain unverified; Gmail sending limits still apply.

---

# Latest: Real User Mode readiness — 26 October 2026

See [PASS / FAIL / NOT VERIFIED readiness report](docs/REAL_USER_READINESS_2026-10-26.md). Final public preview: https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app. Corrected unavailable/slow Gemini defaults to explicitly selected free-tier-supported `gemini-3.5-flash-lite`, and guarded repeated active-property selection. No UI redesign/calculation changes. Tests: 104 default passes / 9 opt-in skips, 7 hosted SDK passes, 22 demo browser passes / 1 inapplicable skip, desktop/mobile real-user lifecycles and deletion passed, 4 non-AI deployed journeys passed, final provider API test passed, 20/20 protected probes denied, 42 client assets with zero secret matches. Hosted Auth URL approval, custom SMTP and actual inbox verification remain outstanding, so unrestricted public signup is NOT launch-ready. No hosted Auth setting/schema/production release was changed in this readiness task. Older statuses below are historical.

---

# Current consolidated audit — 26 October 2026

See [the current 42-feature audit](docs/WATTWISE_AUDIT_2026-10-26.md) for present status, scoped test evidence, actual deployed timeout/rerun results, completed email/sidebar/public-preview changes, environment names and remaining email/Gemini/Render limitations. Report preparation made no application, schema, Auth setting or deployment changes.

---

# Latest: preview access is public — 25 October 2026

Following explicit user approval, Vercel Authentication was disabled for WattWise preview deployments only. https://wattwise-ai-2-0-fcy6t2pjm-techz5.vercel.app is publicly reachable: fresh unauthenticated Demo/login/signup requests returned 200, while protected property/account APIs returned 401. Supabase RLS remains enabled on all 20 tables; bill storage remains private. No production deployment or Auth/SMTP configuration change. See [public access verification](docs/PUBLIC_PREVIEW_ACCESS.md) for the test results and remaining email limitations. Older preview-SSO-blocked statements below are historical.

---

# Latest: sidebar clipping fixed — 25 October 2026

The left navigation now scrolls independently so links below Properties remain reachable on short desktop and mobile screens. CSS-only application change; Chromium checks passed at 1365×640, 1024×600 and 390×640. Optimized build/TypeScript passed. Latest preview https://wattwise-ai-2-0-fcy6t2pjm-techz5.vercel.app is READY; dashboard and Settings navigation verified in the authorized browser. Existing Vercel preview protection remains, production is unchanged. See [sidebar fix evidence](docs/SIDEBAR_SCROLL_FIX.md).

---

# Latest: profile email migration applied — 25 October 2026

The user approved creating the registered-email column. Migration `20261025175257_sync_registered_profile_email` is now applied to WattWise Supabase `saltnmsixbyjlgzkznrd`. Live checks confirm `public.profiles.email` exists, all 4 profiles have email matching Auth, zero mismatches, two enabled synchronization triggers, owner RLS enabled, anonymous profile SELECT denied and private helper execution denied to clients. Existing Auth redirect/SMTP/public-preview approval blockers are unchanged. No application redeployment is needed for the database column to appear in Supabase Table Editor.

---

# Latest: registered-email recovery preview and audit — 25 October 2026

See [current feature-by-feature audit](docs/EMAIL_RECOVERY_AUDIT_2026-10-25.md). Password recovery is implemented and verified with a disposable hosted Auth account. New preview `https://wattwise-ai-2-0-f7b1aeuob-techz5.vercel.app` is READY and includes preview-only sensitive Gemini/admin configuration. Default tests: 103 passed / 8 skipped; full browser regression: 22 passed / 3 skipped; build/type checks passed; lint 0 errors / 24 warnings. The email-mirror migration is locally tested but NOT applied pending approval. Supabase Site URL is localhost with an empty redirect allowlist; default SMTP restrictions and preview Vercel SSO remain unresolved. Complete public Gmail recovery is NOT verified. No production release or existing-user data changes. Older entries below are historical.

---

# Latest: Gemini and Supabase keys configured locally — 25 October 2026

See [current integration status](docs/GEMINI_SUPABASE_SETUP_2026-10-25.md). Gemini authenticated model discovery and Supabase privileged metadata checks passed. Gemini adapter implemented locally; hosted Supabase isolation tests passed 6/6 and the real-user browser journey passed. Live Gemini generation awaits billing approval. Render access/source and hosted environment configuration remain pending. No production deployment or database schema change.

---

# Latest: targeted enhancement and preview verification — 25 October 2026

See [implementation and verification report](docs/ENHANCEMENT_VERIFICATION_2026-10-25.md). Final local tests: 86 passed / 5 hosted skips; full browser tests: 21 passed / 2 skips; final targeted browser tests: 5 passed. Build and type checks passed; lint has 0 errors / 23 warnings. Preview is deployed separately from production. Public access is pending explicit approval to change preview SSO protection. Real email and hosted two-user journeys remain unverified. No database migration or production release was performed.

---

# WattWise AI 2.0 status

## Production deployment — 2026-10-25

The existing final application is now deployed at **https://wattwise-ai-2-0.vercel.app**, under Techz (`techz5`). Vercel reports READY. Local and cloud production builds passed; public page checks and the Chromium demo workflow passed. No application source, functionality, UI, Supabase schema or user data was changed during deployment. Public demo access requires no login; personal data requires an app login. Server OpenAI/admin keys remain absent, and production signup/recovery email redirects remain unverified. See `docs/VERCEL_DEPLOYMENT.md` for the exact release identity, configuration and limits. Older no-deployment statements below are historical.

## Current backend update — 2026-10-25

The approved backend and FK-index migrations are now applied to **WattWise AI 2.0** (`saltnmsixbyjlgzkznrd`). Hosted verification confirms 20 RLS tables, 40 catalogue entries, private bill storage and restricted database privileges. The app's public Supabase runtime credentials are configured. Auth health/catalogue access/anonymous denial checks passed. Email signup is enabled, email confirmation is required, and anonymous sign-ins are disabled.

Current checks: 66 automated tests passed, 5 hosted tests skipped; 20 local PostgreSQL tests passed; production build/TypeScript passed; all 19 protected API route/method probes returned 401 without a session; production Chromium regressions had 15 passed and 1 skipped (the missing-Auth-configuration case no longer applies). Admin and OpenAI keys remain absent; hosted account journeys and real OCR/LLM remain unverified. No deployment was performed. See `docs/BACKEND_DEPLOYMENT_STATUS.md` for authoritative details and limitations. Older entries below are historical and may describe the state before connection/migration.

Application modules are implemented, with local verification described below. A follow-up completion audit found and fixed a migration syntax error and signup/callback edge cases. No external credentials have been supplied. Live service verification remains outstanding; this is not a claim that unconfigured external services have been tested.

- [x] Deterministic energy, uncertainty, tariff, scenario, recommendation, forecast and replacement calculations; unit verified.
- [x] Supabase schema, owner RLS, private storage, quotas, transactional snapshots and 40-appliance catalogue seeds authored. Live migration/RLS checks await credentials.
- [x] Supabase signup/login/recovery/logout, callback exchange, session refresh, profile and account deletion implemented. Live email/account lifecycle awaits credentials.
- [x] Property-scoped persisted appliances, reviewed bills, scenarios and tariffs implemented with server validation and ownership checks.
- [x] Dashboard, category/appliance analysis, billing comparison, recommendations and six-period forecasts implemented with calculated data and empty states.
- [x] Repair-or-replace calculator and CSV/PDF report exports implemented and browser verified.
- [x] Private grouped upload, actual OCR adapter, null-preserving review, signed previews, contextual AI and deterministic tools implemented. Live services await credentials.
- [x] Clearly isolated browser-persistent synthetic demo with appliance data, reviewed synthetic bill and saved sample scenario implemented.
- [x] First production build and TypeScript passed. Dependencies audited with zero reported vulnerabilities after updates.
- [x] Production builds, TypeScript, 16 production-server Chromium workflows, desktop/mobile screenshots, and exported PDF visual review passed. The final forecast regression rebuild also passed.

## Observed checks

- Follow-up automated suite: **58 passed, 5 live Supabase tests skipped**. Includes the earlier calculation, upload, OCR parsing, authorization, AI tool and CSV tests, plus 13 actual PostgreSQL migration/RLS/transaction/policy tests and 11 signup/login/recovery/callback regressions. Provider responses in auth unit tests are mocked and are not live email/account verification.
- The full migration and 40-entry seed execute on PostgreSQL through PGlite. The tests provide only the Supabase platform-owned auth/storage schema and JWT subject fixture. Production application data still uses Supabase; PGlite is a development test dependency, not a substitute backend. Hosted Auth, Storage HTTP behavior and cloud-specific grants/configuration remain unverified.
- Fixed `api_rate_limits.window`, a reserved SQL keyword that blocked clean setup, by renaming it to `window_start` throughout the initial migration and quota function. The full migration and quota enforcement now pass real PostgreSQL execution.
- Fixed signup with email confirmation disabled so a returned session routes immediately to onboarding. Confirmation-required projects retain the email confirmation flow. Callback failures now use a safe login error state, and signup recovery no longer requires a name field.
- Added `npm run check:services` for redacted, read-only configuration/health/schema/private-bucket checks, `npm run test:db` for PostgreSQL tests, and `npm run test:live` to load `.env.local` automatically for opt-in hosted two-user checks. Readiness currently reports the four missing key values and blocks live checks.
- Production Chromium suite: **16 passed**, including onboarding, catalogue and appliance CRUD, bulk operations, reviewed bill entry and latest-bill selection, reassignment, property isolation, saved scenario correctness/persistence, forecast display, replacement payback, contextual deterministic demo responses, CSV/PDF downloads, and mobile navigation. The final suite also verifies recommendation-to-simulator navigation (5 h/day and 28.2 kWh saved), usage presets, optional printed bill fields, expired-email-link error states, and password recovery without a required signup name.
- Desktop 1440px and mobile 390px screenshots visually reviewed. No browser runtime errors or console warnings; no mobile horizontal overflow in dashboard.
- PDF export parsed successfully and all three pages rendered and visually reviewed: branded tables, readable rounded values, bill/cost comparison, scenario results, assumptions and page numbers. CSV content checks and formula-injection regression tests passed.
- Production build passed using Next's WebAssembly compiler and webpack. Windows application control blocks the native SWC binary; `scripts/next.mjs` selects the installed Wasm compiler on Windows. Linux/Vercel uses the standard native path.
- First development-server browser run exposed blocked HMR origin and absent hydration. Added explicit local development origins; final browser testing used the actual production server. Failed/incomplete runs are not counted as passes.

## Route inventory

`/`, `/login`, `/signup`, `/onboarding`, `/dashboard`, `/catalogue`, `/appliances`, `/bills`, `/analysis`, `/simulator`, `/recommendations`, `/forecasting`, `/replacement`, `/properties`, `/assistant`, `/settings`.

API routes: properties, property-scoped resource CRUD, account/profile, transactional estimates, bill upload/registration/extraction/signed previews/reassignment, and contextual AI. Auth email callbacks use `/auth/callback`.

## Honest limits and remaining blockers

- No Supabase project has been provisioned or migrated here. Real signup, email confirmation/recovery, session refresh, database CRUD/RLS, Storage operations, transactional RPCs and deletion must be verified against the configured project. Five opt-in two-user integration tests are provided.
- No real OCR/LLM API requests have been made without a key. OCR review UI and parsing/tool boundaries are implemented/tested, but real utility formats, confidence quality and provider failures require live fixtures.
- Demo persistence is local browser storage, explicitly synthetic, and isolated from real accounts. It does not verify the Supabase backend or impersonate an LLM/OCR service.
- Historical forecasts use a daily-average baseline after three distinct reviewed periods. Configured seasonal changes are added from current appliance assumptions; historical inventory is assumed stable. This is a transparent baseline, not trained machine learning.
- Cancellation can stop multipart requests and later direct-upload files; an active direct Storage request can finish. Storage/database compensation and large-upload registration are implemented but await live-service verification.
- No Vercel deployment was created. Configuration and exact setup instructions are included; external deployment requires the user's account and environment values.
- User selected Supabase and Vercel connections. Both integrations were confirmed available but not installed/authorized at the last connection check. Selecting that setup path does not grant account access; the user must complete installation and OAuth authorization. The server OpenAI key is separately required for OCR/LLM verification.

## External setup required

Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, apply `supabase/migrations/202610250001_wattwise.sql` and `supabase/seed.sql`, and configure Supabase auth callback URLs. `SUPABASE_SERVICE_ROLE_KEY` is server-only and used for account deletion. `OPENAI_API_KEY` enables actual OCR and AI explanations. See `.env.example`, `README.md`, and `docs/BACKEND.md`.

Large files upload directly to private Supabase Storage, followed by server byte/PDF validation and registration, avoiding Vercel function request-body limits. Cancellation occurs between direct-storage files; an already-running Storage request may finish. File-system/database/storage transactions cannot span services, so bill reassignment uses a database transaction plus compensating storage moves.

External verification requires Supabase credentials and an OCR/LLM API key. Missing services must produce actionable errors, never fabricated results.

## Current local preview

The final production server is running at http://localhost:3000. Open /dashboard?demo=1 for the explicitly synthetic demo. Start it again with npm run start after a successful npm run build. Final production build, TypeScript, 58 automated tests and 16 browser tests passed. Five credential-gated live Supabase tests were skipped. No live deployment has been created.

## Follow-up completion pass (2026-10-25)

The corrected migration, signup/callback handling, service readiness checks, and live-test wrapper are implemented. Production build and TypeScript passed. All 58 automated tests passed, with five hosted Supabase tests skipped for missing credentials. All 16 Chromium tests passed against the production server; the dependency audit reported zero vulnerabilities. The service readiness checker and live-test wrapper both report missing configuration without exposing secret values.

An ignored .env.local file has been created without credentials. Supabase and Vercel integrations were offered; the user selected that setup path, but installation/OAuth authorization has not yet been confirmed and no corresponding service tools are available. No cloud project was modified, no hosted migration was applied, no real provider generation was performed, and no Vercel deployment was created. These remain pending user account access and the server OpenAI key. The local production preview is running at http://localhost:3000.
