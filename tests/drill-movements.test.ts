import { focusDrillReferences } from "../src/data/focus-drills";
import {
  expansionDrillReferences,
  expansionDrillMovements,
} from "../src/data/catalog-expansion";
import { test } from "node:test";
import assert from "node:assert/strict";
import { drills } from "../src/data/drills";
import { drillMovements } from "../src/data/drill-movements";
test("original ball guides and newly authored ball paths have meaningful identified directions", () => {
  const original = drills.filter(
    (d) => !focusDrillReferences[d.id] && !expansionDrillReferences[d.id],
  );
  assert.deepEqual(
    Object.keys(drillMovements).sort(),
    [...original.map((d) => d.id), ...Object.keys(expansionDrillMovements)].sort(),
  );
  for (const [id, movement] of Object.entries(drillMovements)) {
    assert.ok(
      drills.some((d) => d.id === id),
      id,
    );
    assert.ok(movement.path.startsWith("M"), id);
    assert.ok(movement.caption.length > 30, id);
  }
});
test("stationary toe taps keep the ball still and distinguish foot travel", () => {
  assert.equal(drillMovements["toe-taps"].path, "M160 95 L160 95");
  assert.ok(drillMovements["toe-taps"].footPath);
  assert.ok(drillMovements["step-over"].footPath);
});
