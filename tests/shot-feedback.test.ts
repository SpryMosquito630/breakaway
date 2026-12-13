import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import type { ShotTechnique } from "../src/domain/shotTechnique";

function feedbackHarness(locale: "en" | "es" = "en") {
  const filename = path.resolve("src/components/ShotFeedback.tsx");
  const module = { exports: {} as { ShotFeedback: any } };
  const jsx = (type: unknown, props: any) => ({ type, props });
  const mocks: Record<string, unknown> = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      StyleSheet: { create: (styles: object) => styles },
    },
    "lucide-react-native": { ArrowUpRight: "ArrowUpRight" },
    "./ui": { useTheme: () => ({ C: {}, s: {} }) },
    "../i18n/LocaleProvider": { useLocale: () => ({ locale }) },
  };
  const code = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  new Function("require", "module", "exports", code)(
    (specifier: string) => mocks[specifier] ?? createRequire(filename)(specifier),
    module,
    module.exports,
  );
  const seeks: number[] = [];
  return {
    seeks,
    render: (overrides: Record<string, unknown> = {}) =>
      module.exports.ShotFeedback({
        review,
        duration: 3,
        busy: false,
        unavailable: false,
        onSeek: (time: number) => seeks.push(time),
        ...overrides,
      }),
  };
}
function nodes(node: any): any[] {
  return !node || typeof node !== "object" || !node.props
    ? []
    : [node, ...[node.props.children].flat(5).flatMap(nodes)];
}
const review: ShotTechnique = {
  source: "openai",
  subjective: true,
  label: "AI coaching estimate",
  score: 75,
  confidence: "medium",
  shotStyle: "instep",
  summary: "Your standing leg stays steady; the strike finishes across your body.",
  limitations: "The ball is briefly obscured.",
  categories: [
    {
      id: "body_control",
      score: 85,
      reason: "Your standing knee remains stable at contact.",
      timestampSeconds: 0.7,
    },
    {
      id: "striking_action",
      score: 75,
      reason: "Your ankle turns inward before contact; hold it firm.",
      timestampSeconds: 1.2,
    },
    {
      id: "follow_through",
      score: 65,
      reason: "The kicking foot finishes across your body; continue toward the target.",
      timestampSeconds: 1.8,
    },
  ],
  improvement: { text: "Continue toward the target.", timestampSeconds: 1.8 },
  durationSeconds: 3,
  sampledFrames: 8,
};

test("feedback renders the actual response and seeks each provider-linked observation", () => {
  const view = feedbackHarness();
  const rendered = nodes(view.render());
  assert.ok(rendered.some((node) => node.props.children === review.summary));
  const observations = rendered.filter((node) => node.type === "Pressable");
  assert.equal(observations.length, 3);
  review.categories.forEach((category, index) => {
    assert.ok(
      nodes(observations[index]).some((node) => node.props.children === category.reason),
    );
    observations[index].props.onPress();
  });
  assert.deepEqual(view.seeks, [0.7, 1.2, 1.8]);
  const output = JSON.stringify(rendered);
  assert.ok(
    !output.includes("Good balance"),
    "mockup claims never replace actual feedback",
  );
  assert.ok(!output.includes("sampled frames"));
});

test("two linked observations stay two; unscored feedback never invents another tip or score", () => {
  const view = feedbackHarness();
  const partial = {
    ...review,
    score: null,
    confidence: "low",
    improvement: null,
    categories: review.categories.map((category, index) => ({
      ...category,
      score: null,
      timestampSeconds: index === 2 ? null : category.timestampSeconds,
    })),
  };
  const rendered = nodes(view.render({ review: partial }));
  assert.equal(rendered.filter((node) => node.type === "Pressable").length, 2);
  assert.ok(
    !rendered.some((node) => node.props.children === review.categories[2].reason),
  );
  assert.ok(rendered.some((node) => node.props.children === review.summary));
});

test("pending, unavailable, invalid and other-clip responses cannot display stale feedback", () => {
  const view = feedbackHarness();
  for (const overrides of [
    { busy: true },
    { unavailable: true },
    { review: null },
    { duration: 8 },
    { review: { ...review, score: 99 } },
  ])
    assert.equal(view.render(overrides), null);
});

test("Spanish translates interface labels while retaining provider observations verbatim", () => {
  const rendered = nodes(feedbackHarness("es").render());
  assert.ok(rendered.some((node) => node.props.children === "Tus comentarios"));
  assert.ok(rendered.some((node) => node.props.children === "Control corporal"));
  assert.ok(rendered.some((node) => node.props.children === review.categories[0].reason));
});
