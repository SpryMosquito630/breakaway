import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { createElement, type ReactNode } from "react";
import ts from "typescript";
import type { ShotTechnique } from "../src/domain/shotTechnique";

const { renderToStaticMarkup } = createRequire(import.meta.url)("react-dom/server") as {
  renderToStaticMarkup: (element: ReactNode) => string;
};

// Render the actual component with inert native host primitives. No player,
// provider, storage, or user recording is mounted by this output/state test.
function cueHarness(locale: "en" | "es" = "en") {
  const filename = path.resolve("src/components/ShotReviewCue.tsx");
  const module = { exports: {} as { ShotReviewCue?: any } };
  const mocks: Record<string, unknown> = {
    "react-native": {
      StyleSheet: { create: (styles: unknown) => styles },
      View: ({ children }: any) => createElement("div", null, children),
      Text: ({ children, accessibilityRole }: any) =>
        createElement(accessibilityRole === "header" ? "h3" : "p", null, children),
    },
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
  return (overrides: Record<string, unknown> = {}) =>
    renderToStaticMarkup(
      createElement(module.exports.ShotReviewCue, {
        review,
        duration: 3,
        busy: false,
        unavailable: false,
        ...overrides,
      }),
    );
}

const review: ShotTechnique = {
  source: "gemini",
  subjective: true,
  label: "AI coaching estimate",
  score: 75,
  confidence: "medium",
  shotStyle: "instep",
  summary: "Synthetic review summary",
  limitations: "Synthetic evidence only",
  categories: ["body_control", "striking_action", "follow_through"].map((id) => ({
    id: id as ShotTechnique["categories"][number]["id"],
    score: 75,
    reason: "Synthetic observation",
    timestampSeconds: 1,
  })),
  improvement: { text: "Keep your plant foot beside the ball.", timestampSeconds: 1 },
  durationSeconds: 3,
  sampledFrames: 8,
};

test("completed current review exposes its actual next-shot cue without a score or personal takeaway", () => {
  const output = cueHarness()();
  assert.match(output, /<h3>How to improve<\/h3>/);
  assert.match(output, /AI estimate/);
  assert.ok(output.includes(review.improvement!.text));
  assert.ok(!output.includes("75"));
  assert.ok(!output.includes("takeaway"));
  assert.ok(!output.includes(review.summary));
});

test("pending, failed, unavailable and replaced clip states cannot expose a retained cue", () => {
  const render = cueHarness();
  assert.notEqual(render(), "");
  assert.equal(render({ busy: true }), "");
  assert.equal(render({ unavailable: true }), "");
  assert.equal(render({ review: null }), "");
  assert.equal(render({ duration: 8 }), "");
  assert.equal(render({ review: { ...review, score: 99 } }), "");
  assert.equal(
    render({
      review: {
        ...review,
        score: null,
        confidence: "low",
        improvement: null,
        categories: review.categories.map((category) => ({ ...category, score: null })),
      },
    }),
    "",
  );
  // Settling a new review uses the new result, with no cached prior cue.
  const next = "Let your kicking leg continue after contact.";
  const settled = render({
    review: { ...review, improvement: { text: next, timestampSeconds: 2 } },
  });
  assert.ok(settled.includes(next));
  assert.ok(!settled.includes(review.improvement!.text));
});

test("Spanish labels preserve the full supplied cue", () => {
  const text = "Una indicación visible. ".repeat(25);
  const output = cueHarness("es")({
    review: { ...review, improvement: { text, timestampSeconds: 1 } },
  });
  assert.match(output, /<h3>Cómo mejorar<\/h3>/);
  assert.match(output, /Estimación de IA/);
  assert.ok(output.includes(text.trim()));
});

test("saved improvement removes unsuitable sentences without changing the coaching fact", () => {
  const text = "The player is blurry at 1.000s. Keep your plant foot beside the ball.";
  const output = cueHarness()({
    review: { ...review, improvement: { text, timestampSeconds: 1 } },
  });
  assert.ok(output.includes("Keep your plant foot beside the ball."));
  assert.doesNotMatch(output, /player|blurry|1\.000s/);
});
