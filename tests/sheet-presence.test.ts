import assert from "node:assert/strict";
import test from "node:test";
import { createSheetPresence } from "../src/domain/sheetPresence";

test("reopening during an exit keeps the newly opened sheet present", () => {
  const presence = createSheetPresence();
  const exit = presence.begin(false);
  const entrance = presence.begin(true);
  assert.equal(exit(true), false);
  assert.equal(entrance(true), false);
});

test("interrupted and obsolete exits cannot release retained content", () => {
  const presence = createSheetPresence();
  const obsolete = presence.begin(false);
  presence.cancel();
  assert.equal(obsolete(true), false);
  const latest = presence.begin(false);
  assert.equal(latest(false), false);
  assert.equal(latest(true), true);
});

test("rapid open-close-open-close only allows the final exit", () => {
  const presence = createSheetPresence();
  presence.begin(true);
  const firstExit = presence.begin(false);
  presence.begin(true);
  const finalExit = presence.begin(false);
  assert.equal(firstExit(true), false);
  assert.equal(finalExit(true), true);
});
