# WattWise AI 2.0 production deployment — 2026-10-25

Public URL: https://wattwise-ai-2-0.vercel.app

Alternate production alias: https://wattwise-ai-2-0-techz5.vercel.app

Ready demo: https://wattwise-ai-2-0.vercel.app/dashboard?demo=1&tour=hackathon

Existing guide: https://wattwise-ai-2-0.vercel.app/demo/walkthrough.html

## Release identity

- Team: Techz (`techz5`), `team_DeAFtSNsFVWEZYzuVgqHAMHk`.
- Project: `wattwise-ai-2-0`, `prj_2zfTNmD7zHNM4J4VY4sTUkNNGFfw`.
- Production deployment: `dpl_7iwgQ8VmwKKSv4zypDtSWbpbXfBA`, state **READY**, no alias error.
- The team listing returned no existing projects. The user explicitly approved creating this project and deploying the existing application.
- Exactly 47 existing source/config/public-asset files were uploaded. Environment files, node_modules, local build outputs, caches, tests, backup documents and output artifacts were excluded.
- Source fingerprint: `8fa3118e2cfc64ed574822367ff5b29ebcc90cd430bfbde36a4e185f8cf5f3a9`. Final hash comparison showed no application-file changes since the approved snapshot.

## Build and verification

- Local production compilation and TypeScript check passed.
- Vercel installed the existing lockfile with `npm ci`, built with the existing `npm run build`, and reported successful deployment. Next.js 16.4.3; project Node.js 24.x.
- HTTP checks returned 200 for homepage, login, signup, 13 existing demo workspace screens, walkthrough guide, sample PDF and recorded demo asset (19 page/asset checks).
- Private `/api/properties` and `/api/account` returned 401 without a session.
- Chromium verification against the public deployment passed the existing `hackathon walkthrough` test: loaded sample household, previewed sample bill, reviewed/saved synthetic bill values locally, verified 247.2 versus 280 kWh, simulated AC 6→4 hours/day with 56.4 kWh/~INR 423 savings, visited forecasting and exported the report. This was browser-local synthetic data, not production database mutation or hosted account verification.

## Configuration and changes

- Production public Supabase URL and existing publishable key configured under the application's existing variable names. No key values were displayed or committed.
- `NEXT_PUBLIC_SITE_URL` set to the canonical production domain. The current app's Auth flow uses browser origin; it does not read this variable, so this saved setting does not require an app-code change.
- Vercel Authentication protection set to preview deployments; production is publicly reachable for the requested evaluation. Personal WattWise data still requires application login and RLS authorization.
- **No application code, features, UI, dependency versions, database schema or user data changed.** Only new Vercel project/environment/access configuration and local deployment verification records/artifacts were created. No unrelated project was modified.
- No paid add-on, custom domain purchase or plan upgrade was requested or performed.

## Known limits

- Real OCR/LLM features remain unavailable without the server `OPENAI_API_KEY` and approved provider usage. The demo clearly uses synthetic data and manual bill review.
- Account deletion/admin-created hosted test users remain unavailable without `SUPABASE_SERVICE_ROLE_KEY`.
- Supabase connectivity was verified through Auth health HTTP 200, public catalogue reads (40 entries) and anonymous personal-data denial. Hosted signed-in CRUD, user isolation and email delivery were not newly verified by this deployment check.
- Production email confirmation/recovery redirect configuration remains unverified. The connected Supabase tools do not expose Auth URL configuration. Review https://supabase.com/dashboard/project/saltnmsixbyjlgzkznrd/auth/url-configuration and use Site URL `https://wattwise-ai-2-0.vercel.app`, with the matching `/auth/callback` signup/recovery URLs allowed (including `?next=/onboarding` and `?next=/settings` used by this app). No Auth settings were modified during this deployment. Setting a Vercel environment variable alone does not update Supabase's redirect allowlist.

Demo and public landing pages do not require login. Real personal workspaces require a Supabase account/login. Use the canonical public URL for sharing, not localhost or a temporary deployment URL.
