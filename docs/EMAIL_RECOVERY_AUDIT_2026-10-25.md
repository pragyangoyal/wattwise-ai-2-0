# WattWise AI 2.0 — registered email, recovery and deployment audit

**Later preview-access update:** The user approved disabling Vercel Authentication for WattWise previews. The [latest preview and public-access verification](PUBLIC_PREVIEW_ACCESS.md) supersede earlier preview-SSO blockers in this report. Supabase Auth, RLS and private storage remain enabled, and production was not deployed. Email redirect/SMTP limitations remain.

**Update, 17:53 UTC:** The user subsequently approved the profile-email change. Migration `20261025175257_sync_registered_profile_email` was successfully applied to `saltnmsixbyjlgzkznrd`. Live verification: 4 profiles, 4 populated emails, all 4 match Auth, 0 mismatches; email column is text, RLS remains enabled, anonymous SELECT and client execution of private helper functions remain denied, and both synchronization triggers are enabled. Feature 2 is now **FULLY WORKING for the verified existing-user backfill and installed synchronization**. New-user/email-change synchronization was tested locally before application. Statements below saying this migration is pending describe the earlier audit snapshot. Preview protection, Auth redirect/SMTP blockers and live provider-generation limitations remain unchanged.

Updated 25 October 2026, 17:44 UTC. This report supersedes older status reports where they describe missing local credentials, missing hosted test access or the previous preview. No production release was made.

## Outcome and scope

The password-reset application flow is implemented, tested locally against hosted Supabase using disposable accounts, and deployed to a new Vercel preview. **The complete public email-recovery journey is not finished.** Three separately requested approvals remain unanswered: the profile-email migration, public preview access, and the preview Auth redirect allowlist. Custom SMTP is also not configured. No existing person's password or household data was changed.

- Target database: **WattWise AI 2.0**, `saltnmsixbyjlgzkznrd` only.
- Hosting: Techz (`techz5`), project `wattwise-ai-2-0`.
- New preview: https://wattwise-ai-2-0-f7b1aeuob-techz5.vercel.app
- Deployment: `dpl_4grQfTuLMNjuuaKAn1JvLLn6LakA`, **READY**. Vercel response `target: null` denotes a preview. Cloud build completed successfully in 55 seconds.
- Source fingerprint: `2887e98f19bd8d90478fd4b51133402120b1ec524c3ef0a571c215cec5607693`, 55 source/public/config files. Environment files, caches and tests were excluded from the deployment upload.
- Public access: **blocked by existing Vercel Authentication**. A plain request without cookies to the new `/reset-password` returned HTTP 302 to Vercel SSO. Successful checks in the existing authorized browser do not prove that friends can open it.
- Production remains the previous release. No production promotion, production environment change or unrelated project operation was performed.

## Why email was not visible, and why links go to localhost

Authenticated, read-only database queries found **4 Auth users with registered emails and 4 profiles**. `public.profiles` has `id`, `display_name`, `created_at`, and `updated_at`; the remote table still has no email column. Administrators can already see registered email in **Supabase → Authentication → Users**. Password recovery uses Supabase Auth directly and does not require a profile email column.

The signed-in Supabase dashboard revealed a separate configuration problem: **Site URL `http://localhost:3000`, and no allowed Redirect URLs**. Supabase uses the fallback Site URL when the application's redirect is not allowed. This explains the observed localhost destination. The existing callback also uses safe relative redirects, avoiding the earlier `0.0.0.0` bind-address problem.

The dashboard Emails page states that the project uses default templates and requires custom SMTP for template editing. Supabase's [official SMTP documentation](https://supabase.com/docs/guides/auth/auth-smtp) states that its default mail service only sends to project-team addresses, has restrictive limits and no delivery SLA. Arbitrary friend signup/recovery cannot be called ready on that service. No SMTP account was created and no paid email service was enabled.

## Changes made

### Password recovery application

