# WattWise AI 2.0 — deployed application and code audit

Date: 25 October 2026. Site: https://wattwise-ai-2-0.vercel.app

Deployment reviewed: `dpl_7iwgQ8VmwKKSv4zypDtSWbpbXfBA`, Vercel production state READY, Techz (`techz5`). Backend: `saltnmsixbyjlgzkznrd`.

## Verdict and scope

**Suitable for controlled public demo evaluation; not yet a fully verified production application.** Core calculations and synthetic-browser journeys work. Hosted account lifecycle, authenticated data persistence and Storage isolation still need end-to-end verification. Real OCR/LLM and account deletion are unavailable under the current production configuration.

This is an implementation/deployment audit by the same assistant that worked on the app, not an independent third-party security certification. No application source, features, UI, Supabase settings, schema or production user records were modified. Browser tests used disposable synthetic data in isolated browser storage. No emails were sent, real bills uploaded, accounts deleted, or chargeable AI calls made.

**Status meaning:** FULLY WORKING means the stated capability passed within the explicitly named scope. It does not certify untested cloud behavior. PARTIALLY WORKING means some components/modes passed but another required component is unavailable or unverified. BROKEN includes a feature unavailable in production because its required configuration is missing. NOT VERIFIED means code exists but sufficient real end-to-end evidence is absent. NOT IMPLEMENTED means the reviewed current UI/code does not provide the capability.

## Evidence collected

- Fresh full Chromium suite against the deployed URL: **17 passed, 1 skipped**, in 1.9 minutes. The skipped case targets missing Auth configuration and is not applicable to this configured deployment; its earlier assertions are not a complete signup/recovery test.
- Fresh automated suite: **67 passed, 5 skipped**. The skipped suite requires server admin credentials for hosted two-user tests. The **20 local PostgreSQL/PGlite tests are included in the 67**, not additional hosted tests.
- Fresh TypeScript check: **passed**. Local and Vercel production builds passed at deployment; no new production build was needed for this read-only audit.
- Fresh `npm audit --omit=dev --json`: **0 reported production dependency vulnerabilities**. This is not a penetration test or proof of no vulnerabilities.
- Vercel runtime-error tool: no runtime errors reported in the selected **1-hour** window. Sparse usage and swallowed/400-class errors limit this observation.
- Read-only database posture: **20 public tables, all with RLS**, private `bills` bucket with 10 MiB object limit, no anonymous property SELECT, no authenticated property TRUNCATE, no direct authenticated quota DELETE.
- Fresh Supabase security advisor: **1 WARN** (leaked-password protection disabled) and **1 INFO** (quota table intentionally has RLS without client policies). Performance advisor: **45 unused-index INFO findings**, with no unindexed-FK finding returned.
- Production environment metadata was inspected without decrypting values. Only the existing public URL/key/site URL variable names were present; hidden-production-variable count was zero.

## Feature-by-feature assessment

### 1. Production hosting and public access — FULLY WORKING

Vercel reports READY. Deployment checks returned HTTP 200 for the landing page, login/signup, all demo feature pages and demo assets. Fresh browser tests ran against the public domain without a Vercel login. This does not verify every authenticated workflow.

### 2. Guided synthetic demonstration — FULLY WORKING

The deployed ready-demo URL populated the expected sample household. The browser walkthrough verified its bill, calculations, simulator, forecast and report export. Synthetic labeling and the explanation that demo persistence is browser-local are visible. The guide/video already exists; no redesign was performed.

### 3. Registration and email confirmation — NOT VERIFIED

Signup UI and Supabase integration exist. Mocked tests cover confirmation-required and immediate-session outcomes. An earlier local signup resulted in a confirmed account, but this does not verify fresh signup/email confirmation on the production domain. Supabase production Site URL/redirect allowlist is still unverified. No signup email was sent during this audit.

### 4. Login, session refresh and logout — NOT VERIFIED

Code uses `signInWithPassword`, verified `auth.getUser()` and cookie refresh/sign-out. Auth unit tests pass. No valid production user session was supplied for live login, refresh, expiry or logout testing. Public page availability and anonymous API rejection are not substitutes.

