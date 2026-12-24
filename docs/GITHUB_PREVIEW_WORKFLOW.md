# GitHub preview workflow

Repository: https://github.com/pragyangoyal/wattwise-ai-2-0

Existing Vercel project: `techz5/wattwise-ai-2-0`.

- Push normal updates to `main`. Vercel Preview branch tracking is enabled for all branches not assigned to another environment.
- Vercel's Production branch is `production`. Do not push or merge into that branch, promote a deployment, or use `--prod` without Pragyan's explicit production approval.
- Connecting GitHub initially started a production build from `main`; that build (`FXVg4QRupzRnGoVfaM2P8239JRqG`) was canceled before changing the branch configuration.
- The `production` branch was created from the existing project commit to allow Vercel to validate the separate branch setting. Creating it did not change application files.
- Use only the `pragyangoyal` GitHub account for this project. The repository-local Git author and committer are Pragyan Goyal, with GitHub privacy email `288839215+pragyangoyal@users.noreply.github.com`.
- Keep `.env.local`, provider keys, service-role credentials, local deployment artifacts, and build output out of Git. Configure deployment secrets in Vercel settings.
- Generated preview URLs can change. Supabase Auth redirect allowlists must cover the intended preview origin before testing email links on a new origin; hosted Auth configuration changes require approval.

Application functionality and Supabase schema are unchanged by this integration.