- `src/lib/auth-flow.ts`: recovery requests now target the current application's `/reset-password`; account-existence-neutral confirmation is retained. Added verified PKCE-code and recovery-token handling, password length/confirmation validation, Auth password update and global sign-out. Password-update success and sign-out failure are reported separately.
- `src/components/password-reset.tsx`: dedicated recovery screen, read-only registered email from verified Auth, password and confirmation fields, success state, expired/used-link errors and retry link. Single-use link data is stripped from browser history. Fragment token verification requires a click, reducing accidental consumption by link previewers. No password is copied to a profile or log.
- `src/components/wattwise.tsx`: exposes the recovery page without forcing login, recognizes `/login?recover=1`, and displays verified registered email in real-user Settings. Existing signup and login remain intact.
- Standard PKCE email links require the browser/device that initiated recovery. A generated token-hash flow was also tested in a fresh browser context, but the default email template has not been changed to use that format. Do not promise cross-device Gmail links already work.

### Proposed database change — NOT applied

`supabase/migrations/20261025171719_sync_registered_profile_email.sql` adds `profiles.email`, backfills it from Auth, and uses private triggers to keep it synchronized with canonical registered email. Client attempts to spoof profile email are overwritten from Auth. Existing owner RLS and privileges remain in place; no public email directory or password column is introduced. No unnecessary email index is added because identity joins use the existing user primary key.

The existing profile timestamp trigger can update `updated_at` during backfill. Names, IDs, passwords, properties and bills are preserved. Local tests cover backfill, signup synchronization, confirmed Auth email updates, spoof prevention and ownership denial. Remote application still requires approval under the user's migration constraint. Final read-only verification confirmed **only the two original migrations are applied** and `profile_email_column_exists=false`.

Review: [change proposal](REGISTERED_EMAIL_CHANGE_PROPOSAL.md) and [exact SQL](../supabase/migrations/20261025171719_sync_registered_profile_email.sql).

### Previously prepared Gemini integration now included in preview

The existing server-side Gemini adapter and provider routing from the preceding task are included in this deployment: `src/lib/server/ai-provider.ts`, `gemini.ts`, `ocr.ts`, and the assistant/extraction routes. Existing OpenAI support remains optional. No new model training, Render service or unrelated feature refinement was performed in this email task.

### Hosting configuration

`GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` were securely configured as **sensitive, server-only, preview-only** Vercel environment variables. The existing public Supabase URL and public client key were retained. No secret values are present in this report. Preview provider selection uses its existing automatic Gemini selection and default model configuration.

## Verification results and failures

