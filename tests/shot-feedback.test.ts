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
    "lucide-react-native": {
      ArrowUpRight: "ArrowUpRight",
      ArrowDownRight: "ArrowDownRight",
    },
    "./ui": {
      Button: "Button",
      useTheme: () => ({ C: { green: "green", danger: "red" }, s: {} }),
    },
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
  assert.ok(!rendered.some((node) => node.props.children === review.summary));
  const observations = rendered.filter((node) => node.type === "Pressable");
  assert.equal(observations.length, 4);
  review.categories.forEach((category, index) => {
    assert.ok(
      nodes(observations[index]).some((node) => node.props.children === category.reason),
    );
    observations[index].props.onPress();
  });
  observations[3].props.onPress();
  assert.deepEqual(view.seeks, [0.7, 1.2, 1.8, 1.8]);
  assert.ok(!rendered.some((node) => node.props.children === "How to improve"));
  const improvementArrow = nodes(observations[3]).find(
    (node) => node.type === "ArrowDownRight",
  );
  assert.equal(improvementArrow?.props.color, "red");
  assert.ok(rendered.some((node) => node.props.children === review.improvement!.text));
  const output = JSON.stringify(rendered);
  assert.ok(
    !output.includes("Good balance"),
    "mockup claims never replace actual feedback",
  );
  assert.ok(!output.includes("sampled frames"));
});

test("partial reviews keep supported observations without capture-quality commentary", () => {
  const view = feedbackHarness();
  const partial = {
    ...review,
    score: 80,
    confidence: "low",
    improvement: null,
    categories: review.categories.map((category, index) => ({
      ...category,
      score: index === 2 ? null : category.score,
      timestampSeconds: index === 2 ? null : category.timestampSeconds,
    })),
  };
  const rendered = nodes(view.render({ review: partial }));
  assert.equal(rendered.filter((node) => node.type === "Pressable").length, 2);
  assert.ok(
    !rendered.some((node) => node.props.children === review.categories[2].reason),
  );
  assert.ok(!rendered.some((node) => node.props.children === review.summary));
  assert.ok(!JSON.stringify(rendered).includes("less certain"));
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
  assert.ok(!rendered.some((node) => node.props.children === "Cómo mejorar"));
  assert.ok(rendered.some((node) => node.props.children === "Control corporal"));
  assert.ok(rendered.some((node) => node.props.children === review.categories[0].reason));
});

test("a saved all-null review never presents a completed feedback summary", () => {
  const nil = {
    ...review,
    score: null,
    confidence: "low",
    improvement: null,
    categories: review.categories.map((c) => ({ ...c, score: null })),
  };
  assert.equal(feedbackHarness().render({ review: nil }), null);
});

test("partial feedback keeps a visible improvement section without inventing unseen observations", () => {
  const partial = {
    ...review,
    score: 0,
    confidence: "low",
    improvement: null,
    categories: review.categories.map((c, i) => ({
      ...c,
      score: i === 0 ? 0 : null,
      timestampSeconds: i === 0 ? c.timestampSeconds : null,
    })),
  };
  const rendered = nodes(feedbackHarness("es").render({ review: partial }));
  assert.equal(rendered.filter((n) => n.type === "Pressable").length, 1);
  assert.ok(
    rendered.some(
      (n) => n.props.children === "Analiza de nuevo para obtener una mejora específica.",
    ),
  );
});

test("explicit evidence-linked strengths and improvement are separate and directly visible", () => {
  const strengths = [
    {
      categoryId: "body_control",
      text: "You keep your standing knee stable.",
      timestampSeconds: 0.7,
    },
  ];
  const rendered = nodes(feedbackHarness().render({ review: { ...review, strengths } }));
  for (const text of [strengths[0].text, review.improvement!.text])
    assert.ok(rendered.some((n) => n.props.children === text));
  for (const heading of ["What you did well", "How to improve"])
    assert.ok(!rendered.some((n) => n.props.children === heading));
  assert.equal(rendered.filter((n) => n.type === "ArrowUpRight").length, 1);
  assert.equal(rendered.filter((n) => n.type === "ArrowDownRight").length, 1);
  assert.ok(!JSON.stringify(rendered).includes("Your feedback"));
  assert.ok(!rendered.some((n) => n.props.children === review.categories[1].reason));
});

test("saved three-strength feedback shows two positives and one improvement with exact seeks", () => {
  const strengths = review.categories.map((category, index) => ({
    categoryId: category.id,
    text: [
      "You keep your standing knee stable.",
      "You coordinate your striking action.",
      "You recover your balance after the shot.",
    ][index],
    timestampSeconds: category.timestampSeconds!,
  }));
  const view = feedbackHarness();
  const rendered = nodes(view.render({ review: { ...review, strengths } }));
  const buttons = rendered.filter((n) => n.type === "Pressable");
  assert.equal(buttons.length, 3);
  assert.equal(rendered.filter((n) => n.type === "ArrowUpRight").length, 2);
  assert.equal(rendered.filter((n) => n.type === "ArrowDownRight").length, 1);
  for (const arrow of rendered.filter((n) => n.type === "ArrowUpRight"))
    assert.equal(arrow.props.color, "green");
  assert.equal(rendered.find((n) => n.type === "ArrowDownRight")?.props.color, "red");
  assert.deepEqual(
    buttons.map((n) => n.props.accessibilityLabel),
    [strengths[0].text, strengths[1].text, review.improvement!.text],
  );
  assert.ok(!rendered.some((n) => n.props.children === strengths[2].text));
  buttons.forEach((n) => n.props.onPress());
  assert.deepEqual(view.seeks, [0.7, 1.2, 1.8]);
  assert.equal(strengths.length, 3, "saved provider evidence stays intact");
});

