# Phase 1 backend audit and approval proposal

Date: 2026-10-25. Status: proposed; no hosted changes applied.

## Verified target and current state

- Supabase `get_project` returned name **WattWise AI 2.0**, ID/ref `saltnmsixbyjlgzkznrd`, status `ACTIVE_HEALTHY`, region `ap-northeast-1`, PostgreSQL 17.
- Project-scoped MCP returned URL `https://saltnmsixbyjlgzkznrd.supabase.co`.
- Hosted public tables: **0**. Hosted migration history: **0**. Storage buckets: **0**. Auth users: **0** (count only; no personal records fetched).
- Database inspection used `supabase_read_only_user`. That MCP connection cannot be assumed to support schema writes. After approval, use a supported migration tool explicitly targeting this project; do not try to bypass read-only access.
- The directory is not a Git checkout (`git status` failed). Preserve existing files and take local source backups before implementation; no commit or rollback history is available here.

## Existing application to preserve

The Next.js frontend already uses Supabase browser/server clients, verified `auth.getUser()` API authorization, property ownership checks, grouped private uploads, reviewed bill entry, OCR/assistant adapters, and saved calculation snapshots. Do not rebuild it.

Existing files reviewed: `supabase/migrations/202610250001_wattwise.sql`, `supabase/seed.sql`, `src/lib/server/*`, `src/lib/client-store.ts`, `src/proxy.ts`, API routes, frontend persistence calls, tests, setup scripts, and backend documentation. Relevant installed Next.js authentication/data-security guides were read.

The existing migration defines **20 tables**, all absent remotely:

| Table | Purpose and existing structure |
| --- | --- |
| `profiles` | Auth-user UUID primary key; display name; timestamps |
| `properties` | UUID; owner; name, kind, occupancy, currency, JSON data; timestamps |
| `appliance_catalogue` | Text key; name/category; watts; continuous/cycle/annual method; illustrative JSON defaults |
| `property_appliances` | Property/owner scoped appliance assumptions and custom devices |
| `usage_profiles` | Property/owner scoped saved usage assumptions |
| `usage_presets` | Property/owner scoped saved presets; built-in Low/Medium/High remain in the catalogue module |
| `bills` | Property/owner scoped reviewed billed kWh, amount and period in JSON |
| `bill_extraction_jobs` | Property/owner scoped upload group, private paths, status, extracted data, warnings/confidence |
| `tariff_profiles` | Property/owner scoped tariff assumptions |
| `tariff_slabs` | Tariff-profile/owner reference; position; upper kWh limit; rate |
| `energy_estimates` | Property/owner scoped versioned modeled totals, period, assumptions and tariff snapshot |
| `energy_estimate_items` | Estimate/owner and appliance reference; modeled kWh and assumptions |
| `simulations` | Property/owner scoped saved what-if changes, baseline inventory, period and tariff snapshots |
| `simulation_changes` | Simulation/owner and appliance references; change JSON |
| `recommendations` | Property/owner scoped saved calculated opportunities and assumptions |
| `forecasts` | Property/owner scoped saved periods, baseline method, estimates, tariff and version |
| `replacement_comparisons` | Property/owner scoped repair/replace assumptions and results |
| `ai_conversations` | Property/owner scoped saved assistant context/messages |
| `audit_events` | Owner; action; entity UUID; timestamp |
| `api_rate_limits` | Owner/action/hour primary key; request count; no direct client access |

The twelve generic property-resource tables retain `(id,user_id,property_id,name,data,created_at,updated_at)` to preserve the frontend/API contract. JSON is appropriate for versioned assumptions, but relational ownership and essential invariants must not rely solely on JSON or API validation. Extracted data already belongs in `bill_extraction_jobs.data.extraction`; a second competing extracted-data table is unnecessary for this demo.

## Required migration changes before remote application

Prepare a corrected initial schema from the existing migration, preserving the original as an audit reference. The remote database is empty, so no data backfill is currently required. Recheck emptiness and migration history immediately before applying; stop and reassess if either changes.