| Check | Actual result and scope |
|---|---|
| Default `npm test` | **103 passed, 8 skipped**. Six hosted SDK tests and two real Gemini tests are opt-in; skips are not passes. |
| Local database tests | **21 passed** in `postgres.test.ts`, plus **1 passed** backfill test; included in the 103 total. These execute the proposed migration locally, not remotely. |
| Full optimized browser suite | **22 passed, 3 skipped**, zero unexpected failures/flaky results. Extracted Playwright report: total 25, expected 22, skipped 3, ok true. Skips are two explicitly opt-in hosted journeys and the inapplicable missing-Supabase-configuration case. |
| Hosted Supabase SDK isolation | **6 passed** in the preceding credential-integration phase: two-user CRUD isolation, forged ownership denial, private synthetic image read/signing restrictions and cleanup. No existing user records were used. |
| Hosted real-user browser journey | **Passed separately** against the local production build and real Supabase: disposable confirmed-user login, onboarding, persisted tariff/appliance/plan, confirmed/cancelled assistant edits, reload/new-context persistence and cross-owner API denial. This is not a deployed-preview Auth test or signup-mail test. |
| Hosted recovery browser journey | **1 passed** on the corrected targeted rerun: generated single-use Auth token; read-only registered email; actual password update; old password fails; new password succeeds; token replay rejected; disposable account removed. No recovery mail was sent. |
| TypeScript / local optimized build | Both passed. |
| ESLint | **0 errors, 24 warnings**. Existing effect/dependency, image and navigation warnings remain; the recovery component adds an effect-initialization warning. This is not a warning-free result. |
| Live readiness script | Passed: Auth health HTTP 200, 40 catalogue rows, anonymous personal-data denial, application table availability, privileged private-bucket metadata and authenticated Gemini model catalogue HTTP 200. Metadata authentication is not generation verification. |
| Secret scan | **42 client build assets**, zero matches for the configured Gemini and service-role secret values. Server secrets were not placed in `NEXT_PUBLIC_*`. |
| New preview build | **READY**, cloud optimized build successful. |
| New preview browser smoke | Authorized browser loaded dashboard, appliances, catalogue, bills, analysis, simulator, recommendations, forecasting, replacement, properties, assistant, settings, onboarding, login, signup, recovery-request and invalid-recovery screens. No application-error page was observed. |
| New preview calculations | Dashboard: 286.2 modeled kWh, 490 billed kWh, 203.8 kWh unexplained difference, INR 2,246 modeled cost. Demo assistant AC reduction: **56.42 kWh / INR 423.15 estimated savings**, inventory unchanged. |
| New preview access control | App property endpoint displayed `Please sign in.` without an app session in the authorized Vercel browser. A separate plain request returned Vercel SSO 302 before reaching the app. Full unauthenticated deployed regression is blocked by that protection. |
| Real Gemini OCR/chat generation | **Not run**; explicit approval for potentially billable synthetic inference remains pending. Mocked provider tests passed. |
| Actual Gmail delivery, click-through and reset | **Not verified**; redirect allowlist empty, default SMTP restrictions and preview SSO are unresolved. |

Development/test failures were not concealed: an initial fixture quoting error was corrected; an early recovery browser assertion matched both the app alert and Next's route announcer and was scoped to `main`, then passed. A same-page token-replay test was corrected to use a new page so it actually reverified the used token. These corrected test failures do not prove that delivery to Gmail works.

## Feature-by-feature audit

Status applies to the stated evidence and scope. **FULLY WORKING** means the described core workflow passed the cited checks; it does not imply untested production behavior, real-meter accuracy or live provider generation. **PARTIALLY WORKING** means an implemented workflow has a material external or verification limitation. No unavailable feature is counted as passing.

### 1. Registered email in Supabase Auth — FULLY WORKING
Read-only live aggregate query confirms all 4 accounts have registered email. Administrator visibility is Authentication → Users; private addresses are deliberately omitted from this report.

### 2. Registered email in public.profiles — NOT IMPLEMENTED remotely
Migration is written and locally tested; remote column remains absent. Approval pending. The requested Table Editor display change is not claimed complete.

### 3. Registered email in account Settings — PARTIALLY WORKING
Uses the verified Auth user's email and a read-only input; implementation builds and recovery email display passed the hosted-account test. The deployed Settings entry screen loaded in Demo Mode; real-user Settings email was not separately checked on the deployed preview.

### 4. Signup and email confirmation — PARTIALLY WORKING
Signup outcome handling is unit tested and deployed signup screen loads. Hosted test accounts were admin-confirmed, so they do not prove email confirmation. Current localhost fallback, empty redirect allowlist and default SMTP restrictions prevent claiming a complete public signup journey.

### 5. Password login and session restoration — FULLY WORKING in tested local-app/hosted-Auth scope
Disposable confirmed users logged in; reload and a new browser context restored their persisted household. New-password login also passed. Deployed-preview login has not been exercised end to end.

### 6. Forgot-password request — PARTIALLY WORKING
Deployed recovery-request screen loads. Browser test intercepts the provider request and verifies generic confirmation and `/reset-password` redirect, without emailing anyone. Actual mail delivery remains unverified and constrained by current SMTP/redirect settings.

### 7. Password update and invalid/reused token handling — PARTIALLY WORKING overall
The actual hosted Auth password update and single-use-token rejection passed using disposable data. Deployed invalid-link screen was checked. Mailbox-to-preview recovery remains blocked; the generated-link test bypasses delivery and redirect allowlist checks.

