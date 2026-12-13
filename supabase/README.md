# Optional connected features

The application remains fully local when these build variables are absent:

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_YOUR_KEY
```

Only HTTPS and frontend publishable keys are accepted. Never use secret or service-role keys in Expo. Restart the Expo build after configuring variables. Configure email verification in Supabase Auth; signup without a session displays verification instructions. Native sessions use Expo SecureStore; web sessions use the Supabase SDK's browser storage. All cloud actions require a verified server user through `auth.getUser()`.

## Database setup

`schemas/connected.sql` is a declarative desired schema, not an applied migration. No hosted database has been provisioned or modified. Install/configure the Supabase CLI, inspect `supabase --help` and each subcommand's current help, initialize a local stack, and configure `schema_paths` to include this file. Generate a migration from the local declarative schema, review it and apply it locally before a hosted deployment. Run `tests/connected_rls.sql` in a disposable/local database with `ON_ERROR_STOP` and run the Supabase database advisors. Do not use production for these fixture tests. No remote Auth, REST or email flow has been integration tested without a project.

Tables use explicit authenticated grants and RLS, with no anonymous reads. Private helper functions exist in a non-exposed schema with locked search paths and explicit grants to avoid recursive membership/block policies. Keep `app_private` out of Data API exposed schemas. Moderators are assigned by an administrator through `app_private.moderators`, never user metadata. Reports are visible only to their author and these moderators. Administrators must provide an operational moderation workflow before a public launch. Space owners can remove members and shared updates; users can leave spaces, remove friends, block/unblock players and submit reports.

There is no public player search. Friends require a player ID shared out of band. Team/challenge owners can invite only accepted friends (or themselves) using private player IDs; knowing a stranger’s UUID does not grant invitation rights. SQL enforces this independently of client validation. Aliases remain private unless players opt into standings or accept friends. Standings explicitly count **self-reported completed practice sessions**, not verified performance or fraud-resistant scores. A production competition requires server-authoritative evidence and separate abuse/rate controls.

## Backup behavior

Uploads/downloads happen only after explicit user action. Training payloads allowlist profile, plan, custom drills, favorites/playlists, training preferences/readiness, history, benchmarks and assessments. Active practices, replay videos, food photos, routes and other local stores are excluded. Uploads compare the last checked cloud revision and reject concurrent changes. Download confirms replacement, rejects active practice and rejects edits made while the download is pending. Download uses the existing sanitized restore parser including incoming custom drill support. Cloud training can be deleted separately without deleting local training.

Future schema fields are not automatically included in cloud sync: update the explicit allowlist, privacy explanation and tests together. Local team tools and these private cloud spaces are separate unless the user explicitly copies information between them.

## Documentation verified

- https://supabase.com/changelog.md (2026-11-06; CLI v3 breaking change reviewed, CLI not installed here)
- https://supabase.com/docs/guides/auth/quickstarts/react-native
- https://supabase.com/docs/guides/database/postgres/row-level-security

Client tests: `npx tsx --test tests/connected.test.ts`; types: `npm run typecheck`.

Database verification (2026-11-06): schema applied successfully to disposable PostgreSQL 17.11 with auth role/UID stubs. The SQL allow/deny suite passed: own backup writes, denied cross-user backup reads/writes, private aliases/teams/reports, friend acceptance visibility, invitation membership, poll option validation, blocking and anonymous grant denial. This validates PostgreSQL policy behavior, not hosted Supabase Auth/REST configuration. The test container was removed afterward.

## Prepared online Coach guardian declaration

`schemas/coach_consent.sql` and the generated `deploy/coach_consent.sql` are prepared only; they have not been applied to a hosted database. The server now fails closed for account Coach if the consent RPCs are absent, including adult accounts until they register their age band. Keep `app_coach_consent` outside Data API exposed schemas; expose only the four `public.coach_*` RPCs. No service-role key is used by the client or Coach service.

The flow stores an immutable **declared age band** (`under13`, `13to17`, `adult`), never a date of birth. A confirmed teen account can explicitly record a parent/guardian declaration after the on-device hand-the-phone disclosure, with separate questions and saved-training scope. Its actor is `declared_parent_guardian`: this does not independently verify an adult's identity, age, parental relationship, or legal authority, and makes no claim of legal compliance. Under-13 and unknown accounts cannot use online Coach; changing a profile or editable Auth metadata cannot upgrade a registered minor account. Correcting an erroneous declaration requires a separately reviewed administrative process; no client age-upgrade RPC exists.

The declaration creates a new grant ID, replaces earlier permission, expires after 90 days, and can be revoked by the owning account. A maximum of ten declarations in a rolling day limits accidental/automated churn. Status retains the latest grant ID and returns `revoked` after revocation or expiry so stale first-enrollment state cannot silently renew permission. Re-enabling requires a new explicit declaration; status lookups never create grants. These records contain no parent contact information, DOB, names, training contents, or chat text.

Review the generated deployment against `schemas/coach_consent.sql` using `python3 tools/db/render-coach-consent.py --check`. Run `deploy/preflight_coach_consent.sql` read-only against the intended database before applying anything. The prepared transaction accepts a fresh installation or a retry whose function bodies, security modes and search paths exactly match the reviewed version, with both private tables retaining RLS; unrelated or drifted existing functions are rejected. After an explicitly authorized application, run `deploy/verify_coach_consent.sql` and database advisors. Expected installed inventory: `functionsReviewed=true`, `rlsTables=2`, `clientTableGrants=0`, `authenticatedRpcCount=4`, `anonymousRpcCount=0`.

Local verification: `python3 tools/db/test-coach-consent.py` creates and removes an isolated PostgreSQL 17 container with synthetic Auth stubs. It verifies sticky age, declaration validation, scope separation, ownership, replacement/revocation/expiry, rate limits, privilege/RLS restrictions, read-only inventory, two identical deployment retries, and rejected security/RLS drift. It does not validate a hosted Auth/REST deployment or establish legal parental consent. Supabase changelog, database-function and RLS documentation were checked on 2026-12-12; no relevant breaking change was found for these PostgreSQL RPC patterns.

## Short recorded training credit

Recorded practice accepts positive whole seconds from 1 through 21600. The desired source is `schemas/social.sql`; `deploy/short_training_credit.sql` is the dedicated upgrade after the reviewed avatar overlay. It changes only the validated duration constraint and the dispatcher's duration-format/range literals. Existing XP calculation, immutable event IDs, account serialization, authentication, UTC 200 daily XP cap and 1400 weekly league cap remain in effect.

Generate with `python3 tools/db/render-short-training-credit.py` and verify with `--check`. The renderer requires the desired dispatcher to match the checked-in avatar dispatcher except for the two duration literals. Do not regenerate historical weekly/progress/avatar deploy artifacts for this later feature. Run the metadata-only `deploy/preflight_short_training_credit.sql`, review and apply the dedicated transaction, then run `deploy/verify_short_training_credit.sql`. Expected final booleans are all true; the installed dispatcher MD5 is `c8b66c643e11a5829096766f328f0270`. The guard accepts only the reviewed latest avatar body or that installed body and rejects unknown function, duration-constraint or private-access drift.

`python3 tools/db/test-short-training-credit.py` uses and removes an isolated PostgreSQL 17 container with synthetic Auth stubs. It applies the avatar overlay before the new overlay, exercises repeat application, positive short durations and invalid inputs, full-batch rollback, immutable dedupe/conflicts, daily and league caps, concurrency, existing social/avatar/progress/rating/league SQL fixtures, unchanged owner/ACL/RLS/schema/helper/security metadata, and atomic drift rejection. No hosted records or credentials are used.

For SQL editors without file import, the same renderer produces `deploy/short_training_credit_compact.sql`. It retains the full transaction, locks and guards, reads only the exact reviewed dispatcher's catalog definition, checks each old literal occurs once, replaces the two duration literals, and verifies the exact installed body hash before committing. An already-installed body skips replacement. Run `python3 tools/db/test-short-training-credit.py --artifact compact` to exercise that companion; the harness also proves its final function definition and catalog metadata match the full artifact from both old and installed states, and that a forced post-patch hash failure rolls back the constraint and dispatcher together.

Hosted activation (2026-12-13): applied the reviewed compact transaction to Breakaway (`vrlbvqeockemumnwjsuz`), SHA-256 `7fc53e5e6bc9eb4486da911ca4b2b9b9c0634fe06d4dfb4e36fd9c15939aae46`. Metadata-only postflight returned dispatcher MD5 `c8b66c643e11a5829096766f328f0270` and all seven checks true: dispatcher installed/reviewed, duration constraint installed/reviewed, private storage/RLS, private helpers, and reviewed access. No hosted player records were read or synthetic events submitted. Both disposable full and compact SQL suites passed; the combined client suite passed 1,222 tests and the canonical TypeScript check.


## Prepared starting-rating publication overlay

`schemas/player_progress.sql` now accepts a uniform starting baseline of 20, 30, 40 or 50 for untested card attributes. Measured values remain integers from 0 through 100. The client decoder enforces the same contract.

Keep `deploy/player_progress.sql` as the reviewed historical bootstrap. Generate the later function-only overlay with `python3 tools/db/render-player-rating-baselines.py`; review `deploy/preflight_player_rating_baselines.sql`, `deploy/player_rating_baselines.sql`, and `deploy/verify_player_rating_baselines.sql`. Apply after the bootstrap and before the separate avatar upgrade. This overlay replaces only `publish_progress`; it changes no dispatcher, table, owner, grants, RLS or player records. The renderer and read-only metadata checks do not connect to a database.

`python3 tools/db/test-player-rating-baselines.py` verifies the upgrade and strict contract using a disposable PostgreSQL 17 container and synthetic fixtures. `python3 tools/db/test-player-progress.py` also exercises the historical bootstrap followed by the baseline overlay. No hosted data is used by either test. See [public player progress](../docs/social/public-player-progress.md) for the disclosure and lifecycle.

## Position and focus starting stats

The later desired state in `schemas/player_progress.sql` supports an optional six-value `playerCard.startingStats` distribution. Its integer average must be exactly 20, 30, 40 or 50, and each value must stay within 18 of that average. Untested displayed skills must match the frozen distribution; measured skills, including zero, keep their actual values. Older cards without the optional vector retain the uniform-baseline contract.

Onboarding freezes the distribution from playing level, position and explicitly selected improvement areas. Defenders favour defending/physical, forwards shooting/dribbling, and midfielders passing/pace/dribbling. The selected priority lowers its starting skill relative to the neutral role. Saved setups with sufficient onboarding evidence backfill once locally; subsequent setup replays and preference changes preserve the frozen vector. Legacy saves without that evidence retain their baseline. Backup, connected sync and public publication carry the numeric vector without adding private onboarding answers to those projections. These are game starting ratings, never assessment results or competitive XP.

Generate the dedicated function-only upgrade with `python3 tools/db/render-player-rating-distribution.py` and check it with `--check`. Apply `deploy/player_rating_distribution.sql` after the reviewed uniform-baseline publication function, using the matching preflight/verify metadata queries. Do not rerun older bootstrap or baseline overlays afterward. The dedicated upgrade preserves owner, ACL, invoker security, empty search path and RLS; it changes no records, dispatcher, tables or grants.

Hosted activation completed in Breakaway on 2026-12-13 using SHA-256 `215aeb2eab4939eea4831965bae9f3e5a6905851faa35629c3a998325e7e4f7a`. Metadata-only postflight confirmed `distributionReviewed=true`, `distributionInstalled=true`, `publicationStorageRls=true`, `clientTablePrivileges=false` and `clientHelperPrivileges=false`; installed function body MD5 is `2ceec0c20251dc6b17257fb4d5d56da3`. No hosted player records were read or synthetic accounts/events submitted.

Verification: the disposable PostgreSQL distribution suite passed legacy/new payload compatibility, measured zero, strict rejection, idempotence and drift checks. Independent arithmetic checks covered 46,080 role/level/need combinations. All 1,240 combined client tests and the canonical TypeScript check passed.

Legacy upgrade follow-up (2026-12-13): onboarded profiles with a known saved role or nondefault focus can now normalize even without newer onboarding metadata or an explicit baseline. An explicit saved playing level is used when available; broad training-experience labels never imply a new level. Frozen vectors and measured scores stay authoritative. Cold loads back up the exact original before writing only the two starting fields, while mounted legacy stores migrate through the normal committed update path. Repeated renders/reloads do not rewrite the distribution, and failed saves cannot publish uncommitted values. The follow-up passed 1,249 combined client tests and canonical TypeScript checks without further database changes.
