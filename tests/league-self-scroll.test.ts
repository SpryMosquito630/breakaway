import test from "node:test";
import assert from "node:assert/strict";
import {
  createLeagueSelfScrollController,
  leagueSelfScrollKey,
  leagueSelfScrollOffset,
} from "../src/social/leagueSelfScroll";
import { createLeaguePreview } from "../src/social/leaguePreview";

test("centering uses measured variable row heights and clamps at both list edges", () => {
  assert.equal(leagueSelfScrollOffset({ y: 910, height: 146 }, 600, 2200), 683);
  assert.equal(leagueSelfScrollOffset({ y: 8, height: 146 }, 600, 2200), 0);
  assert.equal(leagueSelfScrollOffset({ y: 2040, height: 152 }, 600, 2200), 1600);
  assert.equal(leagueSelfScrollOffset({ y: 8, height: 146 }, 600, 200), 0);
});

test("alignment waits for all layout measurements regardless of their arrival order", () => {
  const setters = ["row", "viewport", "content"] as const;
  for (const order of [setters, ["content", "row", "viewport"] as const]) {
    const controller = createLeagueSelfScrollController({ enabled: true, focused: true });
    const offsets: number[] = [];
    const align = () => controller.align((y) => (offsets.push(y), true));
    for (const [index, measurement] of order.entries()) {
      if (measurement === "row") controller.setSelfLayout({ y: 910, height: 146 });
      if (measurement === "viewport") controller.setViewportHeight(600);
      if (measurement === "content") controller.setContentHeight(2200);
      align();
      assert.equal(offsets.length, index === 2 ? 1 : 0);
    }
    assert.deepEqual(offsets, [683]);
  }
});

test("refresh and later layout changes preserve the user's list position", () => {
  const controller = createLeagueSelfScrollController({ enabled: true, focused: true });
  const offsets: number[] = [];
  const scrollTo = (y: number) => (offsets.push(y), true);
  controller.setSelfLayout({ y: 700, height: 100 });
  controller.setViewportHeight(500);
  controller.setContentHeight(1900);
  controller.align(scrollTo);
  controller.setSelfLayout({ y: 1000, height: 150 });
  controller.setContentHeight(2000);
  controller.setViewportHeight(450);
  controller.align(scrollTo);
  assert.deepEqual(offsets, [500]);
});

test("a manual drag before layout finishes cancels this entry's automatic scroll", () => {
  const controller = createLeagueSelfScrollController({ enabled: true, focused: true });
  controller.setSelfLayout({ y: 700, height: 100 });
  controller.beginDrag();
  controller.setViewportHeight(500);
  controller.setContentHeight(1900);
  controller.align(() => assert.fail("must not interrupt a user's scroll"));
});

test("a new navigation entry aligns once; remaining focused for a local profile does not", () => {
  const controller = createLeagueSelfScrollController({ enabled: true, focused: true });
  const offsets: number[] = [];
  const scrollTo = (y: number) => (offsets.push(y), true);
  controller.setSelfLayout({ y: 700, height: 100 });
  controller.setViewportHeight(500);
  controller.setContentHeight(1900);
  controller.align(scrollTo);
  controller.setFocused(true);
  controller.align(scrollTo);
  assert.deepEqual(offsets, [500]);
  controller.setFocused(false);
  controller.align(() => assert.fail("must not scroll a background screen"));
  controller.setFocused(true);
  controller.align(scrollTo);
  controller.align(scrollTo);
  assert.deepEqual(offsets, [500, 500]);
});

test("missing or stale measurements and an unattached scroll ref do not consume alignment", () => {
  const controller = createLeagueSelfScrollController({ enabled: true, focused: true });
  controller.setSelfLayout({ y: 700, height: 100 });
  controller.setViewportHeight(500);
  controller.setContentHeight(600);
  controller.align(() => assert.fail("content has not finished laying out"));
  controller.setContentHeight(1900);
  controller.align(() => false);
  const offsets: number[] = [];
  controller.align((y) => (offsets.push(y), true));
  assert.deepEqual(offsets, [500]);
  assert.equal(leagueSelfScrollOffset({ y: NaN, height: 100 }, 500, 1900), null);
});

test("only real row identity and owner/cohort/week changes reset an alignment session", () => {
  const { league, selfId } = createLeaguePreview();
  const key = leagueSelfScrollKey(league, selfId);
  assert.ok(key);
  assert.equal(leagueSelfScrollKey({ ...league, personalXp: 999 }, selfId), key);
  assert.notEqual(
    leagueSelfScrollKey({ ...league, cohortId: "new-cohort" }, selfId),
    key,
  );
  assert.notEqual(leagueSelfScrollKey({ ...league, start: "2026-12-14" }, selfId), key);
  assert.notEqual(leagueSelfScrollKey(league, league.items[0].player.id), key);
  assert.equal(leagueSelfScrollKey(league, "absent-player"), null);
  assert.equal(leagueSelfScrollKey(league), null);
  assert.equal(leagueSelfScrollKey(null, selfId), null);
  assert.equal(leagueSelfScrollKey({ ...league, status: "unranked" }, selfId), null);
  const disabled = createLeagueSelfScrollController({ enabled: false, focused: true });
  disabled.setSelfLayout({ y: 700, height: 100 });
  disabled.setViewportHeight(500);
  disabled.setContentHeight(1900);
  disabled.align(() => assert.fail("cannot align an absent self row"));
});
