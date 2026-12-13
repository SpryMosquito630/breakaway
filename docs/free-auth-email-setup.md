# Free public account email for Breakaway

Updated December 3, 2026 local time (December 4 UTC). Supabase Free project: `vrlbvqeockemumnwjsuz`. Brevo Free and custom SMTP are now configured. Provider delivery logs confirm the authorized signup and recovery messages were delivered to the receiving mail system; actual web signup-code verification and sign-out passed. Inbox placement, password login and the recovery password-save step remain unverified. See [sanitized live verification](research/social-email-verification-2026-12-03.json).

## Selected provider: Brevo Free

Brevo documents a $0/month Free plan with 300 sends per day, including transactional email, no credit card requirement and no time limit. The daily allowance is shared across uses; remain on Free and do not buy credits or enable a paid upgrade. [Official plan pricing and card requirements](https://help.brevo.com/hc/en-us/articles/208589409-About-Brevo-s-pricing-plans), [Free-plan limits](https://help.brevo.com/hc/en-us/articles/208580669-FAQs-What-are-the-limits-of-the-Free-plan).

A separately purchased domain is not the only initial path: Brevo explicitly documents rewriting a free-mail transactional sender such as `mycompany@gmail.com` to a provider-managed address such as `mycompany@5000001.t-sender-sib.com`. This is described as a temporary delivery fallback and recommends eventual domain authentication. It does **not** guarantee inbox placement or indefinite availability. A GitHub Pages subdomain is a website URL, not an email domain owned by this account. Do not attempt to authenticate `github.io`. [Official transactional replacement example and limitations](https://help.brevo.com/hc/en-us/articles/14925263522578-Comply-with-Gmail-Yahoo-and-Microsoft-s-requirements-for-email-senders).

The owner must choose an inbox they control for sender verification. Use a dedicated app inbox if available. Do not publish a personal inbox or assume it is hidden: even a rewritten sender may retain the original local part, and the Reply-To/header behavior must be checked on a real authorized message before claiming privacy. Public From name: **Breakaway**. A provider SMTP login ending in `@smtp-brevo.com` is an authentication identifier, not an authorized From address.

Brevo requires verification of the sender with an emailed code and may require a separate support activation for a new transactional platform. Registering a free account alone does not establish permission to send. [Create and verify a sender](https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email), [transactional activation and SMTP troubleshooting](https://help.brevo.com/hc/en-us/articles/115000188150-Troubleshooting-Issues-with-Brevo-SMTP).

## Applied SMTP settings

| Supabase Authentication → Emails → SMTP Settings | Value |
| --- | --- |
| Enable custom SMTP | Saved by the owner; hidden stored-password helper confirmed |
| Sender email | Exact owner-chosen, verified Brevo sender inbox |
| Sender name | Breakaway |
| Host | `smtp-relay.brevo.com` |
| Port | `587` |
| Username | Exact **SMTP Login** shown in Brevo Settings → SMTP & API |
| Password | Dedicated **SMTP key** created for Breakaway/Supabase |
| Minimum interval per user | Keep the existing/default 60 seconds initially |

The SMTP login can differ from the account email. The SMTP key is not the Brevo API key or account password. Enter it only in Supabase's server-side SMTP configuration; never in `EXPO_PUBLIC_*`, app code, repository files, screenshots or chat. [Official Brevo SMTP settings](https://help.brevo.com/hc/en-us/articles/7924908994450-Send-transactional-emails-using-Brevo-SMTP).

Supabase supplies the recipients and authentication message body to the configured mail service. This enables delivery outside the project's organization. Default Supabase SMTP is insufficient for public accounts. [Supabase custom SMTP requirements](https://supabase.com/docs/guides/auth/auth-smtp).

## Templates saved in Supabase

After custom SMTP was saved, the signup and recovery subjects and HTML bodies below were saved in Supabase. On December 12, 2026, the Magic link or OTP template was also changed from a sign-in link to an in-app code for the email-first flow. The app uses email codes entered inside Breakaway, so the literal `{{ .Token }}` field is required.

| Supabase email template | Subject | HTML file |
| --- | --- | --- |
| Confirm signup | Your Breakaway verification code | `supabase/templates/confirm-signup.html` |
| Magic link or OTP | Your Breakaway sign-in code | `supabase/templates/signin-code.html` |
| Reset password | Reset your Breakaway password | `supabase/templates/reset-password.html` |

Email-first sign-in starts with `/otp` and permits account creation, then verifies with `type: email`. Resending a signup confirmation through `/resend` does not start that sign-in flow. Both new-user and returning-user templates must contain the code. The December 12 template change was previewed and saved; no test emails or accounts were created by that configuration step. Inbox delivery through the new flow still needs a player-initiated check.

Keep email confirmation enabled. Do not weaken signup verification to bypass the SMTP setup. Do not replace the templates of another application's project.

## Transactional activation request draft

This draft has **not** been submitted. The current account delivered both authorized test messages without a support activation request. Retain this draft only if a future transactional activation issue requires an owner-approved support request.

> Subject: Activate transactional email for Breakaway on Free
>
> Please enable transactional SMTP for my Free account. Breakaway is a football training app. I will use SMTP through Supabase Auth only for email verification and password resets requested by each player. I will not import a marketing list or send unsolicited campaigns. Initial volume will be low and will remain within the Free plan's 300-email daily allowance.
>
> My app currently uses a GitHub Pages support site and I do not own an email domain. I plan to verify an inbox I control as the sender, use the From name Breakaway, and use Brevo's documented managed-domain replacement for a free-mail sender. Please confirm this is allowed for transactional verification/reset email on this Free account, or state the exact additional requirement before activation.
>
> I am not requesting a paid plan, purchased credits or a dedicated IP.

## Live verification and remaining boundary

The owner manually saved the SMTP credential, and the dashboard confirmed a hidden stored password. Public Auth settings returned HTTP 200 with email enabled, automatic confirmation disabled and signup enabled. The authorized signup request at `2026-12-04T03:47:05.824Z` returned HTTP 200 with a bare, unconfirmed user and no session. The recovery request at `2026-12-04T03:48:34.852Z` returned HTTP 200. Refreshed Brevo real-time logs showed **2 Delivered, 0 Bounced**, matching the signup and recovery rows at 19:47 and 19:48 on December 3 in Los Angeles.

The actual web app then completed signup-code verification and displayed blank public-name/username fields. Sign-out succeeded. A recovery code was requested from the app, and refreshed provider logs now show **3 Delivered, 0 Bounced**, with the latest reset at 19:59 local time. The code was obtained from the provider message preview and prefilled in the app; the new-password field is empty and focused, and Save new password remains disabled for the pending human step.

The provider From/Reply-To details show that the managed rewrite retains its local part and Reply-To uses the original inbox; the sender is not anonymous. The one private owner-authorized Auth account is now confirmed. No public profile, public listing or practice events were created. No recipient address, Auth user ID, credential, code or session token is included in the [verification artifact](research/social-email-verification-2026-12-03.json).

Gmail connector access required reauthentication, so the inbox and received-message headers were not inspected. Provider-preview metadata and codes are separate from inbox evidence. Password login, recovery-code verification on Save and an actual password change are still pending; signup-code verification and sign-out passed in the actual web app. This was browser evidence only, not a native Expo Go test. The existing 8086 server was preserved without a restart. Provider `Delivered` status establishes transport delivery to the receiving mail system, not inbox placement or a successful account recovery. Complete those remaining checks using the same authorized owner account before claiming end-to-end account readiness; do not send additional test messages without the owner's authorization.

The live signup response also exposed a raw-response parsing mismatch. Pending signup now accepts a bare GoTrue user as well as a wrapped user; the focused regression suite passed **10/10**, strict focused TypeScript passed and formatting passed. No paid plan, purchased domain, support request or native build was needed for these checks.

## Other candidates checked

SMTP2GO has a continuing Free allowance and individual sender verification, but its current quickstart requires a work/domain-based signup email and excludes Gmail/Outlook/Yahoo signup addresses. That creates an immediate mismatch for a domain-free setup. [SMTP2GO quickstart](https://support.smtp2go.com/hc/en-gb/articles/12747932085145-Quick-Start-Guide).

Mailjet allows individual sender-email verification, but explicitly warns that free-mail senders can have messages rejected entirely. Its guide provides less support for a reliable domain-free authentication-mail setup than Brevo's documented managed replacement. [Mailjet sender verification](https://documentation.mailjet.com/hc/en-us/articles/360042759253-How-to-add-a-sender-address).
