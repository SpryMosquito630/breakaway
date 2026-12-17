import type { LeagueComputer, SharedLeague, SharedLeagueStanding } from "./networkTypes";
import { leagueComputerSlot, leaguePlayerAvatarSeed } from "./leagueOpponentAvatar";
import { leagueTierForId } from "./practiceLeague";

export type FollowedOpponent = {
  standing: SharedLeagueStanding & { player: LeagueComputer };
  tier: number;
  end: string;
};
export type OpponentFollows = {
  version: 1;
  accounts: Record<string, FollowedOpponent[]>;
};
export const opponentFollowsKey = "breakaway-opponent-follows-v1";
export const initialOpponentFollows = (): OpponentFollows => ({
  version: 1,
  accounts: {},
});

export function validFollowedOpponent(value: unknown): value is FollowedOpponent {
  const item = value as FollowedOpponent | null;
  return (
    !!item &&
    !!item.standing?.player &&
    !!leagueComputerSlot(item.standing.player) &&
    typeof item.standing.player.name === "string" &&
    item.standing.player.name.length > 0 &&
    item.standing.player.name.length <= 100 &&
    Number.isSafeInteger(item.standing.xp) &&
    item.standing.xp >= 0 &&
    item.standing.xp <= 980 &&
    !!leagueTierForId(item.tier) &&
    typeof item.end === "string" &&
    Number.isFinite(Date.parse(item.end))
  );
}

/** Restore only authored opponent display data; never turn saved rows into accounts. */
export function restoreOpponentFollows(value: unknown): OpponentFollows {
  const data = value as OpponentFollows;
  if (
    data?.version !== 1 ||
    !data.accounts ||
    Array.isArray(data.accounts) ||
    typeof data.accounts !== "object"
  )
    throw Error("Invalid opponent follows");
  const accounts = Object.fromEntries(
    Object.entries(data.accounts).map(([owner, items]) => {
      if (
        !owner ||
        !Array.isArray(items) ||
        !items.every(validFollowedOpponent) ||
        new Set(items.map((item) => item.standing.player.id)).size !== items.length
      )
        throw Error("Invalid opponent follows");
      return [
        owner,
        items.map((item) => ({
          ...item,
          standing: { ...item.standing, player: opponentConnection(item) },
        })),
      ];
    }),
  );
  return { version: 1, accounts };
}

export function opponentConnection(item: FollowedOpponent): LeagueComputer {
  return {
    kind: "computer",
    id: item.standing.player.id,
    name: item.standing.player.name,
    handle: "",
    avatarSeed: leaguePlayerAvatarSeed(item.standing.player),
    listed: false,
    // No invented social graph, reciprocal follows or real-player achievement credits.
    followerCount: null,
    followingCount: null,
    isFollowing: true,
    weeklyXp: item.standing.xp,
    achievementCount: null,
  };
}

export function changeOpponentFollow(
  data: OpponentFollows,
  owner: string,
  item: FollowedOpponent,
  desired: boolean,
): OpponentFollows {
  if (!owner || !validFollowedOpponent(item)) throw Error("Invalid opponent follow");
  const items = (Object.hasOwn(data.accounts, owner) ? data.accounts[owner] : []).filter(
    (old) => old.standing.player.id !== item.standing.player.id,
  );
  if (desired) items.push(item);
  return { version: 1, accounts: { ...data.accounts, [owner]: items } };
}

/** Keep the last observed score when the cohort expires or a real player replaces a slot. */
export function refreshOpponentFollows(
  data: OpponentFollows,
  owner: string,
  league: SharedLeague,
): OpponentFollows {
  if (!Object.hasOwn(data.accounts, owner)) return data;
  let changed = false;
  const items = data.accounts[owner].map((item) => {
    const standing = league.items.find(
      (row) => row.player.id === item.standing.player.id,
    );
    const updated = { standing, tier: league.tier, end: league.end };
    if (!validFollowedOpponent(updated) || updated.standing.xp <= item.standing.xp)
      return item;
    changed = true;
    return updated;
  });
  return changed ? { ...data, accounts: { ...data.accounts, [owner]: items } } : data;
}
