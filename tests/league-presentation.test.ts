import test from "node:test";
import assert from "node:assert/strict";
import {
  leagueZoneMarkers,
  sharedLeaguePresentation,
} from "../src/social/leaguePresentation";
import {
  leagueTiers,
  leagueTierIds,
  leagueTierForId,
  leagueTierId,
  leagueTierIndexForId,
} from "../src/social/practiceLeague";
import { parseSharedLeague } from "../src/social/leagueResponse";
import type { SharedLeague, SharedLeagueStanding } from "../src/social/networkTypes";

function fixture(overrides: Partial<SharedLeague> = {}): SharedLeague {
  return {
    status: "active",
    tier: 2,
    start: "2026-11-30T00:00:00.000Z",
    end: "2026-12-07T00:00:00.000Z",
    cohortId: "cohort-real-1",
    participantCount: 15,
    capacity: 15,
    promotionCount: 11,
    demotionCount: 4,
    promotionRankEnd: 11,
    demotionRankStart: 12,
    items: Array.from({ length: 15 }, (_, index): SharedLeagueStanding => ({
      rank: index + 1,
      xp: 100,
      zone: index < 11 ? "promotion" : "demotion",
      player: {
        kind: "real",
        id: `real-${index + 1}`,
        name: `Player ${index + 1}`,
        handle: `player_${index + 1}`,
        avatarSeed: `real-${index + 1}`,
        listed: true,
        followerCount: null,
        followingCount: null,
        isFollowing: false,
        weeklyXp: 100,
        achievementCount: null,
      },
    })),
    nextCursor: null,
    personalRank: 8,
    personalXp: 100,
    history: [],
    podiumCount: 0,
    ...overrides,
  };
}

test("weekly cohort dividers follow authoritative ranks despite equal XP", () => {
  const rows = leagueZoneMarkers(fixture());
  assert.deepEqual(
    rows.filter((row) => row.after).map((row) => row.standing.rank),
    [11],
  );
  assert.deepEqual(
    rows.filter((row) => row.before).map((row) => row.standing.rank),
    [12],
  );
  assert.deepEqual(
    rows.map((row) => row.standing.rank),
    Array.from({ length: 15 }, (_, i) => i + 1),
  );
});

test("hidden cohort members do not renumber or move zone boundaries", () => {
  const league = fixture();
  league.items = league.items.filter((row) => ![11, 12].includes(row.rank));
  const rows = leagueZoneMarkers(league);
  assert.equal(rows.find((row) => row.after)?.standing.rank, 10);
  assert.equal(rows.find((row) => row.before)?.standing.rank, 13);
  assert.equal(league.participantCount, 15);
  assert.equal(rows[10].standing.rank, 13);
});

test("Bronze has no demotion divider and Summit has no promotion divider", () => {
  const bronze = fixture({ tier: 1, demotionCount: 0, demotionRankStart: null });
  bronze.items = bronze.items.map((row) => ({
    ...row,
    zone: row.zone === "demotion" ? "hold" : row.zone,
  }));
  assert.ok(leagueZoneMarkers(bronze).every((row) => row.before === null));
  const summit = fixture({ tier: 10, promotionCount: 0, promotionRankEnd: null });
  summit.items = summit.items.map((row) => ({
    ...row,
    zone: row.zone === "promotion" ? "hold" : row.zone,
  }));
  assert.ok(leagueZoneMarkers(summit).every((row) => row.after === null));
});

test("partial cohorts use server promotion limits without inventing demotion places", () => {
  const league = fixture({
    participantCount: 5,
    promotionCount: 5,
    promotionRankEnd: 5,
    demotionCount: 0,
    demotionRankStart: null,
  });
  league.items = league.items
    .slice(0, 5)
    .map((row) => ({ ...row, zone: row.rank <= 5 ? "promotion" : "hold" }));
  const rows = leagueZoneMarkers(league);
  assert.equal(rows.find((row) => row.after)?.standing.rank, 5);
  assert.ok(rows.every((row) => row.before === null));
});

