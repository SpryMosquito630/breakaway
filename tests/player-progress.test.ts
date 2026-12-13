import test from "node:test";
import assert from "node:assert/strict";
import { initialData } from "../src/domain/model";
import { drills } from "../src/data/drills";
import { initialAwardLedger } from "../src/social/awardLedger";
import { initialStreakLedger } from "../src/social/trainingStreak";
import { initialAchievementTrackLedger } from "../src/social/achievementTrackLedger";
import { allAchievementTracks } from "../src/social/achievementTracks";
import {
  playerProgressPublication,
  publishSharedPlayerProgress,
} from "../src/social/playerProgressPublication";
import {
  parseSharedPlayerProgress,
  parseSharedPlayerCard,
} from "../src/social/playerProgressResponse";
import { deriveProgression } from "../src/progression/engine";
import { readFileSync } from "node:fs";

const ledgers = () => ({
  awards: initialAwardLedger(),
  streak: initialStreakLedger(),
  tracks: initialAchievementTrackLedger(),
});
const now = new Date(2026, 10, 6, 12);
const card = () =>
  playerProgressPublication(initialData(), drills, ledgers(), [], now).playerCard;
const response = () => ({
  totalXp: 42,
  currentStreak: null,
  currentLeagueTier: null,
  topThreeFinishes: 0,
  earnedAchievements: [],
  playerCard: card(),
});

test("public progress decoder distinguishes unavailable from known zero/none and rejects private extras", () => {
  assert.equal(parseSharedPlayerProgress(null), null);
  assert.deepEqual(parseSharedPlayerProgress(response()), response());
  assert.deepEqual(
    parseSharedPlayerProgress({
      ...response(),
      earnedAchievements: null,
      playerCard: null,
    })?.earnedAchievements,
    null,
  );
  for (const value of [
    undefined,
    {},
    [],
    { ...response(), totalXp: -1 },
    { ...response(), currentStreak: 1.5 },
    { ...response(), currentLeagueTier: 4 },
    { ...response(), email: "private" },
    { ...response(), earnedAchievements: [{ trackId: "benchmark", level: 0 }] },
    { ...response(), earnedAchievements: [{ trackId: "first-connection", level: 2 }] },
    { ...response(), earnedAchievements: [{ trackId: "unknown", level: 1 }] },
    {
      ...response(),
      earnedAchievements: [{ trackId: "benchmark", level: 1, earnedAt: "2026-01-01" }],
    },
    {
      ...response(),
      earnedAchievements: [
        { trackId: "benchmark", level: 1 },
        { trackId: "benchmark", level: 2 },
      ],
    },
    { ...response(), playerCard: { ...card(), overall: 99 } },
  ])
    assert.throws(() => parseSharedPlayerProgress(value));
});
test("publication mirrors canonical total XP, durable scheduled streak, all earned active/archived tracks and card defaults", () => {
  const data = initialData();
  data.onboarded = true;
  data.profile.days = ["Mon", "Wed", "Fri"];
  const saved = ledgers();
  saved.streak.events = { mon: "2026-11-02", wed: "2026-11-04" };
  for (const track of allAchievementTracks)
    saved.tracks.earned[`${track.id}:${track.targets.at(-1)}`] = now.toISOString();
  const summary = playerProgressPublication(data, drills, saved, [], now);
  assert.equal(summary.totalXp, deriveProgression(data, drills, now).xp);
  assert.equal(summary.currentStreak, 2);
  assert.equal(summary.earnedAchievements.length, allAchievementTracks.length);
  assert.ok(
    summary.earnedAchievements.some(
      (item) => item.trackId === "benchmark" && item.level === 6,
    ),
  );
  assert.ok(
    summary.earnedAchievements.some(
      (item) => item.trackId === "first-connection" && item.level === 1,
    ),
  );
  assert.deepEqual(
    summary.playerCard.skills.map(({ rating, starting }) => ({ rating, starting })),
    Array.from({ length: 6 }, () => ({ rating: 50, starting: true })),
  );
  assert.equal(summary.playerCard.tested, 0);
  assert.equal(summary.streakExpiresAt, new Date(2026, 10, 7).getTime());
  assert.ok(!JSON.stringify(summary).includes("earnedAt"));
});
test("publication uses immutable account revision across baseline lookup and write and does not retry conflicts", async () => {
  let scope = 1,
    release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const calls: string[] = [];
  const summary = playerProgressPublication(initialData(), drills, ledgers(), [], now);
  const active = {
    getRevision: () => scope,
    assertAccess: (captured: number) => {
      if (captured !== scope) throw Error("account changed");
    },
    call: async <T>(action: string, _body: unknown, captured: number) => {
      assert.equal(captured, 1);
      calls.push(action);
      await gate;
      return { revision: 0 } as T;
    },
  };
  const pending = publishSharedPlayerProgress(active, summary);
  scope = 2;
  release();
  await assert.rejects(pending, /account changed/);
  assert.deepEqual(calls, ["getPlayerProgressPublication"]);
  // A queued A publication that starts only after B signs in is also rejected
  // before it can fetch B's baseline or attach A's summary to B's credentials.
  calls.length = 0;
  await assert.rejects(
    publishSharedPlayerProgress(active, summary, 1),
    /account changed/,
  );
  assert.deepEqual(calls, []);
  let writes = 0;
  await assert.rejects(
    publishSharedPlayerProgress(
      {
        getRevision: () => 1,
        assertAccess: () => {},
        call: async <T>(action: string) => {
          if (action === "publishPlayerProgress") writes++;
          return { revision: 2, status: "conflict" } as T;
        },
      },
      summary,
    ),
    /another device/,
  );
  assert.equal(writes, 1);
});
test("SQL publication registry exactly matches every canonical track and maximum earned level", () => {
  const sql = readFileSync(
    new URL("../supabase/schemas/player_progress.sql", import.meta.url),
    "utf8",
  );
  const registry = JSON.parse(sql.match(/select '(\{[^\n]+\})'::jsonb/)![1]);
  assert.deepEqual(
    registry,
    Object.fromEntries(
      allAchievementTracks.map((track) => [track.id, track.targets.length]),
    ),
  );
});
test("a ledger reset or superseded source during baseline lookup cancels publication before mutation", async () => {
  let release!: () => void;
  let current = true;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const calls: string[] = [];
  const pending = publishSharedPlayerProgress(
    {
      getRevision: () => 1,
      assertAccess: () => {},
      call: async <T>(action: string) => {
        calls.push(action);
        await gate;
        return { revision: 0 } as T;
      },
    },
    playerProgressPublication(initialData(), drills, ledgers(), [], now),
    1,
    () => {
      if (!current) throw Error("source changed");
    },
  );
  current = false;
  release();
  await assert.rejects(pending, /source changed/);
  assert.deepEqual(calls, ["getPlayerProgressPublication"]);
});

