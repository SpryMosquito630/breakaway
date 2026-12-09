import test from "node:test";
import assert from "node:assert/strict";
import { createOwnedPlayerPair } from "../src/replays/playerPair";
test("partial player construction releases first native resource if second throws", () => {
  const released: string[] = [];
  assert.throws(
    () =>
      createOwnedPlayerPair(
        ["a", "b"],
        (uri) => {
          if (uri === "b") throw Error("native allocation");
          return uri;
        },
        () => {},
        (player) => {
          released.push(player);
        },
      ),
    /allocation/,
  );
  assert.deepEqual(released, ["a"]);
});
test("configuration failure owns and releases the failing player too", () => {
  const released: string[] = [];
  assert.throws(
    () =>
      createOwnedPlayerPair(
        ["a", "b"],
        (uri) => uri,
        (player) => {
          if (player === "b") throw Error("configuration");
        },
        (player) => {
          released.push(player);
        },
      ),
    /configuration/,
  );
  assert.deepEqual(released, ["a", "b"]);
});
test("effect cleanup is idempotent and releases both even if one release fails", () => {
  const released: string[] = [];
  const resource = createOwnedPlayerPair(
    ["a", "b"],
    (uri) => uri,
    () => {},
    (player) => {
      released.push(player);
      if (player === "a") throw Error("release failure");
    },
  );
  assert.deepEqual(resource.players, ["a", "b"]);
  resource.dispose();
  resource.dispose();
  assert.deepEqual(released, ["a", "b"]);
});
