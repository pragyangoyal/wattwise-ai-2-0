# WattWise AI 2.0

Household energy modeling with explicit assumptions, reviewed electricity bills, and a credential-free, isolated synthetic demo. Appliance totals are modeled estimates; bills provide aggregate metered consumption. A discrepancy does not identify a device's measured usage.

## Local startup

Use Node.js 22.12 or newer and npm (verified with Node.js 24.19). The installed Supabase and test tooling require a modern Node.js runtime.

```powershell
npm install
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run dev
```

Open [localhost:3000](http://localhost:3000). Choose **Explore Demo** for synthetic data. The demo uses browser-local storage and does not authenticate or exercise Supabase. Real accounts require the setup below.

## Supabase setup

1. Create a Supabase project and obtain its project URL and public anon key from project settings. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`.
2. Run `supabase/migrations/20261025093042_wattwise_initial_backend.sql` in the Supabase SQL editor, then run `supabase/seed.sql`. Alternatively link the Supabase CLI project and apply migrations and seeds. These migrations create owner-scoped tables, RLS policies, profile creation, request quotas, and a private `bills` Storage bucket. The seed contains 40 illustrative appliance definitions.
3. In Authentication → URL Configuration, set Site URL to `http://localhost:3000` and allow `http://localhost:3000/auth/callback`. Add your production origin and callback after deployment. Configure email delivery and email confirmation according to your deployment requirements.
4. For authenticated account deletion, set `SUPABASE_SERVICE_ROLE_KEY` on the server only. Never use a `NEXT_PUBLIC_` prefix or expose this key to the browser. The normal application uses the signed-in user's session and RLS.
5. Restart Next.js after changing environment variables. For production startup, run `npm run build` again before `npm run start` because `NEXT_PUBLIC_` values are embedded at build time. Create an account, follow email confirmation if enabled, create a property, then add appliances and a bill.

## OCR and contextual AI

Set server-only `GEMINI_API_KEY`; optionally configure `GEMINI_OCR_MODEL` and `GEMINI_CHAT_MODEL` (default for OCR and chat: `gemini-3.5-flash-lite`). Auto provider selection prefers Gemini. The existing OpenAI integration remains available through `OPENAI_API_KEY` and `AI_PROVIDER=openai`; its model variables remain supported. No provider fallback occurs after a failed request. OCR and chat use real server-side provider requests. OCR receives uploaded bill files, including PDFs, and returns validated fields for human review. Confirm only values supported by the document. Never treat OCR as appliance-level measurement. Manual bill entry and deterministic tools remain available without an AI key.

Uploaded bills can contain sensitive personal information. Files are stored in a private bucket under the user's ID and displayed through expiring signed URLs. OCR sends selected bill pages to the configured provider. Avoid uploading documents you are not authorized to process. Review your provider's data policies before production use.

## Checks

```powershell
npm run typecheck
npm test
npm run test:db
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright starts a real local development server unless one is already running at port 3000. Browser tests use the explicitly synthetic demo; they do not prove production authentication, OCR, or database operation.

For a production-server browser run after `npm run build`, set `$env:WATTWISE_E2E_PRODUCTION = '1'`, then run `npm run test:e2e`. This starts `npm run start` and avoids development hot-reload overhead. Unset that variable to return to development-server testing.

The default test suite includes real PostgreSQL execution using PGlite: it applies the complete migration and seed and checks RLS, constraints, transactions, Storage ownership policies, and quotas. Only Supabase's platform-owned auth/storage schemas and JWT subject are test fixtures. The application still uses Supabase; this local test engine is not an alternative application backend or proof of hosted Auth/Storage HTTP behavior.

Check service configuration without printing secret values:

```powershell
npm run check:services
```

The checker reads `.env.local`, checks Auth health, catalogue seed, anonymous data isolation, table availability, and private bucket configuration when credentials exist. It makes no chargeable AI requests and exits nonzero for missing or invalid configuration.

Live Supabase integration tests create two temporary users and verify CRUD and cross-user isolation. Use a disposable test project with migrations applied. The wrapper loads `.env.local` automatically:

```powershell
npm run test:live
```

These tests require the Supabase URL, anon key, and service-role key and delete their temporary users afterward. The ordinary `npm test` command skips this cloud suite unless explicitly enabled. See `PROJECT_STATUS.md` for results actually observed and limitations.

## Deploy to Vercel

Import the repository in Vercel, select the Next.js framework, use `npm run build`, and add the environment variables from `.env.example`. Set `NEXT_PUBLIC_SITE_URL` to the production HTTPS origin. Add that origin and `/auth/callback` URL to Supabase's authentication allowlist. Apply migrations and seeds before enabling user access. Keep service-role, Gemini and OpenAI keys server-only. Use a separate Supabase project for preview deployments and tests.

Before production launch, run the live isolation suite, exercise email verification and recovery, upload representative real bill formats, verify OCR review and deletion, check provider timeouts, and validate tariff inputs for the deployment's utility. Default wattages and demo bills are illustrative; no live tariff, product-price, smart-meter, or device-sensor feed is supplied.

## Main routes

`/` landing; `/login` authentication; `/onboarding`; `/dashboard`; `/catalogue`; `/appliances`; `/bills`; `/analysis`; `/simulator`; `/recommendations`; `/forecasting`; `/replacement`; `/properties`; `/assistant`; `/settings`.

The calculation engine is in `src/lib/energy.ts`, API handlers in `src/app/api`, and database policies in `supabase/migrations`. Monetary calculations use Decimal; fixed charges remain separate from energy-only savings. Scenario changes must be saved independently of the baseline inventory. Forecasts are estimates with limitations, not a trained machine-learning prediction.


For the latest credential and provider verification, see [Gemini/Supabase setup status](docs/GEMINI_SUPABASE_SETUP_2026-10-25.md). Run `npm run check:services` for read-only checks. `npm run test:gemini` explicitly opts into potentially billable synthetic generation tests; obtain spending approval first. Hosted browser tests require `WATTWISE_LIVE_E2E=1` and disposable-account provisioning credentials.
