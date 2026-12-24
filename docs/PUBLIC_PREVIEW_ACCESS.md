# Public WattWise preview access

**Latest tested preview:** https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app. See [current Real User Mode readiness evidence](REAL_USER_READINESS_2026-10-26.md) for live AI, account deletion, protected APIs and remaining email setup gates. The earlier preview checks below remain historical evidence; production is unchanged.

## Recheck — 26 October 2026 (Asia/Calcutta)

After the user reported an external authentication redirect, the exact URL `https://wattwise-ai-2-0-fcy6t2pjm-techz5.vercel.app/dashboard?demo=1` was checked again. Project metadata reports Vercel Authentication, password protection and IP restrictions disabled. No additional settings mutation was necessary.

A brand-new Chromium context started with **zero cookies**, no saved storage state and no bypass headers. The demo returned **200**, stayed on the exact preview hostname, and rendered the dashboard and Demo workspace label. The login screen also rendered. Anonymous property/account API checks returned **401**. Read-only Supabase checks confirm 20 RLS-enabled application tables and private bill storage. Production still resolves to the original deployment; no production release occurred.

Evidence: `output/deployment/public-preview-recheck.json` and `output/public-preview-unauthenticated.png`. The reported external redirect was not reproduced in this fresh session. Use the exact application link above; a previously opened Vercel authentication page can remain in an old tab. Email redirect/SMTP limitations described below are separate and unchanged.

The user explicitly approved disabling Vercel Authentication for WattWise preview deployments. Only the existing WattWise project `prj_2zfTNmD7zHNM4J4VY4sTUkNNGFfw`, Techz team `team_DeAFtSNsFVWEZYzuVgqHAMHk`, was updated: `ssoProtection` is now disabled. This makes the project's previews publicly reachable. No production deployment was created or promoted.

## Verified URL

https://wattwise-ai-2-0-fcy6t2pjm-techz5.vercel.app

Existing READY preview deployment: `dpl_8nkJog2kuUgTX7am5x5dxA2M5mCU`.

Fresh HTTP requests without cookies, Vercel credentials or bypass headers:

| Path | Result |
|---|---|
| `/dashboard?demo=1` | 200 |
| `/login` | 200 |
| `/signup` | 200 |
| `/reset-password?error=access_denied` | 200 |
| `/api/properties` | 401, `Please sign in.` |
| `/api/account` | 401, `Please sign in.` |

Read-only Supabase verification confirms 20/20 application tables still have RLS enabled, the bills bucket is private and anonymous profile SELECT is denied. The existing production URL still resolves to `dpl_7iwgQ8VmwKKSv4zypDtSWbpbXfBA`. No app Auth, database policy, storage policy, secret or Auth redirect setting was changed.

## Access instructions and known limits

- Demo: `/dashboard?demo=1`, no signup, app login or Vercel membership required. Each browser session has independent synthetic data. The repeatable fixture is `/dashboard?demo=1&tour=hackathon`.
- Real users: `/login` for an existing confirmed account, `/signup` for registration. App login remains required for private records.
- **Email delivery/redirect limitation remains:** Supabase Site URL was observed as localhost with an empty redirect allowlist; default SMTP restricts delivery to project-team addresses. Public preview access does not fix either setting. New friend signup confirmation and mailbox password recovery must not be advertised as fully working until approved Auth/SMTP configuration and actual inbox verification are completed.
- Browser Auth tests use disposable, admin-confirmed accounts and generated recovery tokens; they do not send mail. Synthetic demo actions are local to browser session storage. No live Gemini generation is part of the access verification.

## Deployed browser results

Fresh Chromium contexts with no Vercel credentials/bypass headers tested the public preview:

1. Independent demo visitors do not share saved appliance mutations — **passed**.
2. Filled hackathon walkthrough, synthetic bill preview and calculated AC savings — **passed**.
3. Hosted recovery token changes only a disposable account's password, old password fails/new password works, and used token is rejected — **passed**. No email was sent.
4. Hosted real-user login/onboarding, assistant cancellation/confirmation, appliance and target-plan persistence, reload/new-context session restoration and foreign-user API denial — **passed on targeted rerun**.

The initial four-test run had **3 passed / 1 failed**: the real-user test's default 5-second assertion expired while its confirmed assistant request was still processing. Error context showed the busy state; scoped Vercel runtime diagnostics found no runtime errors in the selected window. Only the verification configuration was changed to wait up to 20 seconds for assertions, then that single journey passed in approximately 1.4 minutes. No application source was changed to make the test pass. Treat this as observed cloud latency and an initial timeout, not an originally clean four-test run.

Evidence files: `output/deployment/public-preview-tests-initial.json` and `output/deployment/public-preview-real-user-rerun.json`. Only disposable accounts and their generated data were created and cleaned up; password-bearing screenshots/traces were disabled. These tests verify real hosted Auth/data operations on the preview, but do not verify Gmail delivery, public registration email confirmation or real Gemini generation.