### 5. Confirmation callback routing — PARTIALLY WORKING

The deployed browser regression passed: callback failures preserve the actual browser host instead of sending users to `0.0.0.0`. Unit tests cover successful mocked code exchange and unsafe redirect rejection. A real production email token and session-cookie exchange remain unverified.

### 6. Password recovery — NOT VERIFIED

Recovery UI and callback-to-settings code exist; mocked tests cover the requested redirect and non-disclosure message. Actual production recovery email delivery, link handling and password reset were not exercised.

### 7. Profile editing — NOT VERIFIED

Profile GET/PATCH and the settings UI exist and require authentication. No signed-in production profile edit was performed. Do not count the synthetic profile notice as cloud profile persistence.

### 8. Account deletion — BROKEN (configuration-blocked in production)

The route exists but explicitly requires a missing server admin key and returns 503 when absent. This conclusion comes from production environment metadata plus the route guard, not a destructive account-deletion test. No account was deleted.

### 9. Onboarding — PARTIALLY WORKING

Deployed demo tests created a property, selected appliances, saved a tariff and reached the dashboard. The real-account onboarding/storage path remains unverified.

### 10. Appliance catalogue — FULLY WORKING (browsing/demo scope)

Browser tests passed search, quick-add, multi-select and bulk operations. The 40 server catalogue entries were readable in the connectivity check. Defaults are labeled illustrative. Real-account save verification is covered separately under hosted persistence.

### 11. Custom appliances and appliance CRUD — PARTIALLY WORKING

The custom form is present in reviewed code. Automated validation rejects negative appliance inputs. Deployed browser tests exercised add, edit, duplicate, remove and reload persistence in demo mode; the custom-creation form itself was not separately exercised with a signed-in cloud account. Cloud CRUD remains unverified.

### 12. Low/medium/high usage presets — FULLY WORKING (model/demo scope)

Preset unit tests passed. The deployed simulator changed AC High usage to 10 h/day and then accepted a custom value. Cycle devices use cycle-frequency presets; annual-label devices retain their label energy. These presets are assumptions, not learned occupancy patterns.

### 13. Digital Energy Twin — FULLY WORKING (modeled consumption)

Unit tests passed continuous, cycle and annual-label methods, quantity, duty factor, standby, seasonality and leap-year proration. The deployed sample displayed 247.2 modeled kWh. It is not an appliance-level measurement system.

### 14. Electricity tariff and modeled cost — FULLY WORKING (calculator/demo scope)

Tests passed flat rates, cumulative slabs, fixed/daily charges, taxes and invalid-tariff rejection. Demo onboarding/settings persisted a sample tariff. Utility-specific legal tariff correctness is not independently certified; user-entered rates are required.

### 15. Image/PDF selection, grouping and preview — FULLY WORKING (local/demo scope)

Deployed browser tests passed multi-file selection, grouping/removal and the sample-image preview. Byte/MIME and PDF validation unit tests passed. Selecting/previewing a local file does not prove cloud upload or OCR.

### 16. Authenticated private bill upload/download — NOT VERIFIED

Private bucket and owner policies exist. Code supports multipart uploads, direct-storage uploads for larger groups, signed previews and registration validation. Local PostgreSQL policy tests passed. No authenticated production Storage HTTP upload/download or second-user denial was performed.

### 17. Real bill OCR — BROKEN (configuration-blocked in production)

The real provider adapter exists; it does not fabricate an OCR response. Production lacks its required provider key. The extraction route has an explicit 503 configuration guard. No real bill was processed and no provider accuracy/cost/latency claim is supported.

### 18. Extraction parsing and reviewed-field validation — PARTIALLY WORKING

Tests preserve missing OCR fields as null and reject malformed/negative values. Manual review, dates and confirmation constraints are implemented. Real OCR output across utility formats, languages and conflicting pages remains unverified.

### 19. Manual bill entry and reviewed history — FULLY WORKING (demo scope)

