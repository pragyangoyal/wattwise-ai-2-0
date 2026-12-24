# WattWise AI 2.0 — Real User Mode readiness report

**Later actual-inbox verification — PASS:** The user subsequently completed hosted redirect/SMTP setup. [Genuine confirmation and recovery email tests](ACTUAL_EMAIL_VERIFICATION_2026-10-26.md) now passed on this same preview: both messages received, real confirmation opened onboarding, real recovery changed only a disposable account's password, old/new password behavior verified and account removed. Earlier FAIL/NOT VERIFIED email-setting/delivery entries below describe the pre-setup snapshot and are superseded for the tested inbox/browser flow. Broad deliverability and cross-device handling are not certified.

**26 October 2026, Asia/Calcutta.** Existing application preserved; no rebuild from scratch, UI redesign, database migration or production release. Only the targeted runtime fixes and verification changes below were made.

## Decision

**FAIL — unrestricted public onboarding is not launch-ready yet.** Core confirmed-user workflows, security, account cleanup and real Gemini integrations have passing evidence. Hosted email URL configuration and SMTP remain unresolved, and delivery/click-through using an actual consenting inbox is **NOT VERIFIED**. An admin-confirmed disposable account is not evidence that a friend can complete registration by email.

**Final public preview:** https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app

- [Demo Mode](https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app/dashboard?demo=1) — no signup or Vercel login.
- [Real User login](https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app/login) — existing confirmed accounts.
- [Signup](https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app/signup) — UI available; email completion is not certified.
- Final preview deployment: `dpl_BzvA7PzXSpXcBrvZ2draHmrpNWuj`, READY, target `null` (preview).
- Source fingerprint: `e85841a21a8cc2410c4cd4770f3d9ae8563666d61a2fcbeb4824e2280b34c399`.
- Project/team: `wattwise-ai-2-0`, Techz (`techz5`). Supabase: `saltnmsixbyjlgzkznrd`.
- Production still points to `dpl_7iwgQ8VmwKKSv4zypDtSWbpbXfBA`. No alias or production routing change was made.

## PASS / FAIL / NOT VERIFIED results

