# WattWise AI 2.0 — pre-production review

Verification run: 24 December 2026. Repository: `pragyangoyal/wattwise-ai-2-0`. Existing Vercel project: `techz5/wattwise-ai-2-0`. Supabase target: `saltnmsixbyjlgzkznrd` only.

## Release decision

**HOLD — do not deploy to production.** The user's approval is conditional on successful review and feature confirmation. That condition is not met: actual inbox delivery is not verified on the new origin, real-user browser checks did not all pass, and the configured Gemini project rejects free-tier generation. Production environment configuration is also incomplete. Auth redirect settings are now corrected and verified as described below.

Public preview: https://wattwise-ai-2-0-git-main-techz5.vercel.app

Recruiter Demo: https://wattwise-ai-2-0-git-main-techz5.vercel.app/dashboard?demo=1&tour=hackathon . See [availability verification](RECRUITER_AVAILABILITY.md). The synthetic Demo is independent of Supabase and provider generation; the real-user release gate below remains separate.

No database migration, RLS change, real-user deletion, UI redesign, energy-calculation change, or production release was performed. Only Pragyan's GitHub repository was used.

## Completed changes

- Supabase Site URL saved as `https://wattwise-ai-2-0-git-main-techz5.vercel.app`.
- Nine exact redirect additions are now visibly saved in the dashboard, for 12 total entries. The save attempt was initially rejected by automatic approval review; subsequent inspection confirmed the exact additions persisted. No rejected action was retried or bypassed. Existing three old-preview entries remain intact.
- Next.js, its WASM compiler and lint configuration patched from 16.4.3 to 16.4.5. The initial build stopped with a security warning; the patched build passed. See the [official security release](https://nextjs.org/blog/november-2026-security-release).
- Targeted in-range updates to `semver`, `cross-spawn`, `vite`, `dompurify`, `es-toolkit`, and `postcss-selector-parser` removed their current npm advisory findings. No major-version overrides were forced.
- The actual-email test helper now defaults to the new preview, accepts a constrained WattWise preview override, and uses installed Chrome. This prepares the test; it does not establish delivery.

## Test results and limits

| Check | Result | Evidence |
|---|---|---|
| Automated tests after final dependency updates | PASS | 104 passed, 9 opt-in tests skipped; no skipped live tests counted as passes. |
| Type checking | PASS | `npm run typecheck`, exit 0. |
| Lint | PASS with warnings | 0 errors, 24 existing warnings. |
| Production build | PASS after patch | Next.js 16.4.5 optimized build, exit 0. Earlier 16.4.3 security stop retained as an initial failure. |
| Deployed Demo regression | PASS before and after patch | Final security-patched preview: 22 passed, 1 inapplicable missing-configuration test skipped. Includes both visitors, reset, calculator workflows and mobile. |
| Anonymous protected APIs | PASS | All 20 tested route/method combinations returned 401 on the new deployed preview. |
| Supabase service checks | PASS using test-only DNS resolver | Auth HTTP 200, 40 catalogue entries, 19 owned tables available, private bills bucket, anonymous personal-data access denied. No private records fetched by these schema checks. |
| Hosted two-user SDK tests | PASS after test harness correction | 7/7 passed, including profile email/confirmation-token behavior, CRUD isolation and private files; cleanup verified. First run passed 7 assertions but failed teardown because the temporary DNS adapter omitted DELETE Content-Length. Adapter fixed; current-run disposable leftovers removed; rerun passed. |
| Deployed real-user browser review | FAIL as a suite | 1 passed, 3 failed. Genuine generated-token recovery passed. Desktop lifecycle failed temporary-adapter storage cleanup; mobile lifecycle hit ECONNRESET on an owned GET; longer real-user journey timed out during browser-context teardown. These failures do not prove every affected application feature is broken, and do not constitute full end-to-end certification. |
| Focused final lifecycle rerun | FAIL verification | Corrected resolver adapter and installed Edge used on the patched preview. Both desktop/mobile runs hit ECONNRESET in API request transport. No confirmed application-code defect was inferred from those transport failures; full real-user certification remains incomplete. All current-run disposable accounts were verified absent afterward. |
| Hosted signup/recovery redirect targets | PASS | Auth settings show the new Site URL and 12 exact allowed URLs. Generated signup link targets the new preview `/auth/callback?next=/onboarding`; recovery link targets `/reset-password`. Email signup is enabled, confirmation required, disposable redirect-test account deleted. No mail was sent by this check. |
| Actual signup/recovery mail delivery on new preview | NOT VERIFIED | No current connected test inbox; no actual confirmation or recovery message was claimed received. Earlier October email evidence applies to the old origin. |
| Live Gemini OCR | FAIL | Deployed synthetic PDF extraction returned 502. One tiny direct diagnostic with the configured local key returned 403 PERMISSION_DENIED: free tier is not available for the project. No billing or fallback enabled. |
| Live Gemini assistant | NOT VERIFIED in this run | Stopped after provider rejection; no further generation calls. Deterministic demo/actions are tested separately. |
| Dependency advisory check | PARTIAL | Official npm bulk endpoint no longer reports Next.js or the six updated packages. Two moderate `minimatch` advisories remain in development tooling; a major override was not forced. No blanket zero-vulnerability claim. |
| Secret scan | PASS for final local build | 41 client assets had zero configured provider/service-role secret matches after dependency updates. No key values in this report. |
| Recruiter Demo backend independence | PASS for fresh anonymous visitor | With Supabase, Gemini/OpenAI and own `/api/*` requests blocked in the browser, all 12 workspace pages returned 200; zero backend calls attempted; modeled AC savings and scenario save/reload worked. |

Evidence is in ignored local `output/deployment/`: `public-review-results.json`, `public-review-final-demo.json`, `public-review-real-user.json`, `public-review-final-lifecycle.json`, `public-review-provider.json`, `preview-auth-redirect-check.json`, `recruiter-demo-independence.json`, `pre-release-lint.json`, `pre-release-advisories.json`, `pre-release-secret-scan.json`, and `readiness-protected-routes.json`. Reports can contain disposable test details and must not be uploaded indiscriminately.

Verified runtime deployment after security updates: `dpl_EG93MgprTRwCLAJVTLjvcmx4H1fd`, source commit `2cadbda9f0c6133e7ad3e3b2882d125b66039309`, environment Preview, status Ready. Its generated URL is https://wattwise-ai-2-0-3jy5jcqyo-techz5.vercel.app . Later documentation-only commits do not change application behavior.

The Supabase dashboard initially showed “Coming up…” and later “Restoration complete.” This machine retained a negative DNS result even after public DNS resolved. A resolver scoped only to verification processes was used with normal TLS verification; system DNS settings were unchanged. These checks do not guarantee every visitor's resolver has refreshed.

All identified leftover current-run disposable `example.com` test accounts and synthetic bill files were removed. No ordinary registered account was deleted.

## Feature-by-feature classification

“FULLY WORKING” means the tested scope, not an unconditional guarantee. Real-user persistence checks and email delivery are distinguished from browser-local Demo behavior.

### 1. Public preview access — FULLY WORKING
Fresh unauthenticated browser loaded landing, login, signup and Demo with HTTP 200; no Vercel login required.

### 2. Registered emails in Auth — FULLY WORKING in SDK test
Disposable confirmation-token test validates the confirmed registered email and authentication outcome.

### 3. Profile email synchronization — FULLY WORKING in SDK test
New disposable profile email/name matched Auth; no registered-user email directory was exposed.

### 4. Account Settings email — PARTIALLY WORKING verification
Code returns only the authenticated user's email. The complete real-user lifecycle suite was not fully green.

### 5. Signup/email confirmation — PARTIALLY WORKING
Signup UI and genuine generated signup-token verification work; actual inbox delivery/click-through on this origin remains unverified.

### 6. Confirmed-user login — PARTIALLY WORKING verification
Disposable SDK login and deployed generated-recovery flow passed; broader browser journeys had network/teardown failures.

### 7. Forgot-password request — PARTIALLY WORKING
Generic request/error UI passed deployed regression; redirect targets now match. Delivery still requires the actual inbox test.

### 8. Password update/token reuse — FULLY WORKING in generated-token test
Deployed disposable recovery test changes the account password, rejects the old password and used token, and accepts the new password. This bypasses email delivery and must not be described as an inbox test.

### 9. Redirect configuration — FULLY WORKING in configuration checks
Site URL corrected and 12 exact allowed URLs visibly saved. Generated signup/recovery link targets match the new preview paths; actual inbox delivery remains separate.

### 10. SMTP delivery — NOT VERIFIED
Previous manual Gmail SMTP setup is historical evidence; no current mailbox delivery confirmation was obtained.

### 11. Logout/session restoration — PARTIALLY WORKING verification
Existing implementation and SDK tests cover logout; latest complete deployed lifecycle did not pass end to end.

### 12. Account deletion — PARTIALLY WORKING verification
Admin cleanup of disposable users succeeded. Complete UI deletion/storage cascade verification awaits a clean lifecycle rerun.

### 13. Onboarding — PARTIALLY WORKING overall
Demo onboarding passed on deployed preview. Authenticated journey had an overall timeout and cannot certify the entire flow.

### 14. Multiple properties — FULLY WORKING in Demo; PARTIALLY WORKING real-user certification
Deployed demo property isolation and hosted SDK ownership checks passed; full real-user browser lifecycle remains incomplete.

### 15. Appliance catalogue — FULLY WORKING
Deployed quick-add/bulk operations passed; hosted catalogue has the expected 40 entries.

### 16. Custom/edit/duplicate/remove appliances — FULLY WORKING in Demo
Deployed persistence across reload and edits/duplicate/removal passed. Real-user CRUD isolation also passed SDK checks.

### 17. Usage presets — PARTIALLY WORKING verification
Implemented preset/form logic inspected; no separate comprehensive real-user low/medium/high matrix was certified in this run.

### 18. Digital Energy Twin — FULLY WORKING as a model
Deployed walkthrough and shared calculation tests passed. Appliance-level results are modeled, not directly measured.

### 19. Tariffs/cost engine — FULLY WORKING in tested scope
Unit checks and deployed setup/simulations use shared Decimal-based calculation and preserve fixed-charge semantics.

### 20. Dashboard/charts — FULLY WORKING in Demo
Manual reviewed bill values and modeled estimates drive deployed dashboard checks; desktop/mobile render checks passed.

### 21. Desktop/mobile navigation — FULLY WORKING in Demo
Deployed workflow navigation and mobile export passed without horizontal overflow in tested Chromium sizes.

### 22. Multiple images/PDF selection — FULLY WORKING in tested Demo scope
Selection/grouping/removal and sample PDF preview passed; Demo refuses to fabricate OCR success.

### 23. Private bill storage — FULLY WORKING in SDK isolation scope
Bucket remains private; owner read/sign succeeds and foreign-user read/sign fails. Full UI cleanup certification remains incomplete.

### 24. Real OCR — BROKEN with current provider configuration
Actual deployed extraction returned 502; local-key diagnostic proves current project free-tier rejection. Manual entry remains available.

### 25. Bill review/validation/history — FULLY WORKING in Demo
Deployed manual review, persistence and property reassignment passed. Real-user bill CRUD SDK isolation passed.

### 26. Actual-versus-modeled comparisons — FULLY WORKING in tested Demo scope
Reviewed bill totals are compared with modeled appliance totals for matching periods; no measured appliance attribution is claimed.

### 27. What-if simulator — FULLY WORKING in Demo
Recalculate/save/compare/revert passed and baseline appliance inventory remained unchanged.

### 28. Bill Target Planner/comfort locks — FULLY WORKING in Demo
Deployed lock handling, generated plan, save/reopen and reset passed.

### 29. Saved real-user simulations/target plans — PARTIALLY WORKING certification
Demo save/reopen and hosted simulations CRUD passed. New full authenticated browser suite remains incomplete.

### 30. Recommendations — FULLY WORKING in Demo
Recommendation action carries its calculated appliance change into the simulator in deployed regression.

### 31. Forecasting — FULLY WORKING as tested estimate
Deployed forecasting and underlying calculation tests passed. No trained predictive-model accuracy claim.

### 32. Repair versus replace — FULLY WORKING as calculator
Deployed assumed-input replacement analysis passed. No live product-price or repair-quote integration.

### 33. CSV/PDF export — FULLY WORKING in tested Demo scope
Current-property CSV and generated PDF export passed deployed checks before security dependency updates; final patch regression is recorded separately.

### 34. Deterministic assistant/confirmed actions — FULLY WORKING in Demo
Requested tools execute, changes require confirmation, and cancel/confirm behavior passed deployed tests.

### 35. Real Gemini assistant — NOT VERIFIED / BLOCKED
Free-tier project rejection blocks successful generation; OCR-first integration test stopped before assistant generation.

### 36. Independent Demo/reset — FULLY WORKING
Two independent visitor sessions cannot see each other's saved changes; reset restores synthetic samples.

### 37. Protected APIs/RLS/isolation — FULLY WORKING in tested scope
20 anonymous route/method checks and 7 hosted isolation tests passed. No broad penetration-test certification.

### 38. Error handling/cleanup — PARTIALLY WORKING
Recovery invalid-link UI and validation cases passed. Current-run test harness/network/teardown failures and provider 502 remain explicit limitations.

### 39. Secret handling — FULLY WORKING in inspected scope
Server keys are not public variables or committed env files; inspected client assets contain no configured provider/admin secrets. User profile data remains owner-scoped.

### 40. Production release — NOT IMPLEMENTED in this run
Conditional release gate is not met. Production branch remains reserved; no production push/promotion was performed.

### 41. Render/three-host backend — NOT IMPLEMENTED
Current inspected deployment uses Next.js API routes on Vercel and Supabase; no Render model service is claimed.

### 42. Smart meters/trained appliance disaggregation — NOT IMPLEMENTED
No device sensor feed or trained appliance-level metering model exists in this implementation.

## Production environment gaps — names only

Missing from the observed Vercel Production project-variable list:

- `GEMINI_API_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are present by name; secret values were not revealed. Shared-variable inheritance was not independently certified. `OPENAI_API_KEY` and `GOOGLE_API_KEY` are optional alternatives and are not requirements for configured Gemini use.

## Exact hosted redirect additions — now verified saved

The existing old-preview entries will be preserved. No wildcard is proposed.

```text
https://wattwise-ai-2-0-git-main-techz5.vercel.app/auth/callback?next=/onboarding
https://wattwise-ai-2-0-git-main-techz5.vercel.app/auth/callback
https://wattwise-ai-2-0-git-main-techz5.vercel.app/reset-password
https://wattwise-ai-2-0-n5z2kqps5-techz5.vercel.app/auth/callback?next=/onboarding
https://wattwise-ai-2-0-n5z2kqps5-techz5.vercel.app/auth/callback
https://wattwise-ai-2-0-n5z2kqps5-techz5.vercel.app/reset-password
https://wattwise-ai-2-0.vercel.app/auth/callback?next=/onboarding
https://wattwise-ai-2-0.vercel.app/auth/callback
https://wattwise-ai-2-0.vercel.app/reset-password
```

Next: connect Pragyan's consenting test inbox, complete real signup/confirmation/recovery using actual received messages in the initiating browser, and rerun failed real-user journeys with reliable test networking/cleanup. Standard PKCE links still require the initiating browser/device; cross-device operation is not certified.

Before any production release: resolve Gemini free-tier eligibility without enabling paid service, securely configure required Production variables, review remaining development-tool advisories, verify the final patched preview, and satisfy the above release checks. The user's conditional production approval does not justify releasing known broken/unverified critical workflows.