test("unranked and missing cohorts never display fabricated ranked rows", () => {
  assert.deepEqual(leagueZoneMarkers(null), []);
  assert.deepEqual(leagueZoneMarkers(fixture({ status: "unranked" })), []);
  assert.deepEqual(leagueZoneMarkers(fixture({ cohortId: null })), []);
});

test("league responses retain authoritative ranks and accept an unranked empty week", () => {
  const league = fixture();
  league.items = league.items.filter((row) => ![6, 15].includes(row.rank));
  assert.equal(parseSharedLeague(league), league);
  const empty = fixture({
    status: "unranked",
    cohortId: null,
    participantCount: 0,
    promotionCount: 0,
    demotionCount: 0,
    promotionRankEnd: null,
    demotionRankStart: null,
    personalRank: null,
    personalXp: 0,
    items: [],
  });
  assert.equal(parseSharedLeague(empty), empty);
});

test("malformed league successes throw before rendering so refresh can offer retry", () => {
  for (const invalid of [
    null,
    {},
    fixture({ history: undefined as any }),
    fixture({ items: undefined as any }),
    fixture({ tier: 0 }),
    fixture({ promotionRankEnd: 7 }),
    fixture({ end: "invalid" }),
    fixture({ items: [{ ...fixture().items[0], player: null as any }] }),
    fixture({ items: [fixture().items[0], fixture().items[0]] }),
    fixture({ items: [{ ...fixture().items[0], xp: NaN }] }),
  ])
    assert.throws(() => parseSharedLeague(invalid), /Weekly league response is invalid/);
});