Deployed tests verified that an unreviewed bill is not saved, a reviewed bill persists across demo reloads, printed optional fields survive edits and the dashboard uses the selected reviewed period. Hosted persistence remains unverified separately.

### 20. Actual-versus-estimated comparison — FULLY WORKING (reviewed aggregate/model comparison)

Tests passed signed discrepancy, zero-denominator handling and same-period matching. The deployed example compared synthetic billed 280 kWh with modeled 247.2 kWh, displaying a 32.8 kWh unexplained difference. This cannot establish which device caused the difference or prove theft/faults.

### 21. Interactive dashboard and charts — FULLY WORKING (demo scope)

Deployed tests verified populated metrics, category/appliance contributions, bill-driven updates and navigation. Desktop/mobile checks found no browser runtime errors or horizontal overflow in the tested views. Signed-in data loading still needs production-account testing.

### 22. What-if savings simulator — FULLY WORKING (calculator/demo scope)

Unit tests cover multiple changes without mutating the original inventory. The deployed UI verified AC 6→4 hours/day, 247.2→190.8 modeled kWh, 56.4 kWh saved and approximately INR 423 energy-cost savings for 31 days. These are modeled possibilities, not guaranteed bill reductions.

### 23. Saved simulations and versioned estimate snapshots — PARTIALLY WORKING

Demo tests saved/reloaded scenarios with baseline and tariff assumptions. Local PostgreSQL tests verified atomic estimate/item transactions and snapshot preservation. The authenticated production save/load RPC and cross-device persistence were not exercised.

### 24. Personalized recommendations — FULLY WORKING (deterministic model/demo scope)

Recommendations are computed from the selected inventory/period/tariff. Tests trace savings to the simulator; the deployed recommendation link carried the expected AC adjustment into the simulator. This is rule/calculation-based personalization, not a verified LLM recommendation service.

### 25. Consumption and cost forecasting — FULLY WORKING (implemented baseline method)

Unit tests verify fallback to the appliance model until three distinct reviewed periods, day normalization and configured seasonal adjustments. The deployed UI displayed the six-period forecast. Forecast accuracy against future actual bills has not been validated. No trained forecasting model is implemented.

### 26. Repair-versus-replace analysis — FULLY WORKING (calculator/demo scope)

Unit/browser tests passed energy/cost comparisons, payback behavior, comparison horizon validation and displayed results. Prices/maintenance/energy assumptions are user-entered examples. No live market-price feed or long-term economic validation was tested.

### 27. Multiple properties and bill reassignment — PARTIALLY WORKING

Deployed demo tests verified separate inventories/bills and reassignment. Database composite ownership constraints and local transaction/RLS tests passed. Hosted two-user property isolation, actual storage moves and compensation failures remain unverified.

### 28. Real AI energy assistant — BROKEN (configuration-blocked in production)

The authenticated provider-backed route and bounded simulation tool exist. Production lacks the required provider key. No real model request, explanation quality or provider failure journey was tested. Tool-boundary unit tests do not establish working live AI.

### 29. Demo energy assistant — FULLY WORKING (deterministic demonstration only)

The deployed browser test verified contextual demo responses. Code explicitly labels them deterministic and calculates from sample data. This is not evidence of a functioning LLM.

### 30. Persistent assistant conversation history — NOT IMPLEMENTED in the current UI

The database table exists, but the reviewed assistant route returns its response without saving conversation rows, and the UI keeps messages in component state and clears chat on relevant reload/property changes. A table alone is not a user-accessible history feature.

### 31. CSV/PDF reports — FULLY WORKING (tested demo export)

Deployed tests downloaded CSV and PDF reports for the selected property and parsed the PDF. CSV tests protect formula-leading text and preserve numeric values. The audit did not export private production-user records.

### 32. Hosted persistence and user isolation — NOT VERIFIED end to end

Live grants/RLS/private bucket checks are positive; 20 local PostgreSQL tests passed. However all five hosted two-user tests were skipped. No claim of fully verified production isolation/persistence is justified until two real authenticated clients are tested through REST/Storage.