test("strength filtering precedes the two-positive limit without inventing partial feedback", () => {
  const strengths = [
    { categoryId: "body_control", text: "The player was blurry.", timestampSeconds: 0.7 },
    {
      categoryId: "striking_action",
      text: "You coordinate your striking action.",
      timestampSeconds: 1.2,
    },
    {
      categoryId: "follow_through",
      text: "You recover your balance.",
      timestampSeconds: 1.8,
    },
  ];
  const view = feedbackHarness();
  const filtered = nodes(view.render({ review: { ...review, strengths } }));
  assert.equal(filtered.filter((n) => n.type === "ArrowUpRight").length, 2);
  assert.equal(filtered.filter((n) => n.type === "ArrowDownRight").length, 1);
  for (const count of [0, 1]) {
    const partial = {
      ...review,
      score: 85,
      confidence: "low",
      categories: review.categories.map((c, i) =>
        i === 0 ? c : { ...c, score: null, timestampSeconds: null },
      ),
      strengths: count
        ? [
            {
              categoryId: "body_control",
              text: "You keep your standing knee stable.",
              timestampSeconds: 0.7,
            },
          ]
        : [],
      improvement: { text: "Keep your standing knee soft.", timestampSeconds: 0.7 },
    };
    const rendered = nodes(view.render({ review: partial }));
    assert.equal(rendered.filter((n) => n.type === "ArrowUpRight").length, count);
    assert.equal(rendered.filter((n) => n.type === "ArrowDownRight").length, 1);
    assert.equal(rendered.filter((n) => n.type === "Pressable").length, count + 1);
    assert.ok(!rendered.some((n) => n.props.children === review.categories[1].reason));
  }
});

test("saved reports never expose timestamps, third-person player prose or capture excuses", () => {
  const original = {
    ...review,
    summary: "At 17.000s the player is blurry.",
    categories: review.categories.map((c) => ({
      ...c,
      reason:
        "At 1.200s the player moves. It was not captured clearly. It was blurry. You keep your body steady.",
    })),
    improvement: {
      text: "At 1.8 seconds the player follows through. Keep your standing knee soft.",
      timestampSeconds: 1.8,
    },
  };
  const rendered = nodes(feedbackHarness().render({ review: original }));
  const display = rendered
    .flatMap((node) => [
      node.props.accessibilityLabel,
      typeof node.props.children === "string" ? node.props.children : "",
    ])
    .join(" ");
  assert.doesNotMatch(
    display,
    /17\.000|1\.200|seconds|player|blurry|captured|Your feedback/i,
  );
  assert.match(display, /You keep your body steady/);
  assert.match(display, /Keep your standing knee soft/);
  assert.equal(original.categories[0].timestampSeconds, 0.7);
  assert.match(original.categories[0].reason, /player/);
});

test("no observed strength or missing historical advice never creates generic coaching", () => {
  const noStrengths = nodes(
    feedbackHarness().render({ review: { ...review, strengths: [] } }),
  );
  assert.ok(!noStrengths.some((n) => n.props.children === "What you did well"));
  const rendered = nodes(
    feedbackHarness().render({ review: { ...review, improvement: null } }),
  );
  assert.ok(!rendered.some((n) => n.props.children === "What you did well"));
  assert.ok(!rendered.some((n) => n.props.children === "How to improve"));
  assert.ok(
    rendered.some(
      (n) => n.props.children === "Analyze again for a specific improvement.",
    ),
  );
});

test("missing or filtered legacy advice offers an explicit refresh action with disabled state", () => {
  for (const improvement of [
    null,
    { text: "The player was blurry at 1.800s.", timestampSeconds: 1.8 },
  ]) {
    let calls = 0;
    const rendered = nodes(
      feedbackHarness().render({
        review: { ...review, improvement },
        onRefreshFeedback: () => calls++,
      }),
    );
    const button = rendered.find(
      (n) => n.type === "Button" && n.props.label === "Try analysis again",
    );
    assert.ok(button);
    assert.equal(calls, 0);
    button.props.onPress();
    assert.equal(calls, 1);
    const disabled = nodes(
      feedbackHarness().render({
        review: { ...review, improvement },
        onRefreshFeedback: () => calls++,
        refreshFeedbackDisabled: true,
      }),
    ).find((n) => n.type === "Button");
    assert.equal(disabled.props.disabled, true);
  }
});
