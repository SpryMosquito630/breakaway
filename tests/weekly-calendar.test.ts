import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import test from "node:test";
import ts from "typescript";
import { days } from "../src/domain/model";
import { localDateKey } from "../src/domain/planning";
import { weekdayLabel } from "../src/i18n/domainLabels";
import { presentation } from "../src/i18n/presentation";
import { template } from "../src/i18n/templates";
import type { ScheduleOverride } from "../src/domain/trainingSchedule";

type Element = {
  type: string;
  props: Record<string, any>;
  children: unknown[];
};
function elements(node: unknown): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!node || typeof node !== "object" || !("type" in node)) return [];
  const element = node as Element;
  return [element, ...element.children.flatMap(elements)];
}
function style(node: Element) {
  return Object.assign({}, ...[node.props.style].flat().filter(Boolean));
}
const palette = {
  ink: "ink",
  muted: "muted",
  line: "line",
  green: "green",
  bg: "bg",
  onPrimary: "onPrimary",
};
// Execute the actual calendar with inert native elements. This checks rendered
// state/semantics without mounting storage or changing an owner's schedule.
function render(
  props: {
    now?: Date;
    scheduledDays?: string[];
    scheduleOverrides?: ScheduleOverride[];
    matchDays?: string[];
    completedDays?: string[];
    onEdit?: () => void;
  } = {},
  locale: "en" | "es" = "en",
) {
  const filename = path.resolve("src/components/WeeklyCalendar.tsx");
  const module = { exports: {} as { WeeklyCalendar?: any } };
  const jsx = (type: string, props: Record<string, any>) => ({
    type,
    props: props ?? {},
    children: [props?.children].flat(),
  });
  const mocks: Record<string, unknown> = {
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      StyleSheet: { create: (styles: unknown) => styles },
    },
    "lucide-react-native": { Check: "Check", Flag: "Flag" },
    "../theme/ThemeProvider": { useTheme: () => ({ C: palette }) },
    "../i18n/LocaleProvider": {
      useLocale: () => ({
        locale,
        text: (value: Parameters<typeof presentation>[0]) => presentation(value, locale),
      }),
    },
    "../i18n/domainLabels": { weekdayLabel },
    "../i18n/templates": { template },
    "../domain/planning": { localDateKey },
    "../domain/model": { days },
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
  return module.exports.WeeklyCalendar!({
    now: new Date(2026, 11, 8, 12),
    scheduledDays: [],
    completedDays: [],
    count: 0,
    target: 3,
    onEdit: () => {},
    ...props,
  }) as Element;
}
function cells(tree: Element) {
  return (tree.children[0] as Element).children as Element[];
}
function status(cell: Element) {
  const nodes = elements(cell);
  if (nodes.some((node) => node.type === "Check")) return "completed";
  if (nodes.some((node) => node.type === "Flag")) return "match";
  if (nodes.some((node) => style(node).width === 12 && style(node).height === 2))
    return "planned";
  return "rest";
}

test("planned, match and rest use distinct shapes while only today has a date circle", () => {
  const tree = render({ scheduledDays: ["Mon", "Tue", "Sat"], matchDays: ["Sat"] });
  assert.deepEqual(cells(tree).map(status), [
    "planned",
    "planned",
    "rest",
    "rest",
    "rest",
    "match",
    "rest",
  ]);
  cells(tree).forEach((cell, index) => {
    const date = cell.children[1] as Element;
    assert.equal(style(date).backgroundColor, index === 1 ? palette.line : "transparent");
    assert.equal(style(date).borderColor, "transparent");
    const cue = elements(cell).find((node) => node.props.accessibilityElementsHidden);
    if (cue) {
      assert.equal(cue.props.accessible, false);
      assert.equal(cue.props.importantForAccessibility, "no-hide-descendants");
    }
  });
});

test("date overrides and completed precedence match the spoken seven-day description", () => {
  const tree = render({
    scheduledDays: ["Mon", "Wed", "Fri"],
    scheduleOverrides: [
      { date: "2026-12-07", kind: "rest" },
      { date: "2026-12-08", kind: "train" },
      { date: "2026-12-10", kind: "train" },
      { date: "2026-12-06", kind: "rest" },
    ],
    matchDays: ["Thu", "Sat"],
    completedDays: ["Wed", "Sat", "Sun"],
  });
  assert.deepEqual(cells(tree).map(status), [
    "rest",
    "planned",
    "completed",
    "match",
    "planned",
    "completed",
    "completed",
  ]);
  const label = tree.props.accessibilityLabel;
  for (const [day, state] of [
    [7, "rest day"],
    [8, "today, planned"],
    [9, "completed"],
    [10, "match"],
    [11, "planned"],
    [12, "completed"],
    [13, "completed"],
  ]) {
    assert.ok(label.includes(`December ${day}, ${state}`), label);
  }
});

test("one accessible calendar action retains the weekly planner callback in English and Spanish", () => {
  for (const locale of ["en", "es"] as const) {
    let presses = 0;
    const tree = render({ matchDays: ["Sat"], onEdit: () => presses++ }, locale);
    assert.equal(tree.props.accessibilityRole, "button");
    assert.equal(elements(tree).filter((node) => node.type === "Pressable").length, 1);
    assert.equal(elements(tree).filter((node) => node.props.onPress).length, 1);
    assert.ok(
      tree.props.accessibilityLabel.includes(locale === "en" ? "match" : "partido"),
    );
    assert.ok(
      tree.props.accessibilityLabel.includes(locale === "en" ? "rest day" : "descanso"),
    );
    assert.equal(
      tree.props.accessibilityHint,
      presentation("Opens your training schedule preferences", locale),
    );
    tree.props.onPress();
    assert.equal(presses, 1);
    const labels = cells(tree).map((cell) => cell.children[0] as Element);
    assert.deepEqual(
      labels.map((label) => label.children[0]),
      days.map((day) => weekdayLabel(day, locale)),
    );
    assert.ok(
      labels.every(
        (label) => label.props.numberOfLines === 1 && style(label).maxWidth === "100%",
      ),
    );
    assert.ok(
      cells(tree).every(
        (cell) => style(cell).minWidth === 0 && style(cell).paddingBottom >= 14,
      ),
    );
  }
});

test("week dates remain local through late evenings, DST and year boundaries", () => {
  const previous = process.env.TZ;
  process.env.TZ = "America/Los_Angeles";
  try {
    for (const [now, expected, todayIndex] of [
      [new Date("2026-12-08T07:30:00Z"), [7, 8, 9, 10, 11, 12, 13], 0],
      [new Date(2026, 2, 8, 0, 30), [2, 3, 4, 5, 6, 7, 8], 6],
      [new Date(2026, 11, 31, 23, 30), [28, 29, 30, 31, 1, 2, 3], 3],
    ] as const) {
      const tree = render({ now });
      assert.deepEqual(
        cells(tree).map(
          (cell) => elements(cell).filter((node) => node.type === "Text")[1].children[0],
        ),
        expected,
      );
      assert.equal(
        cells(tree).findIndex(
          (cell) => style(cell.children[1] as Element).backgroundColor === palette.line,
        ),
        todayIndex,
      );
    }
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});
