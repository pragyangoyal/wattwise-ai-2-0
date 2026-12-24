# Registered email and recovery change proposal

**Applied after explicit user approval:** remote migration `20261025175257_sync_registered_profile_email`, 25 October 2026. Verified all 4 profiles have canonical Auth email, zero mismatches, both sync triggers enabled and existing access restrictions preserved. The proposal below records the reviewed scope before application. Local SQL source retains its CLI-generated timestamp; the hosted MCP migration history uses the application timestamp.

Target: **WattWise AI 2.0**, Supabase `saltnmsixbyjlgzkznrd` only.

Read-only inspection found 4 Auth accounts with registered emails and 4 profile rows. `public.profiles` currently has `id`, `display_name`, `created_at`, and `updated_at`; it has no email column. Emails are already stored in `auth.users` and visible to administrators in Supabase Authentication → Users. Password recovery uses Supabase Auth, not a profile email lookup.

## Proposed migration — not applied without approval

Source: `supabase/migrations/20261025171719_sync_registered_profile_email.sql`.

1. Add nullable `public.profiles.email` for convenient administrator Table Editor visibility and owner-only profile display.
2. Populate the column from each account's canonical `auth.users.email`. Preserve all account IDs, passwords, names, properties, appliances, bills and other records.
3. Keep future profile rows and confirmed Auth email changes synchronized through narrowly scoped private triggers.
4. Prevent direct profile edits from forging the registered email: the private profile trigger always takes the canonical value from Auth.
5. Keep existing owner RLS and anonymous-access restrictions. Do not create a public email directory, new user listing API, email index or duplicate authentication system.
6. Keep helper functions in the private schema with fixed search paths and no public/client execution grants.

The profile mirror is a display convenience. Auth remains authoritative for identity, confirmation and password recovery. No email values are written to logs or reports. The existing profile `updated_at` trigger may update timestamps during backfill, as expected for a profile update.

## Recovery application changes

Add a dedicated new-password page with confirmation, clear expired/missing-link handling, registered-email display for the signed-in user, and a successful completion state. Preserve Supabase's recovery verification and session checks. Test using disposable accounts and generated recovery links; that proves token/password behavior, not delivery to a personal inbox.

Deployment will be a **preview**, not production. Making it public requires disabling the existing Vercel Authentication protection for this project's previews; that affects all previews for the project, while Supabase authentication and RLS remain enforced. No such setting is changed before approval. Actual email redirect/template changes, if required, will be proposed separately after the preview URL is known.
