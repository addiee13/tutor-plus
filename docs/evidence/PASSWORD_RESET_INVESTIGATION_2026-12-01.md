# Production password recovery — December 1, 2026

Status: the hosted recovery email template was corrected and verified through the new-password screen on `https://tutor-plus.me`. No password was submitted or changed during verification.

## Problem and correction

The user received a recovery email but reported an `otp_expired` error on the homepage. A production browser test also reproduced a related failure: requesting recovery in one browser and opening the email in a second browser consumed the link, then redirected to `/login?notice=link-other-browser` because the second browser lacked the requesting browser's PKCE verifier. The exact cause of the user's original expired link remains uncertain; later recovery requests can supersede earlier links.

The hosted Supabase recovery template used `{{ .ConfirmationURL }}`. The existing repository template, `supabase/templates/recovery.html`, instead points to the application's `/auth/reset-password` callback with `token_hash` and `type=recovery`. That callback already supports server-side token verification.

Updated only hosted `mailer_templates_recovery_content` in TutorPlus project `lpuvrkmpfzoxtweagdcl` to match the existing repository template. The management API returned HTTP 200. A subsequent read confirmed exact agreement with the repository. No application deployment was required.

The first email after the configuration write still used the old template. After allowing for template caching, a newly generated production email contained the corrected application recovery link. Configuration readback alone was not treated as proof of the active email content.

## Verification

An actual Playwright browser run submitted the production reset form, inspected the resulting email through the separate Resend `tutorplus` profile, and opened that exact email link in a fresh browser context.

| Check | Observed result |
| --- | --- |
| Production reset form | Displayed the expected non-enumerating success message |
| Actual email | Resend email `01a23386-290e-7d72-aa2a-ec62091ed04a` reported `delivered` |
| Rendered email link | Used the application recovery callback with a token hash |
| Separate browser | Reached `/update-password` and rendered `Choose a new password.` |
| Reuse of the same link | Redirected to `/login?notice=link-invalid` |
| Test session | Signed out after verification; browser closed |
| Hosted configuration readback | Matched the repository recovery template after verification |

The complete new-password screen was captured and visually inspected:

![Production recovery opened in a separate browser](screenshots/auth/password-recovery-2026-12-01.png)

The final verification stopped before password submission. Provider delivery confirms recipient-server acceptance; it does not prove primary-inbox placement. The test consumed its recovery link, so the user must request a fresh email and use only that newest link.

## Separate findings

Immediate repeat reset requests reproduced the configured 60-second cooldown. This does not establish why the original attempt failed.

Localhost password-reset callback URLs are missing from the hosted redirect allow list. Before the hosted template correction, a localhost-generated recovery email fell back to the production homepage. Localhost recovery was not corrected or reverified in this production change.

No credentials, cookies, reset tokens or full email bodies are included in this record. Unrelated workspace changes were excluded from the password-recovery delivery.
