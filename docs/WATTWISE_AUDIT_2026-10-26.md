# WattWise AI 2.0 — current audit

**Superseded for Real User Mode readiness:** the later [readiness report](REAL_USER_READINESS_2026-10-26.md) records actual passing live Gemini OCR/tool tests, desktop/mobile full lifecycle/account deletion checks, the final preview and remaining Auth/SMTP approval gates. Older NOT VERIFIED AI/deletion entries below describe the earlier audit snapshot.

**Report date:** 26 October 2026, Asia/Calcutta. This consolidates the recorded code, database, browser and deployment checks; it does not claim that every historical test was rerun while writing this report. This is the current summary, superseding pending-email-column and preview-protection statements in older phase reports.

## Overall result

**The public preview and core energy workflows are usable. The complete public signup/email-recovery and live AI/OCR journeys are not fully verified.**

- [Public Demo Mode](https://wattwise-ai-2-0-fcy6t2pjm-techz5.vercel.app/dashboard?demo=1)
- [Real User login](https://wattwise-ai-2-0-fcy6t2pjm-techz5.vercel.app/login)
- [Signup](https://wattwise-ai-2-0-fcy6t2pjm-techz5.vercel.app/signup)
- Team **Techz** (`techz5`), Vercel project `wattwise-ai-2-0`.
- Deployment `dpl_8nkJog2kuUgTX7am5x5dxA2M5mCU`, READY, **preview only**.
- Supabase project **WattWise AI 2.0**, `saltnmsixbyjlgzkznrd`.
- Production remains deployment `dpl_7iwgQ8VmwKKSv4zypDtSWbpbXfBA`. No production release was made for these updates.

## Evidence and grading

**FULLY WORKING** applies to the explicitly tested workflow, not every possible input or browser. **PARTIALLY WORKING** means implementation exists but has a material verification/configuration limitation. **BROKEN**, **NOT IMPLEMENTED** and **NOT VERIFIED** are used explicitly where applicable. There is no overall percentage because tested deterministic features and untested external integrations should not be averaged into a misleading score.

The latest public-access browser began with **zero cookies**, no saved authenticated storage and no bypass headers. The exact demo URL returned **200**, remained on its own hostname and rendered the dashboard and Demo workspace label. Login rendered; private properties/account APIs returned **401**. Vercel Authentication, password protection and IP restrictions were disabled at the time of inspection. The reported external authentication redirect was not reproduced in that fresh session.

Security read-only checks confirm **20 RLS-enabled application tables**, private bill storage and no anonymous profile SELECT. Existing app login remains required for private records.

## Feature-by-feature results

### 1. Public preview access — FULLY WORKING in the verified fresh session
The exact preview was opened in new Chromium with no credentials/cookies/bypass. HTTP 200 and the real dashboard were verified. An old authentication tab is not a fresh request to the application. No additional setting change was necessary during the latest recheck.

### 2. Registered emails in Supabase Auth — FULLY WORKING
Authenticated aggregate queries confirmed 4 registered accounts with emails. Administrators can view them in Authentication → Users. Private addresses are omitted from this report.

### 3. Registered emails in profiles — FULLY WORKING for verified backfill and installed synchronization
Approved migration `20261025175257_sync_registered_profile_email` added `public.profiles.email`. All 4 profiles matched canonical Auth email, with zero mismatches. Both private synchronization triggers are enabled; local tests cover new-user/Auth-email synchronization, spoof prevention and ownership checks. Later disposable hosted accounts were created and cleaned up successfully.

### 4. Account Settings email display — PARTIALLY WORKING verification
Read-only registered email uses verified Auth identity; Settings navigation and page rendering were checked. Recovery-page email display passed the hosted token test. The real-user Settings email field itself was not separately asserted on the preview.

### 5. Signup and confirmation email — PARTIALLY WORKING
Signup screen and outcome-handling tests pass. Hosted automated users were admin-confirmed, not verified by mailbox. Last observed Supabase Site URL was localhost with an empty redirect allowlist; default SMTP is restricted. A friend completing confirmation from an actual email is not verified.

### 6. Existing confirmed-user login — FULLY WORKING in tested deployed scope
The public-preview journey logged in with a disposable confirmed account, completed onboarding, restored its session in a new context and loaded persisted data. This does not prove delivery of a signup email.

### 7. Forgot-password request — PARTIALLY WORKING
Request screen loads publicly. A browser test intercepted the provider request and checked the generic confirmation and `/reset-password` redirect. It did not send real mail. Hosted email configuration remains unresolved.

### 8. New-password update and used-token rejection — PARTIALLY WORKING overall
A generated single-use hosted Auth token was verified on the deployed preview; password update succeeded, old password failed, new password worked and token replay was rejected. The disposable account was removed. No mail was sent, so inbox-to-reset delivery is unverified. Standard PKCE links require the initiating browser/device; cross-device Gmail recovery is not promised.

### 9. Email redirect configuration — BROKEN in the last observed intended public-email configuration
Supabase dashboard showed localhost Site URL and no redirect allowlist. The preview callback/reset URLs need an approved configuration change. Signup's callback includes `next=/onboarding` and must be accounted for. Public Vercel access does not fix Supabase redirect settings. The dashboard settings were not reread during report assembly.

### 10. Custom SMTP/public email delivery — NOT IMPLEMENTED
Last inspected dashboard used default templates/service. Supabase's default SMTP only sends to project-team addresses and has restrictive limits; arbitrary friend signup/recovery needs an approved sender setup. No SMTP account or paid service was created. [Official SMTP requirements](https://supabase.com/docs/guides/auth/auth-smtp).

### 11. Logout and session invalidation — PARTIALLY WORKING verification
Hosted tests sign out, and recovery attempts global sign-out with separate failure handling. Multi-device manual expiry was not tested. Existing access JWTs can remain valid until expiry; immediate revocation of all requests is not promised.

### 12. Account deletion — NOT VERIFIED end to end
Protected server implementation and cleanup ordering were inspected/mocked; the admin key is preview-configured. No personal account was deleted through the UI. Admin cleanup of disposable test users is a different operation.

### 13. Setup/onboarding — FULLY WORKING in tested deployed scope
Deployed hosted-user journey creates a home, selects an appliance, saves tariff and reaches dashboard. Demo onboarding also passed earlier browser tests.

### 14. Multiple properties and ownership — FULLY WORKING in tested scope
Demo tests verify isolated sample/new homes and property switching; hosted tests verify own-property persistence and cross-owner denial. The new preview's Properties page loads.

### 15. Appliance catalogue — FULLY WORKING
Live read-only check found 40 seeded entries; deployed catalogue renders. Browser quick-add and multi-select workflows passed.

### 16. Custom appliances, edit, duplicate and remove — FULLY WORKING in tested scope
Demo CRUD/reload/bulk removal passed. Deployed real-user assistant edits persisted through reload/new context; hosted SDK ownership tests also passed. Not every manual edit variant was separately repeated on the newest preview.

### 17. Low/medium/high usage presets — PARTIALLY WORKING verification
Existing preset implementation and shared calculation paths remain; usage inputs have automated coverage. Every named preset was not separately clicked and asserted on the deployed preview.

### 18. Digital Energy Twin — FULLY WORKING as a modeled estimate
Shared deterministic calculations and deployed dashboard/assistant checks are consistent. Wattage, schedule, duty/cycle/annual-label assumptions produce estimates, not sensor readings. Actual appliance-level measurement is absent.

### 19. Tariff and bill-cost engine — FULLY WORKING in tested scope
Shared decimal-based calculations and hosted tariff persistence pass. Sample deployed modeled cost is INR 2,246 rounded. Real utility adjustments/rates must be entered; live utility tariff discovery is not implemented.

### 20. Dashboard/charts — FULLY WORKING in tested scope
Deployed dashboard renders modeled/billed totals; earlier desktop/mobile tests checked layout and overflow. Sample period: 286.2 modeled kWh, 490 billed kWh, 203.8 kWh unexplained gap. The residual is not assigned as measured appliance use.

### 21. Short-screen/mobile navigation — FULLY WORKING in tested Chromium scope
CSS-only sidebar scrolling fix verified at 1365×640, 1024×600 and 390×640. AI assistant, Settings & tariff and Setup guide were reachable; Settings navigation passed. Deployed lower-menu navigation was also checked. Other browsers/accessibility tools were not comprehensively audited.

### 22. Multi-image/PDF bill selection/preview — FULLY WORKING in tested browser scope
Synthetic grouping/removal and image/PDF preview tests passed; deployed hackathon walkthrough previews a sample bill. No personal user's private bill was opened by the agent.

### 23. Private bill storage — FULLY WORKING in tested hosted scope
Private bucket, supported image/PDF types and 10 MiB/file metadata were checked. Synthetic hosted upload/read/signed-URL tests allowed the owner and denied another user, then cleaned up. Maximum-size multi-file Vercel uploads were not stress-tested.

### 24. Electricity-bill OCR — PARTIALLY WORKING
Native Gemini image/PDF adapter, structured validation, error handling and required review are implemented; mocked tests pass and preview key is configured. No actual generation/extraction request was made. Accuracy, quota and latency are NOT VERIFIED against the live provider.

### 25. Manual/extracted bill validation and history — FULLY WORKING for tested manual/review paths
Browser tests require explicit review, validate input, persist history and move bills across properties; dashboard totals update. These checks do not prove live OCR extraction.

### 26. Actual-versus-modeled comparisons — FULLY WORKING
Shared period-alignment calculations and browser tests pass. Deployed figures show the unexplained residual and assumptions. Aggregate bills cannot identify device-level measurements.

### 27. What-if simulator — FULLY WORKING in tested scope
Browser checks cover recalculation, save/compare/revert and unchanged baseline. Deployed sample AC 6→4 hours/day computes 56.42 kWh / INR 423.15 estimated savings for the selected period.

### 28. Bill-target planner and comfort locks — FULLY WORKING in tested scope
Unit/browser journeys verify locks, minimum schedules, feasible/closest result and remaining shortfall. Deployed real-user target-plan saving passed. It is deterministic bounded planning, not a guarantee of requested real-world savings.

### 29. Saved simulations/target plans — FULLY WORKING for tested save/reopen paths
Demo save/reload/reopen and deployed hosted target-plan persistence pass. Snapshots retain assumptions/period/tariff/constraints. Rename exists but was not separately exercised in the latest verification.

### 30. Saving recommendations — FULLY WORKING as deterministic scenarios
Shared inventory/tariff engine produces proposed changes. Browser test confirms recommendation handoff into simulator. Real bill savings are not guaranteed.

### 31. Consumption/cost forecasting — PARTIALLY WORKING verification
Deterministic history/seasonality calculation and chart/table workflow passed; deployed page renders. Hosted forecast-save persistence and predictive accuracy against future real bills are not verified. No trained forecasting model is claimed.

### 32. Repair-versus-replace analysis — FULLY WORKING as an assumption-based calculator
Browser inputs/payback and shared calculation checks pass; deployed page renders. Example prices are editable assumptions, not verified market prices or an engineering diagnosis of a faulty appliance.

### 33. CSV/PDF reports — FULLY WORKING in tested demo scope
Automated downloads were parsed for expected report data/PDF pages; property scope and assumptions are retained. Every export was not separately repeated on the current deployed URL.

### 34. Supported deterministic assistant/actions — FULLY WORKING in tested scope, with observed cloud latency
Demo calculations/ambiguity/cancel/confirm tests pass. Deployed hosted confirmed edit, persistence and foreign-owner rejection passed on targeted rerun. The initial cloud test hit a 5-second wait while busy; it passed with a 20-second assertion window. This is bounded command handling, not unrestricted natural-language control.

### 35. Gemini conversational generation/function calling — PARTIALLY WORKING
Server adapter and validated simulation tool are implemented; mocked tests and authenticated model-catalogue HTTP 200 passed. Preview key is configured. Actual live generation remains NOT VERIFIED pending explicit approval for potentially billable synthetic tests. No silent paid fallback was enabled.

### 36. Independent Demo Mode/reset — FULLY WORKING in tested deployed scope
Fresh public browsers access demo without signup; separate contexts do not share mutations. Demo session storage is isolated from private real-user records; reset restores sample data.

### 37. Protected APIs, RLS and user isolation — FULLY WORKING for tested paths
20/20 application tables have RLS. Latest fresh browser's anonymous account/property requests return 401. Deployed two-user journey rejects foreign property/resource access; hosted SDK ownership/storage tests pass. This is bounded verification, not a penetration-test certification.

### 38. Failure handling, quotas and cleanup — PARTIALLY WORKING verification
Mocked tests cover missing/failing providers, confirmation/stale proposals and cleanup ordering. Cleanup warnings are surfaced. Live provider outage/load/quota exhaustion were not induced; observed cloud action latency remains a usability concern.

### 39. Secrets and private data handling — FULLY WORKING for inspected assets/configuration
Preview Gemini/admin variables are server-only sensitive values. Scan of 42 client assets found no actual configured secret matches. No private email values or secret values are included in reports. This is not a historical exposure audit.

### 40. Production update of these changes — NOT IMPLEMENTED by instruction
Production retains its earlier deployment. No production promotion occurred; permission remains required.

### 41. Render model backend/three-host deployment — NOT IMPLEMENTED
No usable Render account tools/pushed Git source were available. The preview uses existing Next.js APIs on Vercel and Supabase Auth/data/storage, with configured Gemini integration. No Render service was created or claimed connected.

### 42. Meter feeds/trained appliance disaggregation — NOT IMPLEMENTED
No smart-meter feed, appliance sensor integration or trained NILM model is present. The project addresses household energy decisions using transparent modeled estimates and reviewed aggregate bills.

## Test results and observed failures

| Verification | Recorded result |
|---|---|
| Default automated suite, before sidebar-only CSS change | **103 passed, 8 skipped**; six hosted SDK tests and two live Gemini tests are gated. |
| Local database coverage included above | **21 schema/ownership tests + 1 backfill test passed**. |
| Full optimized local browser suite | **22 passed, 3 skipped**; two opted-out hosted journeys and inapplicable missing-configuration test. |
| Separate hosted Supabase SDK suite | **6 passed**, using disposable users/data and checked cleanup. |
| Initial public-preview targeted run | **3 passed, 1 failed**. Demo isolation, walkthrough and generated-token recovery passed. Real-user assistant assertion timed out after 5 seconds while processing. |
| Targeted deployed real-user rerun | **1 passed**, with 20-second assertion waits; login, onboarding, confirmed/cancelled edit, persistence, target saving and cross-owner denial. No app source was changed for the rerun. |
| Sidebar-specific Chromium checks | All **3 viewport checks passed**; lower links and Settings navigation verified. |
| Local optimized build / TypeScript after sidebar fix | Passed. |
| Current preview cloud deployment | READY; dashboard and navigation verified. |
| Last ESLint run | **0 errors, 24 warnings**; effect/dependency/image/navigation warnings remain. CSS-only fix did not add TypeScript code. |
| Client secret scan | **42 assets, zero configured server-secret matches**. |
| Latest clean-browser access check | Zero initial cookies, no bypass headers, demo **200**, private APIs **401**. |

Do not combine reruns into a claim that the initial deployed suite passed cleanly. The scoped Vercel runtime-error query found no errors in its selected window; that does not establish absence of every possible server failure. Actual Gmail delivery and real provider generation were not tested. Early test fixture/assertion problems were corrected and documented in phase reports, rather than counted as successful tests.

## Changes completed

1. Profile email column/backfill and private canonical synchronization; existing names/accounts retained and no public email directory introduced.
2. Dedicated verified password-reset screen, registered-email display, password confirmation, invalid/used-link handling and sign-out error reporting.
3. Earlier Gemini provider integration included in preview; native OCR/chat adapters retain validated deterministic calculations and human bill review.
4. Sidebar independent vertical scrolling; no UI redesign or feature removal.
5. Explicitly approved preview protection removal; verified public access without Vercel membership.
6. Preview-sensitive server configuration; no production variables or production release changed.

No TARAAZU/unrelated project was accessed or modified. No personal account was deleted or existing user's password changed during verification. Disposable account/data cleanup left the original 4 Auth users and 4 profiles, with zero email mismatches at the recorded cleanup check.

## Environment configuration — names only

At last configuration inspection, the preview has the required `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`. **No required application key is known missing from the preview.** `OPENAI_API_KEY` is optional with Gemini. Provider model/selection variables have supported defaults.

Production server-variable names absent at the last inspection, intentionally not changed: `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. This is not a new production environment inspection.

Unconfigured SMTP management settings, names only: `smtp_host`, `smtp_port`, `smtp_user`, `smtp_pass`, `smtp_admin_email`, `smtp_sender_name`. These belong in approved Supabase Auth settings, not public browser variables. The redirect allowlist/Site URL are also Supabase configuration, not repaired by a local environment file.

## Remaining security and usability findings

- Last Supabase advisor warned that leaked-password protection is disabled; plan availability/configuration was not changed.
- Advisor INFO for `api_rate_limits` RLS without direct client policies is intentional closed access through the controlled quota RPC, not a reason to expose the table publicly.
- Default SMTP, localhost fallback and empty redirect allowlist leave public confirmation/recovery incomplete.
- Assistant confirmed actions can take longer than the original 5-second assertion window; the rerun passed but the latency should be assessed before judging.
- Safari/Firefox, full assistive-technology accessibility, load testing, maximum uploads and live provider accuracy are unverified.
- Some original specification text was incomplete in the uploaded material, as recorded in the earlier enhancement report; requirements from absent sections cannot be certified complete.

## High-impact next steps — recommendations only

1. Review/approve exact Supabase preview callback/reset redirects and an SMTP sender setup; then verify signup and password recovery using an actual consenting inbox.
2. Approve a few small synthetic Gemini inference calls; score extracted fields against the sample bill and test missing/ambiguous fields before claiming live OCR success.
3. Investigate confirmed-action latency using bounded timings before optimizing; preserve ownership/fingerprint/confirmation checks.
4. Use the filled hackathon fixture and a short problem → bill/model gap → scenario → saved plan presentation. Clearly label estimates, assumptions and unsupported integrations.
5. Expand browser/accessibility/load coverage and separately review account deletion before inviting broad personal-data use.

No recommendations above were implemented while preparing this report.

## Evidence files

- [Public-access checks and deployed journey details](PUBLIC_PREVIEW_ACCESS.md)
- [Sidebar fix evidence](SIDEBAR_SCROLL_FIX.md)
- [Earlier email/security audit with migration update](EMAIL_RECOVERY_AUDIT_2026-10-25.md)
- [Fresh-browser evidence JSON](../output/deployment/public-preview-recheck.json)
- [Initial deployed test results](../output/deployment/public-preview-tests-initial.json)
- [Targeted deployed real-user rerun](../output/deployment/public-preview-real-user-rerun.json)
- [Fresh unauthenticated demo screenshot](../output/public-preview-unauthenticated.png)
