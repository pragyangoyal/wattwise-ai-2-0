# WattWise — actual email delivery and recovery verification

**26 October 2026, Asia/Calcutta — PASS.** These checks use actual delivered messages, not admin-generated links or intercepted email responses.

Tested preview: https://wattwise-ai-2-0-q0hyx9608-techz5.vercel.app

The user reported completing Supabase redirect and Gmail SMTP settings and explicitly asked the agent to verify actual email delivery and recovery. The connected Gmail account uses a `thapar.edu` Google mailbox. A unique plus-tag address in that controlled inbox was used for a new disposable WattWise account. Existing registered accounts and passwords were not changed. Recipient addresses, passwords and full token links are deliberately omitted from evidence.

## Actual results

| Check | Result | Evidence |
|---|---|---|
| Normal signup requests confirmation mail | **PASS** | Used the existing public Signup UI with a new disposable address and generated test password. Supabase accepted the real signup request. No mail API was mocked. |
| Confirmation message actually delivered | **PASS** | Gmail connector found the message addressed to the exact test alias in the connected inbox. Project metadata matched `saltnmsixbyjlgzkznrd`; its real verification link was extracted from the MIME body without printing it. |
| Confirmation link reaches the intended app | **PASS** | Followed the actual email link in the same browser context that requested signup. It reached the preview's onboarding page; hosted Auth reported email confirmed. |
| Logout before recovery | **PASS** | Existing Settings → Sign out returned to the landing page. |
| Recovery mail request | **PASS** | Used the existing Forgot Password UI for this disposable account. Supabase accepted the actual recovery request. |
| Recovery message actually delivered | **PASS** | A distinct new message for the same test alias was retrieved through Gmail; expected project and recovery-link type were validated. |
| Recovery link and reset form | **PASS** | The actual inbox link reached `/reset-password` on the preview in the initiating browser; registered email matched the test account. |
| Password update | **PASS** | Submitted a fresh generated test password and its matching confirmation; application displayed success. |
| Old password rejected | **PASS** | Hosted password sign-in with the disposable account's old password failed. |
| New password accepted | **PASS** | Hosted password sign-in with the new password created a real session; that verification session was signed out. |
| Disposable-account cleanup | **PASS** | Admin cleanup first checked the created user ID/email matched the disposable test account, then removed it and verified the user no longer existed. |

## Scope and limits

- Confirms actual delivery to **one connected Google mailbox**, correct effective redirects for both flows, and password recovery behavior on the existing preview.
- The same requesting browser was used for PKCE links. Phone/other-browser link handling was not tested; cross-device support is not implied.
- SMTP credentials and the Google account's real password were not read, copied or changed by the agent. Only disposable WattWise passwords were generated and changed.
- Test links/passwords stayed in memory and a terminal input channel with echo disabled. Browser traces/screenshots were not recorded. Gmail messages were not deleted or relabeled.
- Two expected verification messages were read using an exact recipient filter. Unrelated inbox messages were not inspected.
- Receiving these messages proves this test path, not universal deliverability to every recipient/domain or sustained throughput. Gmail SMTP's transactional-email warning and provider sending limits still apply. A dedicated transactional sender remains appropriate for a wider public launch.
- No UI/navigation, calculation, feature, schema, hosted setting, production deployment or preview deployment was changed in this task. The user's mistaken earlier navigation request was not implemented.

## Verification tooling

`scripts/test-email-delivery.mjs` requests genuine signup/recovery mail through the UI and accepts only verification links for the expected Supabase project, link type and preview origin. It uses a unique tagged disposable recipient and removes only the created account. The controller never prints recipient addresses, passwords or verification tokens.

The first controller attempt had a closed input pipe and stopped before creating any user. It was replaced with an interactive no-echo channel. MIME links were decoded from quoted-printable mail in memory before use. These setup issues are not counted as failed application email delivery.

Machine-readable result: [actual-email-delivery.json](../output/deployment/actual-email-delivery.json).

This actual-inbox result supersedes the earlier readiness report's **NOT VERIFIED** email-delivery items and its unresolved effective redirect/SMTP blockers for the tested preview flow. Other audit limitations remain scoped as previously documented.
