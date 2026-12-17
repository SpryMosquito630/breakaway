# Onboarding player accounts

Source prepared December 13, 2026. The initial route is plan reveal → required verified sign-in for players aged 13 or older → existing final safety/AI acknowledgements. Under-13 players retain the private local route because public player accounts remain unavailable to them. Replaying setup does not introduce a new account requirement. No draft is committed by opening sign-in, requesting a code, cancelling provider sign-in or navigating Back. Final consent handlers recheck the current verified account before saving.

Email uses the existing Supabase in-app OTP flow and session storage. See [email delivery setup](free-auth-email-setup.md). The current source was checked using synthetic responses; no real emails, new accounts or owner sessions were used by its tests.

## Provider activation

Initial read-only public Auth settings and dashboard inspection on December 13 showed `google: false`, `apple: false`, `email: true`, with signup enabled for project `vrlbvqeockemumnwjsuz`. Provider-dashboard saves are separate from this source change. Source readiness and synthetic tests do not establish that a provider is enabled or that real device sign-in works. Disabled providers report their unavailable configuration and leave email usable.

After explicit owner approval on December 13, native Apple sign-in was activated. The existing Apple Developer App ID was saved with Sign in with Apple enabled as a primary App ID; reopening it showed the capability checked and no pending changes. Supabase's Apple provider was saved with only `com.sprymosquito630.breakaway` in Client IDs and no OAuth secret. Google was subsequently configured as recorded below, with its secret saved directly by the owner in Supabase. The final Supabase provider-list readback showed **Google ENABLED, Apple ENABLED and Email ENABLED**, with anonymous sign-ins disabled and email confirmation required. No installed Google or Apple sign-in roundtrip has been tested.