| Requirement/workflow | Result | Evidence and precise scope |
|---|---|---|
| Preserve working Demo Mode | **PASS** | Full optimized local browser regression: 22 passed, 1 inapplicable configuration test skipped. Includes independent visitors, reset, appliances, analysis, simulator, target planner/locks, recommendations, forecast, assistant, CSV/PDF and mobile journeys. Final preview opened in a new browser with zero cookies, no bypass headers, HTTP 200 and the actual demo dashboard. |
| Public registration UI/outcome handling | **PASS** for inspected/tested UI logic | Existing signup session/confirmation handling has unit coverage; no fabricated authenticated session is created when confirmation is required. This is not a completed mail-based signup test. |
| Email signup enabled and confirmation enforced | **PASS** | Read-only hosted Auth settings: email enabled, signup not disabled, confirmation required. Hosted SDK test confirmed an unconfirmed account cannot sign in, a genuine signup token confirms it, reuse is rejected, and confirmed login succeeds. No mail was sent. |
| Signup email delivery and confirmation from an actual inbox | **NOT VERIFIED** | No consenting inbox address/receipt/click-through was supplied during the run. Default SMTP and redirects remain blockers. No email was sent to an arbitrary existing user. |
| Hosted Auth URL configuration | **FAIL** | Signed-in dashboard still showed Site URL `http://localhost:3000` and no Redirect URLs. Proposed exact final-preview/local entries were written for approval. Hosted settings were not changed without an answer. |
| Public SMTP sender | **FAIL** as a launch dependency | Default Supabase email service remains in use; no approved custom SMTP sender/credentials were configured. Public non-team delivery cannot be assumed. |
| Confirmed-user login | **PASS** | Disposable real-user browser journeys pass against local optimized application/hosted Supabase and the deployed candidate. Real sessions and user JWTs were used, not fake Auth mocks. |
| Logout and login again | **PASS** | Actual UI Sign out returns to landing; anonymous property API returns 401. Login restores two homes, appliance changes, reviewed bill, upload history and saved scenarios/target plan. |
| Session persistence | **PASS** | Reload and a separate browser context restored the authenticated session and persisted owned data in the deployed journey. |
| Onboarding | **PASS** | Deployed journey creates household, selects fan, saves tariff and reaches dashboard. |
| Password recovery request/error UI | **PASS** for request/error handling | Existing browser tests check generic account-neutral confirmation, `/reset-password` redirect and invalid/expired-link retry. Provider request intercepted only for that UI test; no mail-delivery claim. |
| Genuine recovery token/password update | **PASS** | Hosted/deployed disposable-account token flow: verified registered email, changed password, rejected old password, accepted new password, rejected token replay, cleaned up account. |
| Password recovery from an actual inbox | **NOT VERIFIED** | Actual mail delivery and default-template redirect are not tested. Standard PKCE links must use the initiating browser/device. Cross-device mail links are not promised. |
| Multiple independent properties | **PASS** | Desktop/mobile lifecycle creates two homes; appliances, bills, upload jobs and plans remain scoped. Empty second home contains none of the first home's records. |
| Appliance add/edit/delete | **PASS** | Real API create/edit/delete, UI reload and property-scoped display tested. The repeated-current-property selection regression is fixed and exercised in lifecycle tests. |
| Private image and PDF uploads | **PASS** for tested small synthetic files | Both formats uploaded through the actual application endpoint, validated and stored privately. Other user cannot download or generate a signed URL. Max-size/load testing is not claimed. |
| Bill history and source retrieval | **PASS** | Reviewed synthetic bill is displayed; two upload jobs, bill values and history persist after logout/login. Final provider test reads a stored PDF through the authorized extraction route. |
| Saved simulations and Bill Target Plans | **PASS** | What-if and target snapshots persisted independently of another home and were retrieved after logout/login. Deployed onboarding/planner journey also saves and reopens a target plan. |
| Two-user isolation | **PASS** for tested paths | Hosted SDK 7/7 suite and deployed lifecycle deny cross-owner property/resource access. Another user cannot read the first user's profile email, bill objects or signed URLs. Account B remains intact and usable after A is deleted. |
| Protected API authorization | **PASS** | Final preview: all 20 valid anonymous route/method probes returned 401, covering properties, account, generic data, estimates, upload/register/preview/extract/move and both assistant endpoints. No provider call or mutation occurs in these rejected probes. |
| Supabase RLS/private storage | **PASS** for inspected configuration and tests | 20/20 application tables retain RLS; bills bucket private; anonymous profile SELECT denied. Owner and foreign-owner paths tested. This is not a penetration-test certification. |
| Registered email synchronization | **PASS** | Final aggregate check: original 4 Auth accounts and 4 profiles, zero email mismatches. New confirmed-signup token test also checks canonical email/name. No private email values were printed. |
| Live Gemini OCR | **PASS** on synthetic inputs | Direct image+PDF check passed with final model. Final deployed `/api/bills/extract`: private PDF → real provider → expected 280 kWh / INR 2,200 / 2026-10-01 through 2026-10-31. Job remains `needs_review`, `confirmed:false`; no bill is automatically saved. |
| Live Gemini assistant/tool calculation | **PASS** on synthetic inputs | Direct tool round and final deployed `/api/assistant` passed. It calls the shared simulation engine, returns 4.65 kWh modeled saving for 75 W fan 8→6 h/day in October, explains that result, persists conversation and leaves inventory at 8 h/day. No measured device-use claim. |
| Free-tier-only test controls | **PASS** for requested controls | Used the user's designated free-tier key; no billing setting, paid provider fallback, retry loop or paid tool was enabled. Provider tests stop on first failure; API test stops remaining AI checks on 429. No quota-unavailable response was observed. Account billing tier was not independently inspected. |
| Account deletion and cleanup | **PASS** with disposable accounts only | Actual Delete my account UI/route rejects wrong confirmation, removes the user and uploaded files, and leaves no rows across all 19 user-owned tables, including quota/audit tables. Other account remains usable; old app session gets 401. No personal account was deleted. |
| Desktop/mobile navigation | **PASS** in tested Chromium | Lifecycle passed at 1365×640 and 390×700; footer Settings navigation and independent property switching tested. Existing sidebar 3-size checks and demo mobile regression remain passing. |
| Loading/error behavior | **PASS** for covered cases | Busy-state timeout exposed in earlier tests, invalid/used links, validation errors, missing/failing/quota provider mocks, anonymous rejection and the same-property loading defect were covered. Comprehensive offline/accessibility/long-running-load behavior is not certified. |
| Secret exposure checks | **PASS** for inspected build | Final scan: 42 client assets, zero configured Gemini/Google/service-role secret matches. Hosted tests disable password-bearing screenshots/traces. Keys stay server-only; no secret values in this report. |
| Production unchanged | **PASS** | Final read-only Vercel resolution still returns the original production deployment. Only preview deployments were created. |

