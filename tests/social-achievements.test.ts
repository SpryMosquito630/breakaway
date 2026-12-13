import test from "node:test";
import assert from "node:assert/strict";
import { initialData, type History } from "../src/domain/model";
import { drills } from "../src/data/drills";
import {
  currentLeagueWeek,
  deriveAchievements,
  weeklyPractice,
} from "../src/social/achievements";
import {
  initialAwardLedger,
  recordAwards,
  restoreAwardLedger,
  withAwardLedger,
} from "../src/social/awardLedger";
import {
  achievementRequirement,
  achievementTier,
  achievementTitle,
  socialCopy,
} from "../src/i18n/social";
const now = new Date("2026-12-03T18:00:00Z");
function session(id: string, date = "2026-12-02T18:00:00Z", seconds = 300): History {
  return {
    id,
    date,
    seconds,
    done: 1,
    total: 1,
    skipped: 0,
    completed: true,
    drills: [{ id: drills[0].id, version: 1, difficulty: 1, seconds, status: "done" }],
  };
}
test("trophies credit recorded training within budgets and ignore skipped, duplicate and future work", () => {
  const data = initialData();
  const valid = session("valid");
  data.history = [
    valid,
    valid,
    { ...session("future", "2026-12-04T18:00:00Z") },
    { ...session("budget"), seconds: 20 },
    { ...session("skipped"), drills: [{ ...valid.drills![0], status: "skipped" }] },
    { ...session("partial"), drills: [{ ...valid.drills![0], status: "partial" }] },
  ];
  const awards = deriveAchievements(data, drills, now);
  assert.equal(awards.length, 24);
  assert.equal(awards.filter((item) => item.earnedAt).length, 4);
  assert.equal(awards.find((item) => item.id === "drills:1")?.value, 3);
  assert.equal(
    awards.find((item) => item.id === "minutes:5")?.earnedAt,
    new Date(valid.date).toISOString(),
  );
  assert.equal(awards.find((item) => item.id === "drills:10")?.earnedAt, null);
});
test("tier date is first threshold crossing; newest earned trophies lead the strip", () => {
  const data = initialData();
  data.history = Array.from({ length: 10 }, (_, i) =>
    session(`session-${i}`, new Date(Date.UTC(2026, 10, 20 + i, 18)).toISOString(), 60),
  );
  const awards = deriveAchievements(data, drills, now);
  assert.equal(
    awards.find((item) => item.id === "drills:10")?.earnedAt,
    "2026-11-29T18:00:00.000Z",
  );
  assert.equal(awards[0].earnedAt, "2026-11-29T18:00:00.000Z");
  assert.ok(
    awards.findIndex((item) => !item.earnedAt) >
      awards.findLastIndex((item) => !!item.earnedAt),
  );
  assert.deepEqual(deriveAchievements(data, drills, now), awards);
});
test("earned ledger survives an older history restore, sanitizes storage and resets explicitly", () => {
  const data = initialData();
  data.history = [session("earned")];
  const earned = deriveAchievements(data, drills, now);
  const ledger = recordAwards(initialAwardLedger(), earned);
  const restored = restoreAwardLedger(JSON.parse(JSON.stringify(ledger)));
  const older = deriveAchievements(initialData(), drills, now);
  assert.equal(
    withAwardLedger(older, restored).filter((item) => item.earnedAt).length,
    4,
  );
  assert.equal(
    withAwardLedger(older, initialAwardLedger()).filter((item) => item.earnedAt).length,
    0,
  );
  assert.deepEqual(recordAwards(restored, older), restored);
  assert.deepEqual(
    restoreAwardLedger({
      version: 1,
      earned: {
        "drills:1": "invalid",
        "evil:2": now.toISOString(),
        "days:3": "2999-01-01T00:00:00Z",
      },
    }),
    initialAwardLedger(),
  );
});
test("weekly XP rolls at Monday UTC and never turns local history into a global rank", () => {
  const data = initialData();
  data.history = [
    session("sunday", "2026-11-29T23:59:59Z", 60),
    session("monday", "2026-11-30T00:00:00Z", 60),
    session("sunday-next", "2026-12-06T23:59:59Z", 60),
    session("next-week", "2026-12-07T00:00:00Z", 60),
  ];
  const end = new Date("2026-12-07T00:00:00Z");
  assert.deepEqual(currentLeagueWeek(now), {
    start: "2026-11-30T00:00:00.000Z",
    end: "2026-12-07T00:00:00.000Z",
  });
  assert.equal(weeklyPractice(data, drills, new Date(end.getTime() - 1)).xp, 24);
  assert.equal(weeklyPractice(data, drills, end).xp, 12);
  assert.equal(weeklyPractice(data, drills, now).xp, 12);
});
test("daily XP cap and completed-only minutes agree with actual event accounting", () => {
  const data = initialData();
  data.history = Array.from({ length: 40 }, (_, i) => session(String(i), undefined, 60));
  assert.equal(weeklyPractice(data, drills, now).xp, 200);
  const awards = deriveAchievements(data, drills, now);
  assert.equal(awards.find((item) => item.id === "minutes:60")?.value, 40);
  assert.equal(awards.find((item) => item.id === "days:3")?.value, 1);
});
test("every trophy tier and its unlock requirement has Spanish presentation", () => {
  const items = deriveAchievements(initialData(), drills, now);
  for (const item of items) {
    assert.notEqual(achievementTitle(item, "es"), achievementTitle(item, "en"));
    assert.notEqual(
      achievementRequirement(item, "es"),
      achievementRequirement(item, "en"),
    );
    assert.notEqual(achievementTier(item.tier, "es"), achievementTier(item.tier, "en"));
  }
  assert.equal(socialCopy("following", "es"), "Siguiendo");
});

test("current owner's private cloud unlocks merge without mutating the device award ledger", async () => {
  const { mergeSharedAchievements } = await import("../src/social/awardLedger");
  const empty = deriveAchievements(initialData(), drills, now);
  const shared = [
    {
      id: "drills:1",
      kind: "drills",
      target: 1,
      value: 1,
      earnedAt: "2026-12-01T10:00:00Z",
    },
  ];
  const result = mergeSharedAchievements(empty, shared, now);
  assert.equal(
    result.find((item) => item.id === "drills:1")?.earnedAt,
    "2026-12-01T10:00:00.000Z",
  );
  assert.equal(empty.find((item) => item.id === "drills:1")?.earnedAt, null);
  assert.equal(
    mergeSharedAchievements(empty, [], now).find((item) => item.id === "drills:1")
      ?.earnedAt,
    null,
  );
  assert.equal(
    mergeSharedAchievements(
      empty,
      [{ ...shared[0], earnedAt: "2999-01-01T00:00:00Z" }],
      now,
    ).find((item) => item.id === "drills:1")?.earnedAt,
    null,
  );
  assert.equal(
    mergeSharedAchievements(empty, [{ ...shared[0], kind: "days" }], now).find(
      (item) => item.id === "drills:1",
    )?.earnedAt,
    null,
  );
});
