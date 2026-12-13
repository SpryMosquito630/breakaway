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


## Prepared starting-rating publication overlay

`schemas/player_progress.sql` now accepts a uniform starting baseline of 20, 30, 40 or 50 for untested card attributes. Measured values remain integers from 0 through 100. The client decoder enforces the same contract.

Keep `deploy/player_progress.sql` as the reviewed historical bootstrap. Generate the later function-only overlay with `python3 tools/db/render-player-rating-baselines.py`; review `deploy/preflight_player_rating_baselines.sql`, `deploy/player_rating_baselines.sql`, and `deploy/verify_player_rating_baselines.sql`. Apply after the bootstrap and before the separate avatar upgrade. This overlay replaces only `publish_progress`; it changes no dispatcher, table, owner, grants, RLS or player records. The renderer and read-only metadata checks do not connect to a database.

`python3 tools/db/test-player-rating-baselines.py` verifies the upgrade and strict contract using a disposable PostgreSQL 17 container and synthetic fixtures. `python3 tools/db/test-player-progress.py` also exercises the historical bootstrap followed by the baseline overlay. No hosted data is used by either test. See [public player progress](../docs/social/public-player-progress.md) for the disclosure and lifecycle.
