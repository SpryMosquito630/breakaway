import { leagueTierForId } from "./practiceLeague";
import type { SharedLeague } from "./networkTypes";

const record = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const whole = (value: unknown, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= min &&
  value <= max;
const tier = (value: unknown) =>
  typeof value === "number" && leagueTierForId(value) !== undefined;
const bounds = (value: Record<string, unknown>) =>
  typeof value.start === "string" &&
  typeof value.end === "string" &&
  Number.isFinite(Date.parse(value.start)) &&
  Date.parse(value.end) > Date.parse(value.start);

/** Reject malformed successes before they can bypass the screen's retry path. */
export function parseSharedLeague(value: unknown): SharedLeague {
  const invalid = () => {
    throw Error("Weekly league response is invalid. Try again.");
  };
  if (
    !record(value) ||
    !["active", "unranked"].includes(String(value.status)) ||
    !tier(value.tier) ||
    !bounds(value) ||
    (value.capacity !== 15 && value.capacity !== 18) ||
    !whole(value.participantCount, 0, value.capacity === 18 ? 18 : 15) ||
    !whole(value.promotionCount, 0, value.capacity === 18 ? 6 : 14) ||
    !whole(value.demotionCount, 0, 4) ||
    !whole(value.personalXp) ||
    !whole(value.podiumCount) ||
    value.nextCursor !== null ||
    !Array.isArray(value.items) ||
    !Array.isArray(value.history)
  )
    return invalid();
  const league = value as unknown as SharedLeague;
  const {
    participantCount: count,
    promotionCount: promotes,
    demotionCount: demotes,
  } = league;
  if (
    promotes + demotes > count ||
    promotes >
      (league.tier === 10
        ? 0
        : league.capacity === 18
          ? Math.min(6, count < 2 ? 0 : Math.ceil(count / 3))
          : count === 15
            ? 11
            : count) ||
    demotes !== (league.tier > 1 && count === league.capacity ? 4 : 0) ||
    league.items.length > count ||
    league.history.length > 20 ||
    league.promotionRankEnd !== (promotes ? promotes : null) ||
    league.demotionRankStart !== (demotes ? count - demotes + 1 : null) ||
    (league.status === "active"
      ? typeof league.cohortId !== "string" ||
        !league.cohortId ||
        !whole(league.personalRank, 1, count)
      : league.cohortId !== null || league.personalRank !== null || count !== 0)
  )
    return invalid();
  let previousRank = 0;
  const ids = new Set<string>();
  for (const row of league.items) {
    if (
      !record(row) ||
      !whole(row.rank, previousRank + 1, count) ||
      !whole(row.xp) ||
      row.zone !==
        (row.rank <= promotes
          ? "promotion"
          : demotes && row.rank > count - demotes
            ? "demotion"
            : "hold") ||
      !record(row.player) ||
      !["real", "computer"].includes(String(row.player.kind)) ||
      (row.player.kind === "computer" &&
        (typeof row.player.id !== "string" ||
          league.capacity !== 15 ||
          count !== 15 ||
          !/^league-computer:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:(?:[1-9]|1[0-4])$/.test(row.player.id) ||
          !row.player.id.startsWith(`league-computer:${league.cohortId}:`) ||
          row.player.listed !== false ||
          row.player.isFollowing !== false ||
          row.player.followerCount !== null ||
          row.player.followingCount !== null ||
          row.player.achievementCount !== null ||
          row.player.handle !== "" ||
          row.player.weeklyXp !== row.xp)) ||
      typeof row.player.id !== "string" ||
      !row.player.id ||
      (row.player.kind === "real" && row.player.id.startsWith("league-computer:")) ||
      ids.has(row.player.id) ||
      typeof row.player.name !== "string" ||
      typeof row.player.handle !== "string" ||
      typeof row.player.avatarSeed !== "string" ||
      typeof row.player.listed !== "boolean"
    )
      return invalid();
    ids.add(row.player.id);
    previousRank = row.rank;
  }
  for (const week of league.history) {
    if (
      !record(week) ||
      !bounds(week) ||
      !tier(week.tier) ||
      !tier(week.nextTier) ||
      !whole(week.participantCount, 1, 18) ||
      !whole(week.rank, 1, week.participantCount) ||
      !whole(week.xp) ||
      !["promoted", "held", "demoted"].includes(String(week.outcome)) ||
      typeof week.podium !== "boolean"
    )
      return invalid();
  }
  return league;
}
