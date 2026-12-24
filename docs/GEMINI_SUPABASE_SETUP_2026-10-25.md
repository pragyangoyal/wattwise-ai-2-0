# Gemini and Supabase credential integration — 25 October 2026

**Historical phase report.** The later [email/recovery audit](EMAIL_RECOVERY_AUDIT_2026-10-25.md) supersedes the hosting status below: Gemini and admin keys are now sensitive preview-only Vercel variables, and the updated code is deployed to the new preview. Production, Render, live inference approval and public preview access remain unchanged/pending.

## Configuration verified

The user configured `GEMINI_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` in the existing `.env.local`. Neither value was printed, copied into source code, committed, or uploaded to a hosting provider.

Authenticated, read-only verification:

- Gemini model discovery: HTTP 200. The model catalogue includes `gemini-2.5-flash`, used as the configurable default.
- Supabase target URL matched project `saltnmsixbyjlgzkznrd` before remote checks.
- Supabase privileged private-bucket metadata lookup succeeded. Bucket `bills` remains private.
- `npm run check:services -- --json` passed: required configuration, Auth health, catalogue seed, anonymous isolation, application-table availability and private storage. Table checks use HEAD requests and fetch no personal records.

## Application changes

- Added server-side provider selection in `src/lib/server/ai-provider.ts`. Auto selection prefers configured Gemini; existing OpenAI integration remains available. Explicit provider selection is supported through `AI_PROVIDER`. A provider failure never silently falls back to another potentially billable provider.
- Added native Gemini REST integration in `src/lib/server/gemini.ts`, using a header-only API key, bounded timeouts, configurable model IDs, structured JSON extraction and safe failure messages. Empty, blocked, truncated and quota-exhausted responses are not treated as success.
- Existing bill extraction now supports Gemini image/PDF parts and validates the result using the existing extraction schema. Human review is still required before saved bill data drives analysis.
- Existing authenticated assistant can use Gemini function calls. Only the existing simulation tool is exposed; its parameters are validated and calculations run through the existing energy engine. Native model parts are preserved across tool rounds. No model-generated SQL or unconfirmed database mutation is executed.
- Updated `.env.example`, README and the readiness checker. `OPENAI_API_KEY` is optional when Gemini is selected. `.env.local` was preserved.
- Added mocked provider tests, a gated synthetic Gemini live-test runner, explicit opt-in for hosted browser tests, and suppression of password-bearing traces/screenshots in the hosted browser test.

Configuration names only:

```dotenv
AI_PROVIDER=auto
GEMINI_API_KEY=
GEMINI_CHAT_MODEL=gemini-2.5-flash
GEMINI_OCR_MODEL=gemini-2.5-flash
SUPABASE_SERVICE_ROLE_KEY=
```

The service-role key is used for privileged server/admin operations and disposable test provisioning. Ordinary signed-in data operations continue to use the user's session and RLS, not the admin key.

## Verification

- Optimized application build and TypeScript: passed.
- Mocked/unit/local database suite: 95 tests passed before adding the opt-in Gemini live-test definitions; the final default-suite result is recorded below.
- Hosted Supabase SDK suite: **6 passed**, covering two-user CRUD isolation, forged ownership rejection, private synthetic-bill upload/download, signed-URL isolation and owner deletion. Only disposable users, properties, rows and a synthetic sample image were created. File and account cleanup were checked, including absence of the deleted users.
- Hosted real-user browser journey: **1 passed**, using localhost application routes and the real Supabase backend. Login, onboarding, confirmed/cancelled assistant edit, reload persistence, target-plan persistence, new-context session restoration and cross-user route denial were exercised. Admin-confirmed test accounts were used; this does not test signup confirmation email delivery or password recovery email delivery.
- Full demo browser regression: **21 passed, 2 skipped**. The hosted journey is explicitly opt-in and was run separately; the missing-configuration-only case is inapplicable to the configured environment.
- Public build-asset scan: all **42 assets** checked; none contained the configured Gemini, Google, OpenAI or Supabase server-secret values.
- ESLint: 0 errors, 23 existing warnings before the final test-only additions; final lint result recorded below.

The first real-user browser attempt reloaded immediately after clicking Save and cancelled its own pending request. The test was corrected to wait for the actual success notification before reloading; the corrected full hosted journey passed. No application success was fabricated from that failed attempt.

## Remaining gates

**Live Gemini generation:** not run. The successful metadata request validates API authentication, not bill extraction or generated answers. The user was asked to approve a few small synthetic generation tests because Google may bill requests when project billing is enabled. No potentially chargeable inference call was made without that approval. After approval, `npm run test:gemini` runs two opt-in tests using only the fictional sample bill and a synthetic household. No personal electricity bill is sent by the test harness.

**Render:** its plugin is installed, but no Render account-management tools are exposed in this session. No Render CLI is installed. The project folder also has no Git repository/remote. A connected Render account and a pushed GitHub/GitLab/Bitbucket repository (or a separately supplied prebuilt-image deployment source) are still needed to deploy the model API. No Render service was created or claimed connected.

**Hosting:** `.env.local` does not configure Vercel or Render automatically. These keys have not been uploaded to either provider. The previous Vercel preview therefore has not gained Gemini access from this local change. No production deployment, production environment-variable change, deployment-protection change or Supabase schema/Auth-setting change was performed.

The intended hosting split remains: Vercel for the existing Next.js application and authorized routes, Supabase for database/Auth/private bill storage, Render for the model API calling Gemini. Gemini itself is hosted by Google. A future Render API must validate the user's identity and ownership; it does not need unrestricted database admin access for ordinary model requests.

## Relevant references

- [Gemini content generation API](https://ai.google.dev/api/generate-content)
- [Gemini structured output](https://ai.google.dev/gemini-api/docs/structured-output)
- [Render MCP connection](https://render.com/docs/mcp-server)


## Final result for this change

- Default suite: **95 passed, 8 opt-in tests skipped** (6 hosted Supabase tests were run separately and passed; 2 live Gemini generation tests remain pending spending approval).
- Hosted Supabase: **6/6 passed**, with checked cleanup of synthetic storage and disposable accounts.
- Hosted real-user browser journey: **1/1 passed** separately.
- Demo browser regression: **21 passed, 2 skipped**, with the real-user case verified separately and the missing-configuration case inapplicable.
- Optimized build and TypeScript: passed.
- Public asset secret scan: passed, 42 assets, no matches.
- Local app running at http://localhost:3000 using the Gemini-enabled build.
- Local credentials have not been uploaded to Vercel or Render; no production or public-preview protection changes were performed.