### 33. Responsive/mobile experience — FULLY WORKING for the tested flows

The deployed suite passed mobile navigation/export and desktop/mobile overflow/runtime-error checks. This is not a comprehensive accessibility audit across assistive technologies, browsers or device sizes.

### 34. Lint verification — NOT IMPLEMENTED as a project command

`package.json` has no lint script. TypeScript and tests pass, but lint must not be reported as passing. This is a quality-check gap rather than a missing end-user feature.

### 35. Direct meter measurements / trained appliance disaggregation — NOT IMPLEMENTED, by design

No connected smart-meter telemetry or trained device-level inference is present. The app appropriately labels appliance consumption as modeled. This should not be advertised as measured device consumption.

## Missing production environment variables — names only

- `OPENAI_API_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`

Optional model selectors have code defaults and are not listed as missing required variables. No values were retrieved or included in this report.

## High-priority findings and limits

1. **Production signup/recovery remains a release-verification gap.** Confirm Supabase Site URL and callback allowlist against the public domain, then test real email confirmation and recovery. Setting Vercel's site-URL variable alone does not change Supabase Auth settings. Relevant code: `src/lib/auth-flow.ts:5`, `src/app/auth/callback/route.ts:3`.
2. **Leaked-password protection disabled — observed Supabase WARN.** Review availability/cost before enabling; no setting was changed. Official remediation: https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.
3. **File cleanup can precede a failed database deletion — code-review reliability finding.** `src/app/api/data/route.ts:19`, `:27`, `:30` and `src/app/api/properties/route.ts:10` remove storage objects before the later database deletion. A later failure could leave retained records without their original files. This was not reproduced destructively. Plan an idempotent deletion/cleanup workflow before relying on it for real documents.
4. **Rapid property changes can commit stale responses — code-review finding, not a live-account reproduction.** `src/components/wattwise.tsx:41` starts parallel reads and sets resources without checking that the property/request is still current. The tested sequential demo switches passed, but they do not exercise delayed real network responses. Use cancellation or a request-generation guard in a future approved fix.
5. **Saved-resource validation is incomplete — code-review finding.** The simulation validator allows core fields such as period/tariff/changes to be absent, while saved-scenario rendering assumes a period exists. Replacement validation checks numeric values without requiring the full domain shape. A malformed owner-created record could break its own UI. Review `src/lib/server/validation.ts:22` onward before treating the generic API as robust against malformed saved data.
6. **Unexpected backend errors become HTTP 400 without useful server diagnostics — code-review finding.** `src/lib/server/supabase.ts:23` onward treats most unexpected failures as input errors. A clean Vercel runtime-error window therefore does not prove no handled backend failures. Future remediation should distinguish validation, authorization, provider and internal errors with redacted logging.
7. **Quota-table INFO is intentional, not an exposed-table vulnerability.** RLS has no direct client policy, direct mutation privileges are denied, and the bounded authenticated RPC performs quota updates. Official advisor context: https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy.
8. **Unused indexes are informational.** The 45 INFO findings concern unused indexes on a new/low-traffic database; they are not evidence that ownership/FK indexes should be removed. Context: https://supabase.com/docs/guides/database/database-linter?lint=0005_unused_index.

## Short hackathon improvement list — proposals only

1. Complete one reliable production journey: signup → email confirmation → property → reviewed bill → saved scenario, followed by a two-user isolation test.
2. Add a short first-run checklist that focuses visitors on appliances, bill review, comparison and simulator, with plain-language next actions.
3. Make provider availability visible before upload/extraction/chat actions, and retain a clearly explained manual-bill path when OCR is unavailable.
4. Present one concise before/after savings plan with its assumptions and follow-up bill comparison; avoid implying guaranteed savings or device measurements.
5. Strengthen document-deletion reliability, property-switch handling and saved-data validation before inviting users to store important real bills.

**Nothing in the improvement list was implemented.** No new deployment or backend mutation was made for this audit. Any future changes should wait for the user's final consolidated implementation prompt.
