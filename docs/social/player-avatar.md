# Player avatar

The Progress player card starts with a question-mark placeholder and an **Edit
avatar** action. A character appears only after Save. One sheet edits six skin
tones, six hairstyles and six jersey colors. Save commits the draft; Cancel
discards it. The six stat rows remain read-only. Existing saved assessment
evidence still contributes to ratings but
the card has no test counts, assessment actions or history links.

`src/avatar/preset.ts` is the versioned allowlist. `ba1:S:H:J` represents three
integer indexes from 0 through 5. An arbitrary string, UUID or URL never produces
a character. Profiles retain a question mark until their explicit preset is
available; League rows use the first uppercase letter of the username, falling
back to the display name. The same `PlayerAvatar` renderer serves the owner,
public profile, connections and real league standings.

The reset-aware `breakaway-player-avatar-v1` feature store saves the preset,
photo/avatar display mode, explicit-choice flag and public-account binding. A
default portrait is never published. Save binds the choice to the currently
verified account, if present. An explicit public-directory profile submission can
bind a pre-signup choice that still has no owner. Signing in alone cannot bind or
rebind a choice; switching A → B → A cannot publish A's portrait into B. Public
publication waits for successful disk persistence and retains account and reset
fences across asynchronous work. Failed sharing leaves the local choice intact
and offers retry on the own card.

The real own League row immediately reflects an explicit local preset bound to
the currently verified account, even while public sharing is pending. Loading,
reset and error states, unbound choices, another account's choices and photo mode
retain the published seed. Other players and sample previews never read this
local avatar. Fictional computer players retain their authored portraits.

Existing profile-photo files remain intact when an avatar is selected. **Use my
photo** restores an existing photo; **Choose photo** retains the current photo
picker. Photos remain local and their URI never appears in avatar publication.

## Database rollout

The desired schema appends nullable `profiles.avatar_seed`, constrained by
`^ba1:[0-5]:[0-5]:[0-5]$`. The existing authenticated dispatcher accepts only an
exact `setPlayerAvatar` body containing this string or `null`; it derives the
owner from `auth.uid()`. The player projection exposes this preset through the
existing `avatarSeed` field, falling back to its historical UUID when absent.
Directory visibility and both directions of blocking remain authoritative.

Generate with `python3 tools/db/render-player-avatar.py`. Review the read-only
metadata script `supabase/deploy/preflight_player_avatar.sql`, then the guarded
`supabase/deploy/player_avatar.sql`, and use
`supabase/deploy/verify_player_avatar.sql` after applying. Apply after the reviewed
player-progress upgrade; the starting-rating function-only overlay is independent
and may precede it. No table/schema grants or RLS policies change. Existing
authenticated dispatcher access is retained; no arbitrary media URL, new public
helper, email or private training record is added to the projection.

`python3 tools/db/test-player-avatar.py` runs synthetic fixtures in a disposable
Postgres 17 Docker container and removes the container afterward. It checks the
desired schema, upgrade from the reviewed previous dispatcher, idempotency,
constraint/permission drift rejection, exact request validation, owner isolation,
hidden/block behavior and unchanged private-table boundaries. It never connects
to hosted storage.

## Validation

The player-avatar unit tests cover all 216 presets, persistence/reopen and reset,
failed disk writes, photo mode, account binding and stale responses. The actual
publication hook is exercised with synthetic storage and account adapters. The
public-card presentation tests deny private viewer-state access and confirm that
the owner retains avatar editing while both cards render read-only stat rows.

The temporary visual fixture at `work/avatar-preview` uses actual card, editor,
portrait and feature-store core code with inert provider adapters. Its local
storage is prefixed `avatar-fixture:`. It is served only on its dedicated local
origin, contains no connected account, and is not a shipping route. Browser
evidence checks the source interaction; no new native binary or device validation
is implied.

## Hosted activation — December 13, 2026

Applied the reviewed `player_avatar.sql` update after the starting-rating overlay. Postflight confirms the constrained avatar column, updated player projection and dispatcher are installed. Profile RLS remains enabled; anonymous RPC/dispatcher access and direct client profile/helper grants remain disabled. No player profiles or avatar choices were created for verification. SHA-256: `ea07d08814141d1b5001341007442293c2bafa7161a4235c38e652f9ab7e0efc`.