### 8. Public email redirect configuration — BROKEN for the intended shared preview
Observed Site URL is localhost and allowlist is empty. Specific preview URL additions were requested for approval. Signup also uses a `next=/onboarding` query, which must be considered when reviewing the final callback allowlist entry. No Auth configuration was changed.

### 9. Custom SMTP for friend/public email delivery — NOT IMPLEMENTED
Dashboard reports default templates/service. No external SMTP sender is configured. Provider credentials, sender configuration and a delivery test are needed; none were invented or purchased.

### 10. Logout / session invalidation — PARTIALLY WORKING
Hosted tests sign out and recovery calls global sign-out, with honest error handling. No multi-device manual session-expiry test was performed. Existing access JWTs can remain valid until expiry; immediate revocation of every existing request is not promised.

### 11. Account deletion — NOT VERIFIED end to end
Existing protected server route now has its server-only admin key in preview. The existing cleanup ordering was inspected/tested with mocks. No personal account was destructively deleted through the app; disposable admin test cleanup is a different operation.

### 12. Setup/onboarding — FULLY WORKING in tested scope
Demo and hosted-user browser journeys create a home, add appliances, save a tariff and reach dashboard. Deployed entry screen loads.

### 13. Multi-property CRUD and isolation — FULLY WORKING in tested scope
Browser tests create/switch isolated demo homes; hosted two-user SDK/API tests deny foreign ownership. Hosted main journey persists its own property. Deployed Properties page lists the independent sample homes.

### 14. Appliance catalogue — FULLY WORKING
Live read-only seed check returns 40 entries; deployed catalogue renders them. Browser tests cover quick-add and multi-select selection.

### 15. Custom appliance creation, editing, duplication and removal — FULLY WORKING in tested scope
Demo CRUD/reload and bulk removal tests pass; hosted assistant edits and SDK CRUD persist. No shared baseline mutation occurs from a simulator experiment.

### 16. Low/medium/high usage presets — PARTIALLY WORKING verification
Existing preset implementation and shared calculation paths remain; usage inputs are covered by unit/browser workflows. Each named preset was not separately clicked on the new deployed preview.

### 17. Digital Energy Twin / appliance consumption model — FULLY WORKING as an estimate
Shared calculation tests and deployed dashboard/assistant produce consistent figures. Wattage, schedule, duty/cycle/annual-label assumptions drive estimates. There is no measured appliance-level data feed.

### 18. Tariff and cost calculations — FULLY WORKING in tested scope
Shared decimal-based energy/tariff tests and hosted tariff persistence pass. Deployed sample cost is INR 2,246 rounded. Real utilities' adjustments must be supplied through tariff/bill inputs; example rates are not automatically verified tariffs.

### 19. Interactive dashboard and charts — FULLY WORKING in tested scope
Desktop/mobile tests cover render/overflow; the new deployed dashboard displays modeled/billed values and category contributors. It identifies uncertainty rather than assigning the bill residual to an appliance.

### 20. Multi-image/PDF file selection and previews — FULLY WORKING in tested browser scope
Multi-file grouping/removal and synthetic image/PDF preview journeys pass. Limits and supported image/PDF formats are enforced. A real user's private bill was not opened by the agent.

### 21. Private bill storage — FULLY WORKING in tested hosted scope
Bucket is private, 10 MiB per file with supported image/PDF types. Hosted synthetic-upload tests verify owner read/signing and foreign-user denial, then clean up. Maximum-size multi-file uploads were not stress-tested on this new Vercel preview.

### 22. Electricity-bill OCR — PARTIALLY WORKING
Gemini image/PDF adapter, structured validation, quota/failure handling and manual review are implemented and mocked tests pass; preview key is configured. No live extraction request was made. Real OCR accuracy, quota and latency remain unverified.

