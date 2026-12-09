import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import {
  mediaLimitCopies,
  mediaDescriptionCopies,
  presentMediaLimit,
  presentMediaDescription,
} from "../src/i18n/mediaCopy";
function authored(field: string) {
  const values = new Set<string>();
  for (const file of [
    "drill-demos.ts",
    "drill-direct-demos.ts",
    "drill-online-demos.ts",
  ]) {
    const source = ts.createSourceFile(
      file,
      readFileSync(new URL(`../src/data/${file}`, import.meta.url), "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    function visit(node: ts.Node) {
      if (
        ts.isPropertyAssignment(node) &&
        (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
        node.name.text === field &&
        ts.isStringLiteralLike(node.initializer)
      )
        values.add(node.initializer.text);
      ts.forEachChild(node, visit);
    }
    visit(source);
  }
  return [...values].sort();
}
test("all authored media limits and accessibility descriptions have exact guarded viewer copy without pipeline prose", () => {
  for (const [field, copies] of [
    ["limit", mediaLimitCopies],
    ["description", mediaDescriptionCopies],
  ] as const) {
    assert.deepEqual(Object.keys(copies).sort(), authored(field));
    for (const copy of Object.values(copies))
      for (const locale of ["en", "es"] as const) {
        assert.ok(copy[locale].length > 0);
        assert.doesNotMatch(
          copy[locale],
          /\b(ffmpeg|storyboard|fps|QA|downloaded|research)\b/i,
        );
      }
  }
});
test("media display retains actionable weaker-foot, spacing/count and external-example differences", () => {
  const limit =
    "Source uses four inside touches; learner practice asks three. Actual stop technique is the same.";
  assert.match(presentMediaLimit(limit, "en"), /four.+three/);
  assert.match(presentMediaLimit(limit, "es"), /cuatro.+tres/);
  const weaker =
    "Source demonstrates both feet, without the learner walk-around reset. For weaker-foot practice use your less comfortable foot; demonstrator dominance is unknown.";
  assert.match(presentMediaLimit(weaker, "es"), /menos hábil/);
  for (const value of ["My private caption {count} $&", "A newly imported video"]) {
    assert.equal(presentMediaLimit(value, "es"), value);
    assert.equal(presentMediaDescription(value, "es"), value);
  }
});
