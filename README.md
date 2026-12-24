# WattWise AI 2.0

WattWise helps households understand their electricity bills and explore practical ways to reduce energy use. It combines user-entered appliance details and transparent usage assumptions with reviewed, whole-home bill totals. The app clearly labels appliance-level consumption as **modeled**, not measured.

## Try the public demo

- [Open the guided demo](https://wattwise-ai-2-0-git-main-techz5.vercel.app/dashboard?demo=1&tour=hackathon) — no account or signup required.
- [Watch the walkthrough](https://wattwise-ai-2-0-git-main-techz5.vercel.app/demo/walkthrough.html).

Demo data is synthetic and stored in the current browser. Each visitor has an independent demo workspace. Demo Mode does not read or write Supabase data and does not need an AI provider key. Its assistant uses deterministic energy tools; it does not claim to be a live Gemini response.

### Demo flow

1. Open the guided demo and review the example home, appliances, tariff, and bill.
2. Compare the reviewed bill’s aggregate kWh with the appliance model. The difference is unexplained; the bill does not identify an individual appliance’s usage.
3. Open **What-if simulator**, change an appliance assumption, and compare the calculated energy and cost.
4. Save a scenario or target plan, then review recommendations and the forecast.
5. Reset the demo to restore the sample workspace.

## What it does

- Maintains appliance assumptions for multiple properties.
- Calculates modeled appliance energy with editable usage, wattage, duty-factor, and tariff assumptions.
- Stores reviewed electricity bills as whole-home measured totals and compares them with modeled totals for matching periods.
- Supports manual bill review and optional AI-assisted extraction from images and PDFs. Extracted values require user review before a bill is confirmed.
- Provides scenario simulation, a bill target planner, savings recommendations, estimated forecasts, and repair-versus-replace comparisons.
- Saves real-user properties and energy records behind authenticated APIs and Supabase Row Level Security.

The calculations are planning estimates, not device telemetry or guaranteed savings. The forecast is a transparent baseline, not a trained predictive model. Live utility tariffs, product prices, and smart-meter feeds are not included.

## Architecture

```mermaid
flowchart LR
  B[Browser]
  V[Vercel · Next.js 16 UI and same-origin API proxy]
  R[Render · Next.js API service, when connected]
  S[Supabase Auth, PostgreSQL, RLS, private bill storage]
  G[Gemini API · optional OCR and assistant]
  D[Demo Mode · synthetic browser-local data]
  B -->|Real User Mode| V
  V -->|/api/* when RENDER_BACKEND_URL is configured| R
  V -->|current preview fallback| S
  R --> S
  R -->|server-side requests when configured| G
  B -->|Demo Mode| D
```

The repository contains one Next.js application. Its route handlers can run with the UI on Vercel or in a separate Render instance of the same app. The Vercel build can proxy same-origin `/api/*` requests to a Render origin with the server/build variable `RENDER_BACKEND_URL`. Without that variable, API requests use the app's local Next.js route handlers. This keeps browser requests on the Vercel origin and avoids adding a second browser-facing API origin. The Render service is not deployed or connected yet, so the current preview still uses Vercel-hosted route handlers.

For real-user requests, the API verifies the Supabase session and scopes queries to the authenticated user and property. PostgreSQL RLS provides a second data-access boundary. Bill objects live in a private Storage bucket and are accessed through short-lived signed URLs. The service-role key is used server-side only for the account-deletion path.

## Run locally

Requirements: Node.js 22.12 or newer and npm.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and choose **Explore Demo**. To use Real User Mode, configure the Supabase values below and apply the project’s migrations to your own development Supabase project. Do not point development tests at a production database.

### Environment variables

| Variable | Purpose | Browser exposure |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL | Public |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon client key; access is constrained by RLS | Public |
| `NEXT_PUBLIC_SITE_URL` | Site origin used for auth redirects | Public |
| `RENDER_BACKEND_URL` | Optional bare HTTPS origin; Vercel proxies `/api/*` to it when configured | Server/build configuration |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side account deletion and explicitly enabled admin tests | **Server only** |
| `GEMINI_API_KEY` | Optional server-side Gemini OCR and assistant requests | **Server only** |
| `AI_PROVIDER` | Provider selection (`auto`, `gemini`, or existing `openai` integration) | **Server only** |
| `GEMINI_CHAT_MODEL`, `GEMINI_OCR_MODEL` | Optional Gemini model overrides | **Server only** |
| `OPENAI_API_KEY`, `OPENAI_CHAT_MODEL`, `OPENAI_OCR_MODEL` | Optional existing OpenAI integration | **Server only** |

Never commit `.env.local` or expose service-role/provider keys through a `NEXT_PUBLIC_` variable. Set `RENDER_BACKEND_URL` in the Vercel build environment only after the matching Render service is deployed and its health and authenticated API paths are verified. Provider availability and free-tier quota depend on the provider project. A configured key does not guarantee a successful live request. No automatic paid-provider fallback is used after a failed request.

### Supabase setup for a development project

1. Create a separate Supabase project for development.
2. Set the project URL and publishable/anon key in `.env.local`.
3. Apply the SQL files in `supabase/migrations/` in timestamp order, then load `supabase/seed.sql` for the illustrative appliance catalogue.
4. In Supabase Authentication URL Configuration, set the local Site URL to `http://localhost:3000` and allow the exact local callback and password-reset URLs used by the app.
5. Configure email confirmation and an SMTP sender in Supabase if testing delivery to external inboxes. Email links should return to the matching local or deployed app origin.

## Development checks

```powershell
npm run typecheck
npm test
npm run test:db
npm run lint
npm run build
npm run test:e2e
```

`npm run test:db` applies the schema to a local PGlite test database; it does not test hosted Supabase Auth or Storage. `npm run test:e2e` covers browser workflows and Demo Mode; it does not by itself certify production email delivery, provider quota, or two-user hosted isolation. `npm run check:services` performs read-only configuration and service checks without printing secret values. `npm run test:live` is an opt-in hosted Supabase test that creates and cleans up disposable users; use a dedicated test project.

## Repository layout

```text
src/app/                 Next.js pages, auth callback, and API route handlers
src/components/          WattWise workspace and UI components
src/lib/                 Energy calculations, validation, persistence clients, and reports
src/lib/server/          Supabase, Storage, OCR, Gemini, and server-only helpers
supabase/migrations/     Database schema, policies, and profile-email synchronization
supabase/seed.sql        Illustrative appliance catalogue
tests/                   Unit, database, authorization, and browser checks
docs/HACKATHON_DEMO.md   Demo scenario and calculation assumptions
```

## Security and data notes

- Demo Mode contains fictional data in browser storage; it is not a user account or a substitute for backend verification.
- Real-user records are protected by authenticated API checks and Supabase RLS. Private bill files are not public URLs.
- OCR sends selected uploaded bill pages to the configured AI provider. Review provider data handling before uploading real bills.
- OCR results remain pending review until the user confirms them.
- Appliance estimates must not be presented as directly measured device consumption.

## Project status

The public preview and guided demo are available at the links above. The production release is still gated on completing the real-user and provider checks documented in [the pre-production review](docs/PRE_PRODUCTION_REVIEW.md). Render routing support is configured in the app, but the Render backend service has not yet been deployed or connected.