### 23. Extracted/manual bill validation and reviewed history — FULLY WORKING in tested scope
Browser tests require explicit review, validate input, save/reload history, reassign bills across properties and update dashboard figures. An OCR-produced bill still needs human review; no successful real extraction is implied.

### 24. Actual-versus-modeled comparison — FULLY WORKING
Shared period-alignment calculations and browser tests pass. New preview shows 490 billed versus 286.2 modeled kWh and a 203.8 kWh unexplained gap. This cannot identify measured device consumption.

### 25. What-if simulator — FULLY WORKING
Browser tests cover recalculation, comparison, save, revert and unchanged inventory. New deployed deterministic assistant computes a two-hour AC reduction as 56.42 kWh / INR 423.15 saved for the sample period.

### 26. Bill-target planner and comfort locks — FULLY WORKING in tested scope
Unit/browser journeys verify locked AC, bounded schedule reductions, feasible/closest result and honest shortfall. This is proportional deterministic planning, not a guarantee that every requested target is reachable.

### 27. Saved simulations and target plans — FULLY WORKING for tested save/reopen paths
Demo save/reload/reopen and hosted target-plan persistence pass; snapshots retain baseline/tariff/period/constraints. Rename exists but was not separately exercised in the latest verification.

### 28. Personalized saving recommendations — FULLY WORKING as deterministic scenarios
Shared appliance/tariff engine generates the scenarios. Browser test confirms a recommendation opens its calculated change in the simulator. No guaranteed real bill reduction is claimed.

### 29. Consumption/cost forecasting — PARTIALLY WORKING verification
Deterministic history/seasonality calculation, chart/table and browser workflow pass; deployed page loads. Hosted forecast-save persistence and prediction accuracy against future real bills were not verified. No trained forecasting model is claimed.

### 30. Repair-versus-replace analysis — FULLY WORKING as an assumption-based calculator
Browser tests change energy/pricing assumptions and verify payback; shared calculation tests pass and deployed page loads. Example purchase/repair prices remain editable and were not validated against live market quotes.

### 31. CSV/PDF reports — FULLY WORKING in tested demo scope
Automated downloads were parsed for expected data/PDF pages. Property scope and saved scenario assumptions are retained. New deployed report downloads were not separately re-exercised in this smoke test.

### 32. Supported assistant commands and confirmed actions — FULLY WORKING in tested scope
Deterministic Demo Mode commands, ambiguity handling, cancellation and confirmed mutations passed browser tests; hosted confirmed edits and cross-owner denial passed. New preview AC calculation was checked. Supported patterns are bounded, not unrestricted language understanding.

### 33. Gemini conversational explanations / function calling — PARTIALLY WORKING
Native server adapter and validated shared-engine simulation tool are implemented; mocked tests pass and authenticated model discovery returns HTTP 200. Key is now preview-configured. Actual generation/tool-round behavior against Google remains NOT VERIFIED pending potentially billable-test approval.

### 34. Visitor-independent Demo Mode and reset — FULLY WORKING in tested scope
Separate browser contexts did not share saved appliance changes; reset restores independent sample data. Uses session storage and no personal-data write API. Demo needs no app signup, but Vercel preview SSO still blocks public entry.

### 35. Mobile layout and navigation — FULLY WORKING in tested Chromium scope
Browser journeys cover desktop/mobile navigation and no horizontal overflow. Safari, Firefox, assistive-technology and full accessibility audits were not performed.

### 36. Authorization and RLS — FULLY WORKING for tested ownership paths
20 application tables have RLS; authenticated owner-only policies, foreign-key constraints, protected route checks and hosted two-user isolation tests pass. Invalid generic resource parameters return input errors before an ownership lookup, without exposing personal data. This is not a penetration-test certification.

### 37. Provider quotas, cleanup and failure handling — PARTIALLY WORKING verification
Mocked tests cover missing/failing providers, authorization, stale confirmed proposals and database/file cleanup ordering. Operational cleanup warnings are surfaced. Live load/quota exhaustion and provider outage behavior were not intentionally induced.

