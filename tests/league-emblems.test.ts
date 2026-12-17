import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { leagueTiers } from "../src/social/practiceLeague";

// Metro turns static PNG requires into bundled sources. Load their paths in Node
// so this contract checks every real file, without needing a React Native runtime.
const require = createRequire(import.meta.url);
const originalPngLoader = require.extensions[".png"];
require.extensions[".png"] = (module, filename) => {
  module.exports = filename;
};
const { leagueEmblems, lockedLeagueEmblem } = require("../src/social/leagueEmblems") as {
  leagueEmblems: Readonly<Record<string, string>>;
  lockedLeagueEmblem: string;
};
if (originalPngLoader) require.extensions[".png"] = originalPngLoader;
else delete require.extensions[".png"];

test("all nine league tiers use their most advanced bundled 512px transparent emblems", () => {
  assert.deepEqual(Object.keys(leagueEmblems), [...leagueTiers]);
  assert.equal(new Set(Object.values(leagueEmblems)).size, 9);
  for (const tier of leagueTiers) {
    const path = leagueEmblems[tier];
    assert.ok(
      path.endsWith(`/assets/leagues/divisions-v1/${tier.toLowerCase()}-iii.png`),
    );
    const bytes = readFileSync(path);
    assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
    assert.equal(bytes.readUInt32BE(16), 512, `${tier} width`);
    assert.equal(bytes.readUInt32BE(20), 512, `${tier} height`);
    assert.equal(bytes[25], 6, `${tier} keeps RGBA alpha`);
  }
});

test("locked leagues render the shared approved emblem without resolving their hidden artwork", () => {
  const source = ts.createSourceFile(
    "LeagueEmblem.tsx",
    readFileSync("src/components/LeagueEmblem.tsx", "utf8"),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const component = source.statements.find(
    (node) =>
      ts.isVariableStatement(node) &&
      node.getText(source).includes("export const LeagueEmblem ="),
  );
  assert.ok(component);
  const script = ts.transpileModule(component.getText(source).replace(/^export /, ""), {
    compilerOptions: { jsx: ts.JsxEmit.React, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const reads: string[] = [];
  for (const platform of ["web", "ios", "android"]) {
    const scope = {
      React: {
        createElement: (type: string, props: object, ...children: unknown[]) => ({
          type,
          props,
          children,
        }),
      },
      memo: (component: unknown) => component,
      Platform: { OS: platform },
      Image: "Image",
      lockedLeagueEmblem,
      leagueEmblems: new Proxy(leagueEmblems, {
        get: (target, key: string) => {
          reads.push(key);
          return target[key];
        },
      }),
    };
    const render = new Function(...Object.keys(scope), `${script}\nreturn LeagueEmblem;`)(
      ...Object.values(scope),
    );
    const locked = leagueTiers.map((tier) => render({ tier, size: 88, locked: true }));
    assert.ok(locked.every((tree) => JSON.stringify(tree) === JSON.stringify(locked[0])));
    assert.equal(reads.length, 0);
    assert.equal(locked[0].type, "Image");
    assert.equal(locked[0].props.source, lockedLeagueEmblem);
    assert.equal(locked[0].props.accessible, false);
    assert.equal(locked[0].props.accessibilityElementsHidden, true);
    assert.equal(locked[0].props.importantForAccessibility, "no");
    assert.deepEqual(locked[0].props.style, { width: 88, height: 88 });
    assert.equal(render({ tier: "Ruby", size: 144 }).props.source, leagueEmblems.Ruby);
    assert.deepEqual(reads.splice(0), ["Ruby"]);
  }
});