test("shared card decoding accepts each uniform experience baseline alongside real measured zero", () => {
  for (const rating of [20, 30, 40, 50]) {
    const fresh = card();
    fresh.overall = rating;
    fresh.skills = fresh.skills.map((skill) => ({ ...skill, rating }));
    assert.deepEqual(parseSharedPlayerCard(fresh), fresh);
    const mixed = {
      ...fresh,
      tested: 1,
      overall: Math.round((rating * 5) / 6),
      skills: fresh.skills.map((skill, i) =>
        i === 0 ? { ...skill, rating: 0, starting: false } : skill,
      ),
    };
    assert.deepEqual(parseSharedPlayerCard(mixed), mixed);
  }
});

test("shared card decoding rejects unsupported or mixed starting baselines even with a matching average", () => {
  for (const ratings of [
    [31, 31, 31, 31, 31, 31],
    [20, 20, 20, 20, 20, 50],
    [20, 30, 40, 50, 20, 20],
  ]) {
    const value = card();
    value.skills = value.skills.map((skill, i) => ({ ...skill, rating: ratings[i] }));
    value.overall = Math.round(ratings.reduce((sum, n) => sum + n, 0) / 6);
    assert.throws(() => parseSharedPlayerCard(value), /invalid/);
  }
  const measured = card();
  const scores = [0, 1, 31, 40, 99, 100];
  measured.skills = measured.skills.map((skill, i) => ({
    ...skill,
    rating: scores[i],
    starting: false,
  }));
  measured.tested = 6;
  measured.starting = false;
  measured.overall = Math.round(scores.reduce((sum, n) => sum + n, 0) / 6);
  assert.deepEqual(parseSharedPlayerCard(measured), measured);
});
