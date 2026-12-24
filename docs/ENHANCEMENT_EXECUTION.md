# WattWise AI 2.0 enhancement execution

Scope: existing residential application; existing Next.js UI, calculation engine, Supabase tables and Vercel project are reused. No production deployment or production configuration change is authorized by this specification.

## Specification intake

Read all three supplied attachments and the final public-preview requirement. The first attachment physically ends at `INPUTS` in Section 5 (9,297 bytes). No Sections 6–15 or subsequent planner details are present in that attachment. Requested the missing continuation while continuing the complete supplied requirements. Section 15A and the final update are complete.

The final update overrides the earlier five-phase sequence:

1. Complete interactive demo, including target planner and structured assistant actions.
2. Complete authenticated experience using the same engine and components; verify authorization, validation and persistence.
3. Separate demo and authenticated end-to-end tests, including mobile, failures and isolation.
4. Quality review and completion report.
5. Vercel preview deployment and deployed checks; no production promotion.

## Initial inspection

- Routes: `src/app/[[...slug]]/page.tsx` and `src/components/wattwise.tsx` contain the existing landing, auth, onboarding, dashboard, catalogue, appliances, bills, analysis, simulator, recommendations, forecasts, replacement, properties, assistant and settings views.
- Shared calculations: `src/lib/energy.ts`; catalogue and presets: `src/lib/catalogue.ts`; exports: `src/lib/reports.ts`.
- Data: `src/lib/client-store.ts` and the existing `/api/properties`, `/api/data`, `/api/estimates`, `/api/bills/*`, `/api/assistant`, `/api/account` routes.
- Database: two existing migrations, 20 application tables, JSONB snapshots, ownership policies and private bill storage. New plans fit the existing `simulations.data`; no migration is needed for the new planner.
- Initial gaps verified in current source: no target planner, limited deterministic assistant, no explicit demo reset, one default sample household, missing historical sample bills, stale-response risk when switching properties, optional simulation fields accepted by server, unexpected backend failures returned as input errors.
- Existing local and production environment checks previously showed missing `OPENAI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. Recheck names only before deployment.
- Existing Vercel project confirmed via MCP: `wattwise-ai-2-0`, team Techz / `techz5`. Production is public; preview SSO protection is enabled. Public preview protection change was requested separately and must not be applied until approved.

## Phase test results

Results and remaining blockers are updated as each phase finishes. Provider-mocked tests, local Postgres tests, browser demo tests and live hosted tests must be reported separately.


### Phase 1
Shared planner, simulator tabs, independent demo homes/history/reset and structured assistant actions implemented. Initial suite: 77 passed / 5 hosted skips. Focused new demo browser journeys: 3 passed. Initial full browser failures were corrected and rechecked later.

### Phase 2
Added authenticated assistant action route, ownership/confirmation/version validation, scenario and replacement validation, safe household-loading guards, deletion cleanup ordering and safe service errors. Intermediate suite: 84 passed / 5 hosted skips. Gated real-user browser journey: skipped because disposable account provisioning credentials are absent. Hosted Auth health/catalogue/anonymous access checks passed. No schema changes.

### Phase 3
Optimized build and TypeScript passed. Full optimized browser suite: 20 passed / 2 skipped. After the final bill-explanation compatibility fix, 5 targeted browser journeys passed. Final unit/local database suite: 86 passed / 5 hosted skips.

### Phase 4
ESLint: 0 errors / 23 warnings. Production dependency audit: 0 reported vulnerabilities. Read-only hosted database posture: 20/20 tables RLS-enabled; bills bucket private. Remaining external blockers and every feature's evidence are documented in ENHANCEMENT_VERIFICATION_2026-10-25.md.

### Preview
Preview deployment created using the existing Techz project. No production deployment. Existing preview SSO is unchanged pending explicit approval to make previews public. Signed-in deployed browser interactions were tested; unauthenticated HTTP redirects to Vercel SSO. Final candidate and verification status are tracked in the verification report.

Final verification: 21 full browser tests passed, 2 skipped. Final preview dpl_DprZ5aFpNVAuWoDHinCRp42pesBe is READY, with signed-in deployed checks recorded in the report. Raw unauthenticated request redirects to Vercel SSO. Public access remains pending approval. Production still resolves to dpl_7iwgQ8VmwKKSv4zypDtSWbpbXfBA.
