# Real User Mode — proposed hosted Auth correction

Target: WattWise AI 2.0, Supabase `saltnmsixbyjlgzkznrd` only. Prepared 26 October 2026 (Asia/Calcutta), after read-only inspection. **Not applied without explicit approval.**

Observed: Site URL `http://localhost:3000`; redirect allowlist empty. The app requests signup callback `/auth/callback?next=/onboarding` and recovery `/reset-password` on the requesting browser's origin. The current preview is publicly accessible.

Proposed Site URL: `https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app` (current approved public preview).

Proposed allowlist, restricted to the current preview and local development (no wildcard Vercel/team domains):

1. `https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app/auth/callback?next=/onboarding`
2. `https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app/auth/callback`
3. `https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app/reset-password`
4. `http://localhost:3000/auth/callback?next=/onboarding`
5. `http://localhost:3000/auth/callback`
6. `http://localhost:3000/reset-password`
7. `http://127.0.0.1:3000/auth/callback?next=/onboarding`
8. `http://127.0.0.1:3000/auth/callback`
9. `http://127.0.0.1:3000/reset-password`

These are **shared project Auth settings**. The fallback destination for unmatched/omitted redirects changes from localhost to this preview; this can affect email flows initiated from other WattWise domains, including the unchanged production application. No production deployment is performed. Before any future production release, review the stable production domain and replace the preview fallback intentionally. No unrelated domain is added.

No change to email confirmation requirements, user credentials, JWT settings, RLS, database schema, storage access, account data or billing. No SMTP credentials/template are changed by this proposal. This fixes redirect acceptance but does not establish actual inbox delivery.

Separate remaining requirement: configure an approved SMTP sender if arbitrary public user emails must be delivered. The current default Supabase service restricts delivery to project-team addresses. An actual consenting inbox owner must confirm reception/click-through; generated-link tests are not mail-delivery tests. No key/password should be pasted into chat.