### 38. Secret handling — FULLY WORKING for inspected configuration/assets
Server keys use preview-sensitive variables and server code. Actual configured Gemini/service keys were absent from all 42 client assets scanned. This is not a historical key-exposure audit of unrelated repositories or providers.

### 39. Public preview access — BROKEN for link-only visitors
Cloud deployment is READY, but an unauthenticated request gets Vercel SSO 302. Disabling project preview protection needs explicit approval and affects all previews. No temporary sharing bypass was created.

### 40. Production release of these fixes — NOT IMPLEMENTED
These changes were deployed only to preview. Production remains its previous version; explicit production permission is still required.

### 41. Render model backend and three-host integration — NOT IMPLEMENTED
No usable Render account tools or pushed Git deployment source are available in this session. The current preview uses existing Next.js server routes on Vercel, Supabase for Auth/data/storage, and configured Google Gemini calls. No separate Render service was created or falsely claimed connected.

### 42. Smart-meter/device measurement and trained disaggregation — NOT IMPLEMENTED
The existing product is a modeled household-energy tool. No sensor feed, appliance-level meter or trained NILM model is present. This is a scope limit, not evidence that the deterministic calculations failed.

## Security findings still open

- Supabase advisor **WARN**: leaked-password protection disabled. No setting changed; plan/availability was not assumed.
- Advisor **INFO**: `api_rate_limits` has RLS and no client policy. This is intentional closed direct access through the controlled quota RPC; it is not automatically a missing public policy.
- Default SMTP, empty redirect allowlist and preview SSO remain material delivery/access blockers.
- Existing app data and Auth remain private; exposing an administrator Table Editor email column does not authorize a public user-directory API.

## Missing configuration — names only

No required Supabase/Gemini application key is missing locally or in the **new preview**. Required preview variable names present: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`.

Production server-variable names still absent, intentionally unchanged: `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. `OPENAI_API_KEY` is optional because Gemini is supported; its absence is not an app blocker. Preview `NEXT_PUBLIC_SITE_URL` is not consumed by the current runtime; Auth redirects use browser origin. The Supabase Site URL/allowlist and SMTP settings are hosted configuration, not fixed by adding an application `.env.local` entry.

Potential SMTP management configuration names only: `smtp_host`, `smtp_port`, `smtp_user`, `smtp_pass`, `smtp_admin_email`, `smtp_sender_name`. These belong in approved Supabase Auth configuration, not browser variables. No SMTP secrets were requested in chat.

## How to try the preview

While preview protection remains, it requires the authorized Vercel account. After public-access approval, use `/dashboard?demo=1` for an independent synthetic demo, or `/dashboard?demo=1&tour=hackathon` for the repeatable presentation fixture. Try the AC assistant question and the What-if Simulator. No app login is required for Demo Mode.

Real users enter `/signup` or `/login`, then complete onboarding. Confirmed accounts have tested persistence and ownership enforcement. Public signup confirmation and forgot-password emails must wait for the redirect/SMTP/access blockers to be resolved and an actual user-controlled inbox test. Use Forgot password → enter registered email → open the fresh link in the requesting browser → choose and confirm a new password → sign in with it. Do not use localhost links on a phone to reach a desktop development server.

## High-impact next steps — not implemented

1. Approve and apply the reviewed canonical email mirror migration if Table Editor visibility is wanted.
2. Approve public preview protection change and exact preview redirect entries; preserve production settings. Review the signup `next` query when finalizing that entry.
3. Configure an approved SMTP sender, then verify actual signup confirmation and recovery email delivery/click-through with a consenting inbox owner. Do not disable email confirmation to hide delivery failures.
4. Approve a few small synthetic Gemini requests to verify real image/PDF extraction and grounded assistant answers; evaluate output against the synthetic bill before presenting OCR as demonstrated.
5. Complete a fresh public-preview browser regression and a real-user hosted-preview journey once access is public.

No unrelated improvements, new paid services, production deployment or TARAAZU changes were made.
