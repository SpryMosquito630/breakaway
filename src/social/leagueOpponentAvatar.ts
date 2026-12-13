import type { SharedLeagueStanding } from "./networkTypes";

/** Authored fictional roster. These appearances never describe real accounts. */
const computerAvatarSeeds = [
  "ba1:2:2:0",
  "ba1:4:0:3",
  "ba1:0:3:4",
  "ba1:3:1:2",
  "ba1:1:4:1",
  "ba1:5:5:5",
  "ba1:2:0:4",
  "ba1:4:3:1",
  "ba1:0:1:3",
  "ba1:3:4:0",
  "ba1:1:2:5",
  "ba1:5:0:2",
  "ba1:2:5:1",
  "ba1:4:4:4",
] as const;

/** Only a validated generated slot may select a fictional portrait. */
export function leaguePlayerAvatarSeed(
  player: Pick<SharedLeagueStanding["player"], "kind" | "id" | "avatarSeed">,
) {
  const slot = leagueComputerSlot(player);
  return slot ? computerAvatarSeeds[slot - 1] : player.avatarSeed;
}

export function leagueComputerSlot(
  player: Pick<SharedLeagueStanding["player"], "kind" | "id">,
) {
  if (player.kind !== "computer") return null;
  const match =
    /^league-computer:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:([1-9]|1[0-4])$/.exec(
      player.id,
    );
  return match ? Number(match[1]) : null;
}