## Confirmed defects fixed

### 1. Unavailable Gemini default for this account

Live API returned `404 NOT_FOUND` for `gemini-2.5-flash`, despite successful model metadata discovery. Google's [current models documentation](https://ai.google.dev/gemini-api/docs/models) restricts legacy 2.5 access for new projects. A model-list response alone had not proved usable inference access.

The current default is explicitly **`gemini-3.5-flash-lite` for both OCR and chat**. Google documents its [image/PDF, structured output and function calling support](https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite) and [free-tier availability](https://ai.google.dev/gemini-api/docs/pricing). This is an explicit configuration correction, not an automatic fallback after a failed request. Model override variables remain supported. An unavailable model now produces a safe actionable 503 instead of an undifferentiated provider failure.

The intermediate `gemini-3.8-flash` image/PDF check passed, but its chat request hit the 45-second timeout and the deployed OCR request later returned 502. The faster model passed direct OCR in about 11 seconds and the final full deployed OCR-plus-tool integration in 30.6 seconds. Original failures are retained as evidence; reliability is not inferred from metadata.

### 2. Repeated active-property selection cleared displayed resources

The dropdown handler cleared loaded resources even when its selected ID was already active. With no ID change, the loading effect did not rerun, leaving the view empty. Added an early return for the same property ID. No database record, calculation, inventory or visual layout was changed. New real-user lifecycle tests exercise the repeated selection and normal home switching.

### 3. Verification defects corrected

- The standalone Vitest invocation did not load `.env.local` under its test environment; the existing parent runner loads it before spawning the test process. The runner now stops on first failure/quota error and supports a targeted test filter.
- Auxiliary user-B SDK cleanup originally used global sign-out, revoking B's primary browser session. Changed the auxiliary test session to local sign-out; both desktop/mobile end-to-end cleanup tests then passed. This was a test defect, not a cross-account deletion bug.
- The anonymous bill-move probe initially used identical source/target IDs and correctly received input-validation 400. Correcting it to valid distinct IDs gave 401; final probes are 20/20.
- A sandbox-bound local server was unreachable from the test browser. Restarting in the permitted network context restored HTTP 200 before reruns. A competing automatic test server also caused a port conflict; the verification configuration now uses the already-running server. These failed attempts were not counted as feature passes.

## Verification totals and source/deployment scope

| Run | Actual result |
|---|---|
| Final default automated suite | **104 passed, 9 skipped**; gated tests are 7 hosted Supabase cases and 2 live Gemini definitions. |
| Hosted Supabase SDK suite | **7 passed**; confirmation, CRUD/ownership, private files and cleanup. |
| Optimized local demo/browser regression | **22 passed, 1 skipped**; missing-configuration case inapplicable with configured Supabase. |
| Local real-user desktop/mobile lifecycle | **2 passed**, including actual account deletion and all 19 user-owned tables checked empty. |
| First deployed readiness candidate `13mppgc5b` | **4 passed, 1 failed**: two lifecycle tests, onboarding/persistence/assistant isolation and recovery passed; OCR with intermediate model returned 502. |
| Final generated preview `q0hyx9608` | **1 targeted provider API test passed**, 30.6 seconds. It verifies OCR review state, assistant tool result, unchanged inventory and stored conversation. The final runtime change from the earlier candidate is the model default only; non-AI routes/UI are unchanged from its 4 passing tests. |
| Final anonymous API probes | **20/20 returned 401**. |
| Build and TypeScript | Optimized build passed; standalone type check passed during this change; final build checked the final sources/types. |
| ESLint | **0 errors, 24 existing warnings**, recorded during the change. Effect/dependency/image/navigation warnings remain. |
| Final client-secret scan | **42 assets, 0 actual secret matches**. |
| Final anonymous browser | Fresh zero-cookie context, no bypass headers, actual demo dashboard, **HTTP 200**. |

No failed initial suite is rewritten as a clean suite. Test success applies to the described scope; real billing-history accuracy, maximum upload sizes, all browser engines, comprehensive accessibility, high concurrency and every provider outage are not tested. The free-tier service has variable latency/quota; synthetic success is not an SLA or universal OCR-accuracy claim.

## Hosted Auth proposal — approval still required

Read [the exact final-domain proposal](REAL_USER_AUTH_CHANGE_PROPOSAL.md). It supersedes prior generated-preview URL proposals.

Proposed default Site URL: `https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app`. Proposed allowlist is restricted to that origin's exact signup callback (including `next=/onboarding`), callback and reset path, plus localhost/127.0.0.1 development equivalents. No wildcard team/Vercel domains are proposed.

These are shared Supabase Auth settings: changing the fallback affects unmatched/omitted redirects from any WattWise origin, including the unchanged production app. No production deployment is implied. Email confirmation, JWT policy, RLS, storage and existing accounts will not be weakened. **No approval response was received during this run, so no hosted Auth setting was changed.**

## SMTP and actual inbox requirement

The project needs an approved SMTP sender for arbitrary public signup/recovery emails. Supabase's [default SMTP restrictions](https://supabase.com/docs/guides/auth/auth-smtp) allow only project-team recipients and impose restrictive limits. No SMTP service was bought, no billing enabled and no unapproved sender created.

Required management-setting names only: `smtp_host`, `smtp_port`, `smtp_user`, `smtp_pass`, `smtp_admin_email`, `smtp_sender_name`. Configure credentials securely in Supabase's SMTP settings; do not paste passwords into chat or public environment variables.

After approved redirect/SMTP setup, a consenting inbox owner must complete both flows: normal signup → received email → confirmation → onboarding; forgot password → received email → verified reset → new-password login. Use a fresh test account/address under the owner's control. Generated token tests do not substitute for actual mail delivery. Standard PKCE must use the initiating browser; cross-device behavior needs a deliberately reviewed template/flow before it is advertised.

## Other limitations and approvals

- No required application key is known missing locally or in the final preview. Preview has `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`; no secret values are reproduced. `OPENAI_API_KEY` is optional and was not used as a fallback.
- Supabase advisor still warns that leaked-password protection is disabled. No paid plan or hosted security change was enabled. The INFO for `api_rate_limits` having RLS but no direct policy is intentional closed client access through its quota RPC.
- A stable preview alias was considered and rejected by automatic approval review because an alias assignment is an external routing mutation without specific hostname authorization. No alias was created or reassigned. The verified generated preview URL is used instead; no further alias approval is needed to use it.
- No Render backend/service change was required by this targeted readiness task. No unrelated project/TARAAZU operation occurred.
- Account deletion removes stored user data/files but does not establish instantaneous expiry of every previously issued JWT. Protected app routes call verified Auth getUser; the deleted test session was denied.
- Source changes awaiting any future production release are only the property selection guard and Gemini adapter/default/error handling. Calculations and UI design remain preserved.

## Evidence files

- Runtime fixes: `src/components/wattwise.tsx`, `src/lib/server/gemini.ts`.
- Tests: `tests/public-user.e2e.ts`, `tests/provider-api.e2e.ts`, `tests/isolation.test.ts`, `tests/gemini.test.ts`, `tests/gemini-live.test.ts`.
- Safe runners/checks: `scripts/test-gemini.mjs`, `scripts/check-protected-routes.mjs`.
- [Local lifecycle results](../output/deployment/readiness-local-passed.json).
- [Deployed candidate results, including initial OCR failure](../output/deployment/readiness-deployed-initial.json).
- [Final provider API passing result](../output/deployment/readiness-final-provider-passed.json).
- [Demo regression results](../output/deployment/demo-regression-tests.json).
- [Final protected-route probes](../output/deployment/readiness-protected-routes.json).
- [Final anonymous-browser proof](../output/deployment/readiness-final-public-demo.json).
- [Final secret scan](../output/deployment/readiness-final-secret-scan.json).
- [Final source manifest](../output/deployment/readiness-final-manifest.json).
- [Final synthetic public-demo screenshot](../output/readiness-final-public-demo.png).
