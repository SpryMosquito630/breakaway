# Weekly leagues

## Immediate official League access (2026-12-15)

Opening League enrolls an eligible, verified account with an opted-in public profile
in the official current-week cohort at **0 XP**, even with no training history.
The existing server-generated opponents fill remaining places to 15. No preview,
practice event, completion flag, earned XP or historical trophy is fabricated.

Apply the existing generated-opponents extension first, then the function-only
`supabase/deploy/league_open_access.sql` after reviewing
`preflight_league_open_access.sql`; confirm with `verify_league_open_access.sql`.
Regenerate this delta using `python3 tools/db/render-league-open-access.py`.
Deployment is guarded and retryable; it changes only the private `league_view`
function. Enrollment happens on the next authenticated League read. The native
client requires this remote activation to show official zero-training standings.
The deployment has been prepared locally; this document does not assert activation.

Embedded PostgreSQL verification (no hosted data or running service): install pinned
`@electric-sql/pglite@0.6.3` outside this checkout, then run
`LEAGUE_PGLITE_MODULE=/absolute/path/to/pglite/dist/index.js node tools/db/test-league-open-access.mjs`.
Client verification includes League screen/provider zero-history, account/privacy,
failed requests, checkpoint persistence and unchanged real training XP tests.

## Current extension: fill each league to 15 (2026-12-13)

Hosted activation is complete in Breakaway. The reviewed compact transaction
(SHA-256 `e60b33ecd0a92bdd4f52aa15efba1af1568d97f7e1a39d7d24ffe6d16f628df1`)
was applied through the authenticated SQL editor on 2026-12-13. Metadata-only
postflight confirmed all five exact helper hashes and private invoker grants,
unchanged reviewed dispatcher, private RLS storage, authenticated RPC access and
anonymous RPC denial. Current nonempty cohorts not filled to 15: **0**. No hosted
player/profile/training records were read and no synthetic accounts/events were
submitted. Both reviewers' disposable database checks passed, alongside all
1,224 combined client tests and the canonical TypeScript check. Existing installed
clients with strict real-only decoders require the updated app; Expo Go can reload.

Desired state is ordered: apply `social.sql`, then `weekly_leagues.sql`, then
`league_opponents.sql` from `supabase/schemas/`. The last file is an additive
extension of the reviewed baseline; the older deployment scripts below are
historical and must not be regenerated or rerun to activate this extension.

Run `python3 tools/db/render-league-opponents.py` to prepare the guarded
`supabase/deploy/league_opponents.sql` and its equivalent `_compact.sql` companion.
Both preserve exact helper source hashes. This upgrade requires the deployed
15-player policy and the short-training-credit dispatcher (body MD5
`c8b66c643e11a5829096766f328f0270`); it never replaces the dispatcher. Run the
corresponding `preflight_league_opponents.sql` first and
`verify_league_opponents.sql` afterward. These inventories expose only structure,
privileges, cohort count and the feature activation timestamp, with no account,
profile, practice or result data. Reviewed flags must all be true, no open cohort
may exceed 15, authenticated RPC must remain allowed and anonymous RPC denied.
`computerTablePresent` is false before first activation and true afterward;
all five helper `*Installed` flags must be true afterward.

The guarded transaction adds one private RLS table for generated opponents and
updates only league helpers. It rejects unexpected helper bodies/security/grants,
existing-table column/constraint/trigger/policy/rule/inheritance drift, or unsafe
league table access. It fills ongoing open competitions immediately. Existing
elapsed sparse cohorts and settled results are never retrofitted. Real membership,
accepted XP, ties, activation, accounts, profiles, practice and earned results are
unchanged by activation and retries. No synthetic Auth accounts or practice events
are created.

Every admitted current league has 15 competitive slots, counting hidden, blocked
and deleted real members. Generated opponents fill the remaining slots. Normal
real enrollment replaces only the highest generated slot; all other generated
names, identities and score schedules remain stable for the week. Real participants
never move between cohorts. Private or deleted real identities stay omitted from
the response, so the visible list may contain fewer than 15 rows to preserve privacy.