test("nine displayed leagues preserve stable server IDs and skip retired tier 4", () => {
  assert.deepEqual(leagueTierIds, [1, 2, 3, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual(leagueTiers, [
    "Bronze",
    "Silver",
    "Gold",
    "Sapphire",
    "Ruby",
    "Emerald",
    "Amethyst",
    "Diamond",
    "Summit",
  ]);
  for (const name of leagueTiers) {
    const id = leagueTierId(name);
    assert.equal(leagueTierForId(id), name);
    assert.equal(leagueTiers[leagueTierIndexForId(id)], name);
  }
  assert.equal(leagueTierForId(4), "Sapphire");
  assert.equal(leagueTierIndexForId(4), leagueTierIndexForId(5));
  assert.equal(leagueTierForId(leagueTierIds[leagueTierIndexForId(3) + 1]), "Sapphire");
  assert.equal(leagueTierForId(leagueTierIds[leagueTierIndexForId(5) - 1]), "Gold");
  for (const id of [0, 11, 3.5, NaN, Infinity]) {
    assert.equal(leagueTierForId(id), undefined);
    assert.equal(leagueTierIndexForId(id), -1);
    assert.throws(
      () => parseSharedLeague(fixture({ tier: id })),
      /Weekly league response is invalid/,
    );
  }
});

test("journey maps current and historic server tiers without shifting rank, XP or podiums", () => {
  const history = [3, 4, 5, 6, 7, 8, 9, 10].map((tier, index) => ({
    start: `2026-10-${String(10 + index).padStart(2, "0")}T00:00:00Z`,
    end: `2026-10-${String(11 + index).padStart(2, "0")}T00:00:00Z`,
    tier,
    nextTier: tier,
    rank: index + 1,
    participantCount: 18,
    xp: 100 + index,
    outcome: "held" as const,
    podium: index < 3,
  }));
  for (const tier of [4, 5, 6, 7, 8, 9, 10]) {
    const league = fixture({ tier, podiumCount: 3, history });
    if (tier === 10) {
      league.promotionCount = 0;
      league.promotionRankEnd = null;
      league.items = league.items.map((row) => ({
        ...row,
        zone: row.zone === "promotion" ? "hold" : row.zone,
      }));
    }
    assert.equal(parseSharedLeague(league), league);
    const presentation = sharedLeaguePresentation(league);
    assert.equal(presentation.tier, leagueTierForId(tier));
    assert.equal(presentation.ledger.tier, leagueTierIndexForId(tier));
    assert.equal(presentation.topThree, 3);
    assert.equal(presentation.joined, true);
    assert.deepEqual(
      presentation.ledger.weeks.map((week) => ({
        ...week,
        tier: leagueTiers[week.tier],
      })),
      history
        .slice()
        .reverse()
        .map((week) => ({
          start: week.start,
          rank: week.rank,
          xp: week.xp,
          tier: leagueTierForId(week.tier),
        })),
    );
  }
  for (const invalid of [0, 11, 4.5]) {
    assert.throws(
      () => parseSharedLeague(fixture({ history: [{ ...history[0], tier: invalid }] })),
      /Weekly league response is invalid/,
    );
    assert.throws(
      () =>
        parseSharedLeague(fixture({ history: [{ ...history[0], nextTier: invalid }] })),
      /Weekly league response is invalid/,
    );
  }
});

test("no shared account keeps Bronze as an unearned preview", () => {
  const preview = sharedLeaguePresentation(null);
  assert.equal(preview.tier, "Bronze");
  assert.equal(preview.joined, false);
  assert.equal(preview.topThree, 0);
  assert.deepEqual(preview.ledger.weeks, []);
});

test("staged legacy responses keep all 18 authoritative rows without coercion", () => {
  const legacy = fixture({
    capacity: 18,
    participantCount: 18,
    promotionCount: 6,
    promotionRankEnd: 6,
    demotionRankStart: 15,
  });
  legacy.items = Array.from({ length: 18 }, (_, index) => ({
    ...fixture().items[index % 15],
    rank: index + 1,
    zone: index < 6 ? "promotion" : index >= 14 ? "demotion" : "hold",
    player: { ...fixture().items[0].player, id: `legacy-${index}` },
  }));
  assert.equal(parseSharedLeague(legacy), legacy);
  assert.equal(legacy.items.length, 18);
  for (const invalid of [
    fixture({ capacity: 16 as any }),
    fixture({ participantCount: 16 }),
    fixture({ promotionCount: 12, promotionRankEnd: 12 }),
    { ...legacy, promotionCount: 11, promotionRankEnd: 11 },
  ]) {
    assert.throws(() => parseSharedLeague(invalid), /Weekly league response is invalid/);
  }
});

test("a full current cohort has adjacent cutoffs and no hold rows", () => {
  const league = fixture();
  assert.equal(parseSharedLeague(league), league);
  const rows = leagueZoneMarkers(league);
  assert.equal(rows[10].after, "promotion");
  assert.equal(rows[11].before, "demotion");
  assert.ok(league.items.every((row) => row.zone !== "hold"));
});

test("generated league identities retain authoritative ranks without posing as social accounts", () => {
  const league = fixture({ cohortId: "12345678-1234-1234-1234-123456789abc" });
  league.items[0].player = {
    ...league.items[0].player,
    kind: "computer",
    id: `league-computer:${league.cohortId}:1`,
    name: "Alex Rivera",
    handle: "",
    listed: false,
    isFollowing: false,
  };
  assert.equal(parseSharedLeague(league), league);
  assert.equal(leagueZoneMarkers(league)[0].standing.player.name, "Alex Rivera");
  for (const patch of [
    { id: "12345678-1234-1234-1234-123456789abc" },
    { id: "league-computer:ffffffff-1234-1234-1234-123456789abc:1" },
    { id: `league-computer:${league.cohortId}:15` },
    { listed: true },
    { handle: "alex_rivera" },
    { isFollowing: true },
    { followerCount: 10 },
    { achievementCount: 3 },
    { weeklyXp: 1000 },
  ]) {
    const invalid = structuredClone(league);
    Object.assign(invalid.items[0].player, patch);
    assert.throws(() => parseSharedLeague(invalid), /Weekly league response is invalid/);
  }
});
