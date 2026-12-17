import test from "node:test";
import assert from "node:assert/strict";
import {
  initialLeagueLedger,
  leagueTiers,
  leagueTierIds,
  leagueTierForId,
  leagueTierId,
} from "../src/social/practiceLeague";

test("league tier IDs remain stable across retirement and map back to the same active tier", () => {
  assert.equal(leagueTiers.length, 9);
  assert.equal(new Set(leagueTierIds).size, leagueTiers.length);
  for (const tier of leagueTiers) assert.equal(leagueTierForId(leagueTierId(tier)), tier);
  assert.equal(leagueTierForId(4), "Sapphire");
  assert.equal(leagueTierForId(0), undefined);
});

test("a new local ledger starts without earned tiers, results or podiums", () => {
  assert.deepEqual(initialLeagueLedger(), {
    version: 1, tier: 0, topThree: 0, settledThrough: null, weeks: [],
  });
});