Generated names are normal name combinations with no per-row bot label. Their
internal `player.kind` is `computer`, with a reserved
`league-computer:<cohort UUID>:<slot>` identity. They have no social account, stored public profile,
followers, earned achievements or history. Computer rows open a read-only app
profile using the full Progress card and overview, with a stable fictional avatar
and game starting ratings derived from the computer identity and tier. Its XP is
the server-owned current-week XP; no earlier lifetime is invented. Streak and
podium counts remain zero, and no earned trophies or history are manufactured.
The view resolves from the signed-in viewer's current, unexpired cohort and offers
no follow or other social actions. Real rows retain the existing profile action.
The client decoder accepts both legacy all-real responses and the new computer identities. Ship this updated client
with server activation: older strict decoders reject `computer` rows.

Opponent XP follows a fixed hourly UTC schedule from Monday to the exact week-end
snapshot. Weekly targets range from 20–260 in Bronze, increasing by 90 at each
active tier to 20–980 in Summit. A full set of 14 opponents spans that range; typical
Bronze planned practice of about 192 XP beats at least the bottom four. Targets
never depend on a player's score, refreshing, or real practice uploads. Scores
remain within existing daily/weekly ceilings and freeze after the week ends.

Live ranks and settlement use the same union of real and generated participants,
with XP descending, real enrollment time, and stable identity as the total tie
order. Real entries win equal-XP ties against generated opponents. All 15 slots
now affect promotion (ranks 1–11) and demotion (12–15), subject to positive-XP
promotion and the Bronze/Summit boundaries. This replaces the previous sparse-real
no-demotion rule for filled competitions. Results and podiums are written only for
real membership rows, exactly once, using the authoritative final union rank.

`python3 tools/db/test-league-opponents.py` creates and removes an isolated Docker
PostgreSQL 17 instance. It runs existing social/weekly/policy suites, then tests
full/compact upgrade/retry preservation and drift rejection, stable names,
replacement, privacy, 36 concurrent real enrollments/readers, replay credit,
Bronze pacing, exact end-of-week XP, final rank/outcome agreement, concurrent lazy
settlement and private helper/table access. All fixtures are synthetic and local.
Focused client tests are `league-presentation.test.ts` and `league-preview.test.ts`;
they verify identity decoding, normal names and real-only profile actions.