An earlier EAS preflight was cancelled at Apple two-factor verification when the owner paused builds, before any remote build ID was issued. Remote build number **14** was reserved and was not reset. The owner subsequently gave fresh authorization for **one `auth-validation` iOS build and its exact TestFlight upload**. This authorizes the required Apple-capable provisioning refresh, but no automatic build retries, new testers, automatic TestFlight group setup, public App Review or release. The profile preserves the production environment and disabled analysis/Coach/developer flags while using a medium worker. The initial remote job for 1.1.0 (16), `441cfd2f-8b1d-4673-925f-1bab38017212`, was cancelled while queued after current App Store Connect API evidence confirmed 1.1.0 (13) was already released and that upload train was closed. No binary or submission was produced; iOS free usage remained 1/15 and estimated charges $0. The version was corrected to **1.1.1**, and the owner explicitly authorized one replacement build and its exact TestFlight upload. Replacement job **1.1.1 (17)** is [`3f761ca1-df8a-439e-ad43-138d7fe1acd2`](https://expo.dev/accounts/sprymosquito630/projects/breakaway/builds/3f761ca1-df8a-439e-ad43-138d7fe1acd2); its native archive and exact TestFlight upload succeeded. Independent App Store Connect readback confirms **VALID** and **READY_FOR_BETA_TESTING**, linked to submission [`d7033b12-509f-40af-94a8-a677c6e715bf`](https://expo.dev/accounts/sprymosquito630/projects/breakaway/submissions/d7033b12-509f-40af-94a8-a677c6e715bf). Root then added **only 1.1.1 (17)** to the existing private internal **Personal testing** group and verified its row as **Testing**, expiring in 90 days. The group remains the same single existing owner tester, now with builds 3, 8 and 17; no tester, invitation, new group or external access was added. App Store Connect build ID is `1585b6fe-0332-4088-82de-ae9caca0b3d0`; the existing group ID is `e6ae01a2-a4bd-4e61-aaa4-3fcaaa472165`. See the [sanitized verification receipt](research/onboarding-auth-testflight-2026-12-13.json). No further automatic retry is authorized.

### Apple: native iPhone ID-token flow

The iPhone client now uses native `expo-apple-authentication` rather than Apple's browser OAuth flow. Native-only Apple setup requires **no Services ID, signing `.p8` key, generated OAuth secret or secret rotation**. Configure:

1. On Apple Developer, enable **Sign in with Apple** on the existing App ID `com.sprymosquito630.breakaway` in team `23C48WC9WF`, with the primary App ID configuration. Leave the server-to-server notification endpoint blank for Supabase.
2. In Supabase Authentication → Sign In / Providers → Apple, enable Apple and set **Client IDs** to exactly `com.sprymosquito630.breakaway`. Leave the OAuth secret empty. Keep nonce checks enabled and the existing requirements for email and nonanonymous accounts intact. Native App IDs are accepted ID-token audiences. Do not add Expo Go's `host.exp.Exponent` audience or unrelated bundle IDs.
3. The verified **1.1.1 (17)** native artifact contains `expo-apple-authentication` **58.0.3**, its config plugin and `ios.usesAppleSignIn: true`. The actual signed app and embedded provisioning profile both contain `com.apple.developer.applesignin = ["Default"]`; the `breakaway` URL scheme, bundle identifier, team and deep strict code signature also passed inspection. The plugin supplies mixed localizations for Apple's system button.
4. Device sign-in, cancellation and relaunch checks remain unverified. The implementation tests used synthetic responses; the native build and TestFlight upload were separate, later owner-authorized release actions.

[Supabase native Expo Apple configuration](https://supabase.com/docs/guides/auth/social-sign-in/auth-apple#using-native-sign-in-with-apple-in-expo), [Expo Apple Authentication configuration](https://docs.expo.dev/versions/latest/sdk/apple-authentication/).

Apple's system **Continue with Apple** button is used only after installed-iPhone availability succeeds. It uses white in dark appearance and white with outline in light appearance, native localization and a 48-point minimum height. While busy, pointer input and the callback are both guarded. The previous custom row remains the truthful fallback on unsupported platforms; it explains the installed-iPhone requirement when selected. Only the email scope is requested; the existing onboarding name question remains the source of the player's chosen name.

Every Apple attempt uses independent 256-bit lowercase-hex raw nonce and state. Apple receives the SHA-256 hex nonce and state; the returned state must match. The identity token and **raw** nonce are sent to `/auth/v1/token?grant_type=id_token` with provider `apple`. Supabase verifies Apple's signature, issuer, allowed audience, expiry and nonce. The app then checks `/auth/v1/user` and accepts only the matching, confirmed, nonanonymous user with an email; Apple private-relay email remains valid. Neither Apple's identity token nor the raw nonce is saved as a session.

The native Apple sheet has no programmatic cancellation API. Back, sign-out, age-scope release and unmount invalidate the attempt so its late result cannot exchange a token or save a session. An additional revision check after native availability resolves prevents opening a stale sheet.

### Google: installed-app browser PKCE flow

Completed Google configuration on December 13:

- Google Cloud project: `breakaway-login-20261213`.
- OAuth client type: **Web application**, named **Breakaway iPhone Sign-in**.
- Public client ID: `376765726247-a9bgvkeo375ubuhnnrpk0uqta7n00382.apps.googleusercontent.com`.
- Identity scopes only: `openid`, `https://www.googleapis.com/auth/userinfo.email` and `https://www.googleapis.com/auth/userinfo.profile`. No sensitive or restricted scopes were configured.
- Google authorized redirect URI: `https://vrlbvqeockemumnwjsuz.supabase.co/auth/v1/callback`.
- Supabase allowed app redirect: `breakaway://auth/callback?**`. The client appends an unpredictable `breakaway_state` and validates the exact scheme/host/path and single matching state.
- The owner saved the client secret directly in Supabase, and the provider-list readback confirmed Google **ENABLED**. The secret is not recorded in this repository.

The Google OAuth application remains in **Testing**. Google's identity-only exception for `openid`, email and profile permits sign-in without a test-user allowlist for this scope set; publishing is not required for the current test configuration. This does not claim a published or verified Google application. [Google Testing exceptions](https://support.google.com/cloud/answer/15549945), [Google production readiness](https://developers.google.com/identity/protocols/oauth2/production-readiness/overview).

The client ID is configured on Supabase; it is not baked into the native app. Provider activation required no further app-code changes. The verified 1.1.1 (17) native artifact contains this client; Google sign-in on an installed device still needs a real roundtrip check. The specific TestFlight authorization above superseded the earlier pause; any further build needs fresh permission. [Supabase Google setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [Supabase deep linking](https://supabase.com/docs/guides/auth/native-mobile-deep-linking).

Google reads public `/auth/v1/settings` before opening a provider, generates a random PKCE verifier and SHA-256 challenge, exchanges only the returned authorization code and verifies `/auth/v1/user` before accepting the session. Fragment tokens, wrong/duplicate state, wrong callback destination and duplicate codes are rejected.

The Google client secret belongs only in Google/Supabase provider configuration, never in `EXPO_PUBLIC_*`, app code, documentation or screenshots. The client uses the existing public project key only. Native Apple does not need a Google credential or Apple's OAuth secret.

## Platform and persistence boundaries

Provider sign-in is prepared for installed native builds only. **Expo Go and web provider sign-in remain explicitly unsupported**; email continues to work there. Apple native sign-in is restricted to iOS. Web OAuth is not implemented, and Android Apple OAuth is not configured by this native-only change.

Both providers use the existing account's secure storage, revision and acceptance boundaries. A consumed proof whose final persistence write fails keeps the accepted live session and reports the persistence issue on final consent. Cancelled tentative writes restore prior legitimate auth instead of allowing a late candidate account to hydrate.

## Verified native artifact

The signed IPA is 58,697,892 bytes with SHA-256 `99f073f67d2be4f99d3cabc38d62324493dbd64b214b4be0cd0c0ec786724a35`. It identifies `com.sprymosquito630.breakaway`, version **1.1.1**, build **17**, and team `23C48WC9WF`. Its signed Apple Sign-In entitlement matches the embedded active provisioning profile, and deep strict signature verification passed. The existing distribution certificate and provisioning profile `Q2U37W8S43` were reused; no certificate or profile was deleted or revoked. EAS capability sync disabled App Attest to match the deliberately disabled hosted-analysis configuration; this auth-only artifact has no signed App Attest entitlement. This build does not enable hosted analysis or remote Coach.