1. **Explicit grants, not platform defaults.** Observed `postgres` default table ACL grants `anon` and `authenticated` `Dxtm` (TRUNCATE/REFERENCES/TRIGGER/MAINTAIN), without ordinary CRUD. The existing local fixture instead grants authenticated users ALL, masking this mismatch. On the new WattWise tables explicitly revoke all table privileges from `anon` and `authenticated`, then grant catalogue SELECT to both; personal-table SELECT/INSERT/UPDATE/DELETE to authenticated with RLS; no direct access to `api_rate_limits`. Restrict profiles to SELECT/UPDATE for authenticated; the signup trigger creates profiles. Give service_role only the required application-table privileges. In particular, do not leave TRUNCATE privileges on personal tables: RLS does not protect TRUNCATE. Do not alter project-wide defaults or unrelated objects.
2. **Owner policies.** Enable RLS on every personal table, allow only authenticated owners via `(select auth.uid())`, and use both USING and WITH CHECK on updates. Keep catalogue read-only for application roles. Keep quota counters accessible only through the bounded quota function. Ownership never comes from editable user metadata.
3. **Owner/query indexes.** Add `properties(user_id,created_at)`. For all twelve property-resource tables use `(user_id,property_id,created_at DESC)` for current filtered history queries, retaining property-leading indexes where useful for parent cascades. Add owner/parent indexes to tariff slabs, estimate items, simulation changes and audit events; add appliance-reference indexes on estimate items and simulation changes. Preserve the existing duplicate-bill, upload-group and tariff-position uniqueness constraints.
4. **Bill integrity.** Require `data` to be a JSON object. Require `confirmed` to be boolean true; `billedKwh` and `totalAmount` finite nonnegative numbers; start/end non-null ISO date strings that parse to valid calendar dates; end >= start; period length 1–3660 inclusive days to match the calculation engine. Wrap the complete validation predicate so SQL NULL cannot pass a CHECK. Use numeric/date-aware duplicate keys rather than text formatting of kWh. Store OCR candidates only in extraction jobs until reviewed; never turn OCR output automatically into an actual bill.
5. **Bill-to-extraction relationship.** Add nullable generated `bills.extraction_job_id uuid` from `data.jobId`; add a unique `(id,user_id,property_id)` key on extraction jobs and a deferred composite FK `(extraction_job_id,user_id,property_id)` to it. Manual bills have NULL job IDs. Reject nonexistent jobs and jobs from other owners or properties. Use deferred NO ACTION deletion so the existing bill/job cleanup sequence can be made atomic; adapt the current API, which currently deletes the job before deleting its bill in separate requests. Update `move_reviewed_bill` to defer the relationship while moving the job and bill together. Preserve the existing restriction on moving a shared job.
6. **Estimate and simulation property integrity.** Add `property_id` to `energy_estimate_items` and `simulation_changes`. Add parent `(id,user_id,property_id)` unique keys and composite FKs linking children to the matching parent and appliance within the same property. Update `save_energy_estimate` to populate item property IDs and reject wrong-property appliances, duplicate appliance items, invalid item arrays and invalid modeled numbers. Ensure historical item payloads survive inventory deletion: use nullable appliance references with selective SET NULL, retaining snapshot name/assumptions/kWh. Apply the same preservation rule to saved simulation changes. Property/owner deletion still cascades the personal records.
7. **Resource validation.** Require object JSON for property/resource payloads; validate appliance method/schedules/quantities/energy ranges, usage data, simulation period/changes, tariff structure, recommendation/forecast snapshots, and extraction-job status/paths at API boundaries and key invariants in the database. Validate extraction jobs against 1–10 unique `USER_ID/PROPERTY_ID/GROUP_UUID/FILENAME` paths and a status allowlist `uploaded`, `processing`, `needs_review`, `failed`. OCR fields may be NULL; reviewed bill fields may not. Cap names/display names at 100/200 characters consistently with existing APIs. Add CHECK `api_rate_limits.count > 0`, action allowlist `ocr/assistant/upload`, and normalized hour windows. Clients must not set counters.
8. **RPC/trigger privileges.** Keep transactional estimate save and bill move as SECURITY INVOKER with ownership checks. Put the signup SECURITY DEFINER trigger helper and bounded quota implementation in a non-exposed private schema with a fixed search path and qualified identifiers. Preserve the public `consume_api_quota(text)` contract through an authenticated-only invoker wrapper with the minimal private-helper execution grants it needs. Revoke PUBLIC/anon function execution, including default authenticated grants, then grant only the RPC access required. Do not use elevated functions to bypass ordinary tenant RLS.
9. **Existing event-trigger warning.** Both security-advisor findings concern `public.rls_auto_enable()`, an event-trigger function with default execution privileges. Preserve the `ensure_rls` event trigger and its function body, but revoke direct EXECUTE from PUBLIC, anon and authenticated. This removes unnecessary API execution grants without disabling automatic RLS. The advisor warning is not evidence that arbitrary callers have successfully executed the event-trigger function. Re-run advisors after applying.
10. **Private bill bucket.** Create `bills` with `public=false`, 10 MiB/object and allowed MIME types JPEG/PNG/WebP/PDF. SELECT/INSERT/UPDATE/DELETE policies require the authenticated UUID in path segment 1. INSERT and UPDATE additionally require a valid group/filename structure and an existing property owned by that user in segment 2; UPDATE checks both old and new paths. Owner SELECT/DELETE must continue to support orphan cleanup after property deletion. Keep previews signed for 300 seconds, no anonymous object policy. API byte/PDF validation and 50 MiB/group limit remain necessary; MIME metadata alone is not validation.
11. **Seed.** Insert the existing **40 illustrative catalogue entries** only. Do not seed synthetic personal properties/bills into real accounts. Preserve the explicit distinction between modeled appliance consumption and reviewed aggregate billed energy.

