# Recruiter Demo availability

Share this public, login-free demonstration link:

https://wattwise-ai-2-0-git-main-techz5.vercel.app/dashboard?demo=1&tour=hackathon

It follows the latest successful `main` preview deployment in the existing Techz WattWise project. It opens the filled synthetic walkthrough directly. Normal login/signup routes remain present; the application was not converted into a demo-only application.

## What was verified

On 24 December 2026, a fresh anonymous browser opened the current public preview while requests to Supabase, Gemini/OpenAI and the application's `/api/*` endpoints were blocked for that test context.

- All 12 workspace pages returned HTTP 200: dashboard, appliances, catalogue, bills, analysis, simulator, recommendations, forecasting, replacement, properties, assistant and settings.
- No backend API request was attempted.
- Changing modeled AC usage from six to four hours showed approximately 56.4 kWh modeled saving for the demo period.
- A scenario saved to the visitor's browser storage survived a page reload.
- The full deployed Demo regression also passed 22 checks, with one inapplicable configuration test skipped, after the dependency security updates.

Evidence: ignored local `output/deployment/recruiter-demo-independence.json` and `public-review-final-demo.json`.

Each visitor's synthetic workspace is stored in their browser session. These checks cover a fresh anonymous visitor; they are not an uptime guarantee or evidence of successful real OCR/email delivery. Demo assistant actions and modeled calculations are local; real OCR and Gemini generation have separate configuration requirements.

## Database inactivity

The real database is PostgreSQL hosted by Supabase. Supabase's [Free-project pausing policy](https://supabase.com/docs/guides/platform/free-project-pausing) allows pausing after a week of insufficient database activity. Paid plans avoid inactivity pausing. Free-plan activity thresholds are not a guaranteed always-on service.

Demo sample data and calculations do not require the database, so a paused database does not remove that browser-local demonstration. Real-user registration, login, stored properties and private bills require a running Supabase project. No database migration, security-policy relaxation, hidden keepalive schedule or paid upgrade was introduced.

## Vercel retention

The WattWise project is on the Techz Hobby plan. Its inspected settings retain pre-production deployments for 30 days, which was the longest option offered; shorter options were two weeks, one week and one day. No retention setting was reduced.

Under Vercel's current [deployment-retention exceptions](https://vercel.com/docs/deployment-retention), Hobby projects retain their three most recent deployments regardless of age; additional alias/branch protections also apply. Older generated deployment links may expire, so use the Git `main` branch link above when sharing future updates. Provider policies, usage limits, account status and outages can still affect service. Permanent or 100% uptime is not promised.

Production remains unchanged until the separate real-user readiness requirements in [the release review](PRE_PRODUCTION_REVIEW.md) are met. No paid service or ongoing monitoring service was enabled.
