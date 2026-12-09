import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { leagueTiers } from "../src/social/practiceLeague";

// Metro turns static PNG requires into bundled sources. Load their paths in Node
// so this contract checks every real file, without needing a React Native runtime.
const require = createRequire(import.meta.url);
const originalPngLoader = require.extensions[".png"];
require.extensions[".png"] = (module, filename) => {
  module.exports = filename;
};
const { leagueEmblems } = require("../src/social/leagueEmblems") as {
  leagueEmblems: Readonly<Record<string, string>>;
};
if (originalPngLoader) require.extensions[".png"] = originalPngLoader;
else delete require.extensions[".png"];

test("all nine league tiers have distinct bundled 512px transparent emblems", () => {
  assert.deepEqual(Object.keys(leagueEmblems), [...leagueTiers]);
  assert.equal(new Set(Object.values(leagueEmblems)).size, 9);
  for (const tier of leagueTiers) {
    const path = leagueEmblems[tier];
    const artworkLevel = ["Amethyst", "Diamond", "Summit"].includes(tier) ? "iii" : "i";
    assert.ok(
      path.endsWith(
        `/assets/leagues/divisions-v1/${tier.toLowerCase()}-${artworkLevel}.png`,
      ),
    );
    const bytes = readFileSync(path);
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(bytes.readUInt32BE(16), 512, `${tier} width`);
    assert.equal(bytes.readUInt32BE(20), 512, `${tier} height`);
    assert.equal(bytes[25], 6, `${tier} keeps RGBA alpha`);
  }
});