The existing storage move compensation remains necessary: Storage operations and PostgreSQL do not share a transaction. New FKs must not break reassignment or cleanup.

## Auth and application configuration, separate from schema SQL

MCP authentication is not the app's browser/server session. The readiness checker currently reports all four app values missing: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY`. Values were not printed.

- Configure the public URL to this exact project and use its publishable key in the existing public key variable (or support a clearly named publishable-key alias). Modern publishable keys should be accepted; do not require a legacy JWT solely because the variable contains ANON.
- Keep the service-role/secret key server-only. It is needed for the current account-deletion implementation and admin-created live test users, not normal CRUD. Do not request it in chat or expose it in bundles/logs.
- Confirm email/password signup is enabled, anonymous sign-ins disabled, and email confirmation/password rules intentionally configured. Do not disable email confirmation just to make a demo appear to pass.
- Set the local Site URL to `http://localhost:3000` and allow the local `/auth/callback` URLs used for onboarding and password recovery. Add exact production origin/callbacks only after a deployment is approved. Verify PKCE callback exchange, session refresh, recovery and sign-out.
- No Auth-settings management tool is currently available in the connected Supabase tool catalog. Settings are unverified; inspect/configure them through the supported dashboard path when proceeding. A schema migration cannot configure hosted email/Auth URL settings.
- No paid SMTP/OCR/AI service is approved. Existing OpenAI adapters remain unavailable until a server key and consent for provider usage/cost are supplied. Manual bill entry and deterministic energy features remain the available alternative. Do not make chargeable test calls at this stage.

## Current verification and limitations

- Ran `npm run test:db`: **13 passed** in this audit against local PostgreSQL/PGlite using the existing unmodified migration/seed. This does not verify hosted Auth or Storage HTTP.
- Ran additional isolated local PostgreSQL probes: the current schema **accepted null bill dates**, **accepted an estimate linked to another property owned by the same user**, and **accepted a nonexistent bill extraction job UUID**. These are demonstrated integrity gaps, not merely suggested improvements. No hosted rows were inserted by these probes.
- Security advisor: two privilege warnings for the one event-trigger function described above. Performance advisor: no findings on the currently empty database.
- `npm run check:services -- --json`: runtime Supabase variables, admin key and AI key missing; live checks blocked; AI and deployment not run.
- Earlier claims in `PROJECT_STATUS.md` are historical records, not fresh verification. This phase did not rerun the full application suite, lint/typecheck/build or browser tests. `package.json` currently has no lint script.
- Registration/login/persistence/isolation are **implemented in code but not hosted-verified**. Hosted database/storage functionality is **blocked until migration and runtime setup**. Real OCR/LLM functionality is **blocked by configuration and paid-usage approval**. Calculation correctness still requires the later full feature audit.

## Verification required after approval

1. Prepare and run the revised migration/seed locally first. Update the PostgreSQL fixture to reproduce the observed cloud ACLs rather than assuming ALL grants.
2. Add regression checks for NULL/invalid bill fields, wrong-property links, nonexistent jobs, duplicate items, snapshot preservation, direct TRUNCATE denial, forbidden RPC access, private property paths, and transactional bill cleanup/moves. Keep existing tests passing.
3. Reconfirm the project ID/name and empty schema/history. Apply only the reviewed WattWise initial schema, privileges, storage policies and catalogue seed using the explicitly scoped migration tool. No reset, table drops or unrelated project changes.
4. Verify hosted schema/grants/RLS/bucket settings and rerun security/performance advisors.
5. Configure runtime public credentials securely. Run signup/login with dedicated disposable test accounts and verify two-user isolation via REST and Storage, not only privileged SQL. Current live tests create temporary accounts and delete them afterward; keep cleanup restricted to IDs created by the run and do not delete unrelated accounts. Account deletion itself remains an explicit destructive journey.
6. Test actual user property/appliance/bill/scenario persistence, extraction review, signed previews, quota behavior, estimate transactions, property reassignment and logout/session expiry.
7. Proceed to the full application audit/testing phases. Vercel project creation and deployment remain separate approval gates. No TARAAZU or other project may be modified.

## Approval scope

Requested approval: implement and locally verify the schema hardening described above, then apply that corrected initial schema and existing catalogue seed **only to `saltnmsixbyjlgzkznrd`**, with secure owner policies and private storage. Auth runtime setup and scoped tests follow. This approval excludes paid services, unrelated projects, resets, destructive operations and Vercel project creation/deployment. If a materially different schema change becomes necessary, show it before applying.

References: Supabase RLS guidance https://supabase.com/docs/guides/database/postgres/row-level-security and security-advisor remedies https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable and https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable.
