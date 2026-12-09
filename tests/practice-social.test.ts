import test from "node:test";
import assert from "node:assert/strict";
import {
  practicePlayers,
  practicePlayerXP,
  initialLeagueLedger,
  leagueTiers,
} from "../src/social/practiceLeague";
const start = "2026-11-30T00:00:00.000Z";
test("exactly ten explicit demos have stable IDs and no real account projection", () => {
  assert.equal(practicePlayers.length, 10);
  assert.equal(new Set(practicePlayers.map((player) => player.id)).size, 10);
  for (const player of practicePlayers) {
    assert.equal(player.kind, "demo");
    assert.match(player.id, /^demo-/);
    assert.equal("followerCount" in player, false);
    assert.equal("rank" in player, false);
  }
});
test("demo XP is deterministic, paced across UTC week, and never assigned to real IDs", () => {
  const before = new Date(start),
    now = new Date("2026-12-03T18:00:00Z"),
    end = new Date("2026-12-06T23:59:59Z");
  assert.equal(practicePlayerXP("demo-01", start, before), 0);
  assert.equal(practicePlayerXP("real-uuid", start, now), 0);
  assert.ok(
    practicePlayerXP("demo-01", start, end) > practicePlayerXP("demo-01", start, now),
  );
  assert.ok(practicePlayerXP("demo-01", start, end) <= 400);
  assert.equal(
    practicePlayerXP("demo-01", start, now),
    practicePlayerXP("demo-01", start, now),
  );
});
test("demo results cannot manufacture league podiums or earned tiers", () => {
  for (const player of practicePlayers)
    practicePlayerXP(player.id, start, new Date("2026-12-07T00:00:00Z"));
  assert.equal(initialLeagueLedger().topThree, 0);
  assert.equal(initialLeagueLedger().tier, 0);
  assert.deepEqual(initialLeagueLedger().weeks, []);
  assert.equal(leagueTiers.length, 9);
});