The [Supabase changelog](https://supabase.com/changelog.md) and
[declarative schema guide](https://supabase.com/docs/guides/local-development/declarative-database-schemas)
were checked on 2026-12-13. No applicable breaking change affects these PostgreSQL
helpers. Rendering follows this repository's established desired-state workflow;
there is no configured local CLI migration baseline and no invented migration history.

## Historical implementation and deployment record

`breakaway_social_call('getWeeklyLeague', {})` is the authenticated API. Existing global/following weekly leaderboard and follow APIs keep their behavior. Only this new endpoint describes real promotion/demotion cohorts. Client starter profiles never enter these tables.

## API contract

```ts
{
  status: 'unranked' | 'active';
  tier: number; // Stable ID in [1,2,3,5,6,7,8,9,10]; use explicit lookup, never tier - 1
  start: string; end: string; // Monday 00:00 UTC ISO timestamps
  cohortId: string | null;
  participantCount: number; capacity: 15 | 18; // 18 only during staged legacy-server rollout
  promotionCount: number; demotionCount: number;
  promotionRankEnd: number | null; demotionRankStart: number | null;
  items: { player: PublicPlayer; xp: number; rank: number;
           zone: 'promotion' | 'hold' | 'demotion' }[];
  nextCursor: null;
  personalRank: number | null; personalXp: number;
  history: { start: string; end: string; tier: number; rank: number;
             participantCount: number; xp: number;
             outcome: 'promoted' | 'held' | 'demoted';
             nextTier: number; podium: boolean }[];
  podiumCount: number;
}
```

Active tiers: Bronze 1, Silver 2, Gold 3, Sapphire 5, Ruby 6, Emerald 7, Amethyst 8, Diamond 9, Summit 10. ID 4 is retired; IDs are stable identifiers, not display indexes. Gold promotes to Sapphire and Sapphire demotes to Gold. Legacy ID 4 is projected as Sapphire (5) for compatibility; historical storage is preserved. History returns the caller's latest 20 settled competitions. `podiumCount` counts their lifetime real settled top-three positive-XP finishes. The full visible cohort fits in one response. Hidden or blocked identities are omitted; competition ranks retain gaps. Counts and zone bounds always describe the entire competition, including anonymous slots. Do not derive cutoffs from visible rows or page length. `player.weeklyXp` remains the global score; the row's `xp` is the league score.

## Enrollment and scores

A confirmed, nonanonymous real account with a listed public profile enters when it opens the official current-week League, with zero earned XP allowed. Newly accepted eligible practice can also enroll a player through the existing credit path. Creating a profile or restoring/replaying history alone never awards league XP. Each user starts Bronze; server-owned tier state determines later cohorts. Cohorts fill in ordinal order with at most 15 members per UTC week/tier and never shuffle after enrollment.

Activation is persisted once in `league_config`; deployment retries preserve it. Records completed before activation do not earn league XP even if uploaded afterward. League XP is the positive increase actually accepted by the existing daily XP cap, counted only for current-week post-activation records. The existing practice record validation, deduplication and 200-XP/day cap remain intact. This evidence is self-reported practice, not independently verified performance or a cheat-proof competition. An existing historical record can consume the global daily cap; only a subsequent positive accepted increment can add league XP.

## Ranking and settlement

Rank by league XP descending, then stable server enrollment time, then random member UUID ascending. Full 15-player cohorts promote ranks 1–11 and demote ranks 12–15. Bronze has no demotion and Summit has no promotion; those natural tier boundaries retain players at their current tier. While a group has fewer than 15 members, every positive-XP member promotes and nobody demotes, including a qualifying singleton. Promotion remains capped by the number of members with earned positive XP, so synthetic or legacy zero-XP slots never gain an unearned promotion. Zero-XP enrollment does not earn promotion; a provisional hold zone can remain until enough participants earn XP. Podiums still require positive XP and at least 2 participants. Boundaries remain provisional until the week closes and can change when real players join or score.

The next league read or accepted eligible practice after Monday 00:00 UTC lazily settles every elapsed unsettled cohort under one transaction advisory lock. Results, movement and podiums are written together exactly once. There is no paid scheduler dependency. A result becomes available on the first such request after rollover, using the elapsed week's frozen league XP; late historical uploads cannot alter it. Opening League in a new week enrolls the listed player immediately at zero XP after settlement. A player who does not open League or submit eligible practice does not enter a new competition. No pre-feature placements, trophies or promotions are backfilled.

The UTC week is sampled with `clock_timestamp()` after acquiring the lock, preventing a transaction waiting across Monday from crediting a settled prior week. A single global league lock deliberately favors correctness at initial scale; high traffic can later partition locks by week/tier with a dedicated settlement worker.

## Privacy, withdrawal and deletion

Hiding a public profile stops new league credit/enrollment and hides the player from other callers. An existing cohort place and accepted score remain in the competition through settlement, including potential demotion; re-listing can resume current-week credit. Blocking affects identity visibility only. This avoids changing other players' ranks/results when someone hides or blocks them.

Deleting an Auth account cascades its personal profile, global evidence and tier record through existing rules. Its league membership retains an anonymous slot (`user_id = null`), accepted score and eventual result. No UUID or profile is returned for that slot. This preserves competitors' placement and immutable results; the deleted player's history can no longer be requested. There is no client endpoint to erase/reassign a league slot, change tier, rewrite XP or settle arbitrary dates.

All five league tables have RLS and no client table grants or policies. All three private league helpers use invoker rights and have client execution revoked. The existing identity-checked private dispatcher is the sole privileged entry, behind the existing invoker public wrapper. No new public security-definer endpoint is added.

## Deployment and verification

Desired state lives in `supabase/schemas/social.sql` and `weekly_leagues.sql`. `python3 tools/db/render-weekly-leagues.py` generates the reviewed additive `supabase/deploy/weekly_leagues.sql`; this is a guarded transaction for the existing hosted social schema. It creates only league objects and replaces the dispatcher after checking the exact approved old/new function hashes. It does not create Supabase migration-history entries. The repository has no configured CLI local stack or existing tracked social migration baseline, so no fictitious migration history is introduced.

Original dispatcher MD5: `f471929603d0562a6f40c68f536c9f37`; new dispatcher MD5: `3388e36606cde19de45af9ba23725035` (PostgreSQL 17 `pg_get_functiondef`). If either definition drifts, review it and update the guard deliberately. Hosted preflight confirmed the original hash, PostgreSQL 17.12, 4 Auth accounts, 2 profiles and 0 practice events before deployment; no identities were returned.

`python3 tools/db/test-weekly-leagues.py` creates and removes an isolated Docker PostgreSQL 17-alpine instance. It applies the desired schemas, runs existing social RLS regression and the new league suite, tests the generated upgrade twice with unchanged activation, then runs 36 concurrent actual practice enrollments, concurrent replay and 36 simultaneous lazy settlement reads. Fixture manipulations never target production. The new SQL suite covers n 1..17 partial bounds, full cohorts, tier limits, ties, privacy gaps, private helper/tier denial, historical-upload exclusion, deletion tombstones and settlement idempotency.

Run `supabase/deploy/verify_weekly_leagues.sql` after hosted deployment; it returns only structure/grant/activation flags and aggregate counts. Expected: dispatcherMatches=true, activationRows=1, privateLeagueTables=5, clientTablePrivileges=0, clientHelperPrivileges=0, authenticatedRpc=true, anonymousRpc=false. Cohorts/members/results stay 0 until real new eligible practice. Hosted Supabase Auth/HTTP integration and Database Advisors are separate from disposable Postgres verification.

Official docs checked 2026-12-04: [changelog](https://supabase.com/changelog.md), [declarative schemas](https://supabase.com/docs/guides/local-development/declarative-database-schemas), [database functions](https://supabase.com/docs/guides/database/functions). No relevant breaking change affected these SQL functions; CLI 3.5.0 commands were discovered via help.

## Hosted deployment receipt

Root applied the exact reviewed 23,896-character query (SHA256 `8f9e65038304cd3543faaf1f23aad809fe92a8b2b4e486bd9359e2a9689bab6b`) through the existing authenticated SQL editor, query `422d387c-10d0-4aec-a51f-5f44a61403b9`. Activation is `2026-12-05T03:40:58.588834+00:00`. Root's postflight query `c9d5cb63-3c92-4924-a59a-77507e219f0a` confirmed the new dispatcher hash, five private RLS league tables, no client table grants and no anonymous RPC grant. Counts remained 4 Auth accounts, 2 profiles and 0 practice events. No production fixture or email was created.

Root observed Health Advisors: 0 errors/0 warnings. Security Advisors: 0 errors/3 warnings (two execution-grant warnings for the existing `public.rls_auto_enable` security-definer helper, plus disabled leaked-password protection). Eleven informational RLS-without-policy findings comprise six baseline private tables and five new deliberately private league tables. No Auth setting or paid-plan change was made.

A live publishable-key-only anonymous HTTP request to `getWeeklyLeague` returned 401. Authenticated HTTP is **not tested**. `supabase/deploy/smoke_weekly_league_qa.sql` prepares a rollback-only SQL-role smoke using an existing hidden confirmed QA profile, returning only aggregate league fields. The read action has incidental rate-limit writes, so this is not a READ ONLY transaction; every effect rolls back. This checks the database role/RPC path without claiming Auth/HTTP coverage. Root executed it successfully and rolled back all effects (query `fc918750-cb94-40fd-8b5e-b81d87b1017b`). The existing hidden QA account returned unranked, Bronze tier 1, capacity 18, zero participants/visible rows/history/podiums/promotions/demotions and null personal rank. No account, email or credential was created.

The existing auto-RLS helper can be inspected without application data using `inspect_rls_auto_enable.sql`. If it is a registered enabled zero-argument `event_trigger` function, `harden_rls_auto_enable.sql` revokes PUBLIC/anon/authenticated EXECUTE while retaining its owner, body and event registration. PostgreSQL 17's event-trigger engine invokes registered function OIDs directly without a function ACL check, so this grant cleanup preserves trigger firing; this is a source-based assessment, not a hosted fixture-DDL test. Save the original ACL before applying for exact reversibility. See [PostgreSQL event-trigger source](https://raw.githubusercontent.com/postgres/postgres/REL_17_STABLE/src/backend/commands/event_trigger.c) (`EventTriggerInvoke`) and [event-trigger return-type documentation](https://www.postgresql.org/docs/17/event-trigger-definition.html). Root inspected the helper in query `f2c8a1de-64aa-4f1b-a4c7-1166fa794864`: owner `postgres`, return type `event_trigger`, zero arguments, security definer, and null original ACL (default PUBLIC EXECUTE). Its enabled `ensure_rls` registration handles `ddl_command_end` for CREATE TABLE, CREATE TABLE AS and SELECT INTO. Root applied guarded hardening in query `bec65194-3adc-4baa-a711-b5044b47e85d`: anon/authenticated execution is now false, owner execution remains true and the trigger stays enabled (`O`). Counts remain 4 Auth accounts, 2 profiles and 0 practice events. If needed, `GRANT EXECUTE ON FUNCTION public.rls_auto_enable() TO PUBLIC;` semantically restores the original default execution grants; this restoration was not run. The explicit ACL representation would differ from the original null ACL while restoring effective privileges.

After hardening, root refreshed Security Advisors: **0 errors, 1 warning**, with both helper execution warnings cleared. The remaining warning is disabled leaked-password protection; all 11 informational private-table RLS findings remain. Health Advisors previously showed 0 errors/0 warnings. Auth settings are unchanged. Authenticated SQL-role RPC behavior is verified with rollback; authenticated Supabase Auth/HTTP integration remains untested.


## Retiring the former fourth tier

Desired-state helpers now skip stable ID 4 for new movement and enrollment. `python3 tools/db/render-platinum-retirement.py` generates the focused transaction `supabase/deploy/retire_platinum.sql`, plus read-only aggregate preflight and postflight queries. Use this focused transaction to upgrade an already deployed weekly-league backend; `weekly_leagues.sql` remains the bootstrap deployment for an existing social backend without league storage. The dispatcher, public wrapper, access model, activation, accepted practice evidence, caps and replay rules do not change.

Run `preflight_platinum_retirement.sql` in the intended project first. All four reviewed-definition flags must be true; inspect fresh aggregate counts rather than assuming the initial deployment's empty state. The transaction obtains the existing league advisory lock and table write locks, rejects helper body/security configuration drift or an unexpected private dispatcher, and aborts atomically if a fresh Sapphire cohort ordinal would overflow. Helpers may match the reviewed former definition or the new definition to support retries.

Account tiers 4 become 5. Every unsettled tier-4 cohort becomes Sapphire, including an elapsed cohort awaiting settlement. Cohort IDs, member IDs, membership, accepted XP and join timestamps remain exact. Each migrated cohort receives its own ordinal after the maximum existing Sapphire ordinal in that UTC week, including settled Sapphire cohorts; cohorts never merge. This preserves each competition's ranks, capacity, provisional cutoffs, and deletion tombstones. The tier transition itself creates no practice, rank result or podium. A former fourth-tier participant starts competing as Sapphire immediately, retaining current XP and placement. An elapsed unsettled competition subsequently settles with Sapphire movement rules.

Settled cohort and result rows remain untouched, including their internal legacy IDs and awards. The API aliases historical tier/nextTier 4 to Sapphire 5 without rewriting outcomes or podium totals. Old clients already understand ID 5 as Sapphire; updated clients use the nine-entry explicit ID mapping. ID 10 remains Summit.

After applying, run `verify_platinum_retirement.sql`. Expected: all three `*Installed` flags and `dispatcherReviewed` true, `retiredUserTiers=0`, `openRetiredCohorts=0`, `privateLeagueTables=5`, no client table/helper privileges, authenticated RPC allowed, anonymous RPC denied. Compare activation and aggregate Auth/profile/event/member/XP/result/podium counts with preflight; retirement itself preserves them. Normal concurrent practice or lazy settlement after the transaction may legitimately change subsequent counts. Settled historical tier-4 cohorts may remain. Retrying the retirement transaction changes no rows after the first successful application.

Local verification uses the frozen old declarative baseline in `supabase/tests/fixtures/weekly_leagues_before_platinum_retirement.sql` and disposable fixture `supabase/tests/platinum_retirement_fixture.sql`. The runner tests conflicting ordinals, multiple live tier-4 cohorts, elapsed competitions, settled legacy history, deletion tombstones, exact row preservation, retry, source/security guards, ordinal overflow rollback, Gold/Sapphire movement, subsequent accepted practice/replay, existing RLS checks and concurrent enrollment/settlement. No fixture targets hosted storage.

Official [changelog](https://supabase.com/changelog.md), [declarative-schema documentation](https://supabase.com/docs/guides/local-development/declarative-database-schemas) and [API security documentation](https://supabase.com/docs/guides/api/securing-your-api) checked 2026-12-08 UTC. Recent SDK, branch-permission and CLI-default changes do not affect this private PostgreSQL function update. Supabase CLI is unavailable in the current shell; generation follows this repository's existing desired-state renderer workflow and writes no migration-history entries. Hosted application and verification are recorded separately by the operator; local success alone does not claim a hosted deployment.


## Activated 15-player policy upgrade (2026-12-12)

Applied the reviewed function-only transaction to Breakaway project `vrlbvqeockemumnwjsuz` after the user's explicit 15-player/11-up/4-down request and confirmation of sparse-group behavior. Transaction SHA-256: `06a1e2c86f59c0c8f9c175879b873bae45724d02e85c38b53ddbc7dea0e1600b`. Hosted preflight found no oversized open cohorts and all reviewed definitions/security flags matched. Postflight confirmed all three new helper bodies, unchanged dispatcher, five RLS tables, no client table/helper grants, authenticated RPC access and no anonymous RPC access. Aggregate accounts/profiles/events/cohorts/members/XP/results/podiums and the original activation timestamp matched preflight exactly. No real-user practice or settlement fixture was run. See `output/qa/league-policy-sql/hosted-postflight-2026-12-12.json`.

Current desired state is `supabase/schemas/weekly_leagues.sql`. Render the focused upgrade with `python3 tools/db/render-league-policy.py`; it produces `supabase/deploy/league_policy.sql` plus read-only `preflight_league_policy.sql` and `verify_league_policy.sql`. This is the current rollout path. Earlier weekly bootstrap and Platinum retirement deployment files above are historical reviewed artifacts; do not rerun their renderers to deploy this policy.

The upgrade replaces only `league_credit`, `league_settle`, and `league_view`. It checks their reviewed old/new source hashes, invoker security and empty search path, current dispatcher definition/security, private storage RLS/grants, and holds the existing league lock. It never replaces the dispatcher, so existing private-progress branches stay intact. Enrollment uses the same transaction advisory lock and fills at most 15 slots even under concurrent practice uploads. Daily XP calculation, the 200/day ceiling and 1,400/week league ceiling are unchanged.

Before approval, run the read-only preflight against the intended project. Require `dispatcherReviewed=true`, all three `*Reviewed=true`, `privateLeagueTables=5`, zero client table/helper privileges, authenticated RPC true, anonymous RPC false, and `oversizedOpenCohorts=0`. A cohort with more than 15 unsettled members causes the transaction to abort atomically, including an elapsed cohort awaiting settlement. Review a separate preservation plan if this count is nonzero; the upgrade never moves members, deletes slots, changes XP or truncates visible standings. Existing settled 18-player cohort/results constraints remain valid, and historical responses retain their original participant counts, XP, ranks and outcomes.

Deploy the updated client with the server policy. The new decoder accepts both explicit legacy capacity 18 (old promotion limits) and current capacity 15 (new movement limits) without converting counts or ranks. This allows the updated app to stay connected before server activation. Earlier binaries with an 18-only strict decoder need a client update to display capacity-15 responses. No build or store release is included here.

After the approved upgrade, run the read-only postflight. All three `*Installed` flags must be true; dispatcher/privacy flags must remain unchanged. Competitive row counts, XP totals, settled results, podiums and activation must equal preflight values. These inventories do not invoke the league view or settlement. The upgrade does not create practice, enroll members, settle a week or grant a promotion by itself; the next eligible normal request settles any elapsed competition under the new rules.

`python3 tools/db/test-league-policy.py` creates and removes an isolated PostgreSQL 17 container with synthetic Auth roles/users. It runs the existing social RLS suite, weekly admission/privacy tests, all nine tier boundaries, every sparse size 1–14, full-group adjacent 11/12 cutoffs, zero-XP protection, exact upgrade/retry preservation (including 18-player settled history and tombstones), oversized/RLS/security drift rejection, 36 concurrent real-dispatch enrollments into 15/15/6, replay caps, concurrent settlement into 28 promotions/8 demotions/0 held results, daily and weekly XP ceilings. Client fixtures use 15 rows; server-authoritative green promotion and red demotion labels appear on either side of ranks 11/12 with no intervening held rows. Focused client checks: `./node_modules/.bin/tsx --test tests/league-presentation.test.ts tests/league-preview.test.ts tests/league-screen-state.test.ts tests/training-league-completion.test.ts`.

Official [Supabase changelog](https://supabase.com/changelog.md) and [declarative schema documentation](https://supabase.com/docs/guides/local-development/declarative-database-schemas) checked 2026-12-12. Recent SDK, scoped-access and CLI changes do not change these private PostgreSQL function semantics. The CLI is unavailable in this shell; the repository's existing desired-state renderer workflow prepares SQL without inventing migration-history entries. Hosted application and verification remain separate operator actions.
