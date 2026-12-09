import assert from "node:assert/strict";
import test from "node:test";
import { drillTarget } from "../src/domain/targets";
import { drills } from "../src/data/drills";
import { drillInstructions } from "../src/data/drill-instruction";
import { drillMovements } from "../src/data/drill-movements";
import { keeperDrills } from "../src/domain/training";
import type { Drill } from "../src/domain/model";
import { drillContentEs } from "../src/i18n/drillContent.es";
import {
  presentDrill,
  presentDrillTarget,
  presentDrillInstruction,
  presentDrillMovement,
} from "../src/i18n/presentDrill";

const catalog = [...drills, ...keeperDrills];
const fields = ["cue", "tip"] as const;
const numbers = (text: string) => text.match(/\d+/g) ?? [];

function verifyCopy(en: string, es: string, context: string) {
  assert.notEqual(es, en, context);
  assert.ok(es.trim(), context);
  assert.deepEqual(
    numbers(es),
    numbers(en),
    `${context}: all timed durations, repetitions and rest counts preserved`,
  );
}

test("all 100 authored drills and 300 stages have complete Spanish presentation", () => {
  assert.equal(catalog.length, 100);
  assert.equal(new Set(catalog.map((d) => d.id)).size, 100);
  let stages = 0;
  for (const original of catalog) {
    const frozen = JSON.stringify(original);
    assert.equal(presentDrill(original, "en"), original);
    const localized = presentDrill(original, "es");
    verifyCopy(original.name, localized.name, `${original.id}.name`);
    for (const field of fields)
      verifyCopy(original[field], localized[field], `${original.id}.${field}`);
    original.steps.forEach((step, index) =>
      verifyCopy(step, localized.steps[index], `${original.id}.steps.${index}`),
    );
    assert.equal(original.variants?.length, 3);
    for (const variant of original.variants ?? []) {
      stages++;
      const adapted = { ...original, ...variant };
      const view = presentDrill(adapted, "es") as Drill & {
        target: string;
        label: string;
      };
      verifyCopy(
        variant.target,
        view.target,
        `${original.id}.${variant.difficulty}.target`,
      );
      verifyCopy(variant.label, view.label, `${original.id}.${variant.difficulty}.label`);
      variant.steps.forEach((step, index) =>
        verifyCopy(
          step,
          view.steps[index],
          `${original.id}.${variant.difficulty}.steps.${index}`,
        ),
      );
      const presentedVariant = localized.variants!.find(
        (v) => v.difficulty === variant.difficulty,
      )!;
      assert.deepEqual(presentedVariant.steps, view.steps);
      assert.equal(presentedVariant.target, view.target);
      assert.equal(view.id, original.id);
      assert.equal(view.difficulty, variant.difficulty);
      assert.equal(view.version, original.version);
      assert.equal(view.skill, original.skill);
      assert.deepEqual(view.gear, original.gear);
      assert.equal(view.space, original.space);
      assert.equal(view.level, original.level);
    }
    assert.equal(JSON.stringify(original), frozen, `${original.id} source is immutable`);
  }
  assert.equal(stages, 300);
});

test("dictionary tracks exact authored drill text without missing or stale entries", () => {
  const used = new Set<string>();
  for (const drill of catalog) {
    used.add(drill.name);
    for (const content of [drill, ...(drill.variants ?? [])]) {
      used.add(content.cue);
      used.add(content.tip);
      content.steps.forEach((s) => used.add(s));
      if ("target" in content) {
        used.add(content.target);
        used.add(content.label);
      }
    }
  }
  assert.deepEqual(new Set(Object.keys(drillContentEs)), used);
  for (const source of used) verifyCopy(source, drillContentEs[source], source);
});

test("custom, renamed, stale revisions and edited snapshot content remain verbatim", () => {
  const original = drills[0];
  const custom = { ...original, id: "custom-123" };
  assert.equal(presentDrill(custom, "es"), custom);
  const revision = { ...original, version: (original.version ?? 1) + 1 };
  assert.equal(presentDrill(revision, "es"), revision);
  const edited = {
    ...original,
    name: "My own title",
    cue: "My own cue",
    tip: "My own tip",
    steps: ["My own step", ...original.steps.slice(1)],
    variants: original.variants?.map((v) => ({
      ...v,
      target: "My own target",
      label: "My label",
    })),
  };
  const view = presentDrill(edited, "es");
  assert.equal(view.name, edited.name);
  assert.equal(view.cue, edited.cue);
  assert.equal(view.tip, edited.tip);
  assert.equal(view.steps[0], edited.steps[0]);
  for (const v of view.variants ?? []) {
    assert.equal(v.target, "My own target");
    assert.equal(v.label, "My label");
  }
  // Matching another drill's authored text is not sufficient: the ID and field must match.
  assert.equal(
    presentDrill({ ...original, cue: drills[1].cue }, "es").cue,
    drills[1].cue,
  );
});

test("every authored self-check translates without changing supplied custom prompts", () => {
  assert.equal(Object.keys(drillInstructions).length, 100);
  for (const [id, prompt] of Object.entries(drillInstructions)) {
    const before = JSON.stringify(prompt);
    const translated = presentDrillInstruction(id, prompt, "es")!;
    verifyCopy(prompt.watch, translated.watch, `${id}.watch`);
    verifyCopy(prompt.mistake, translated.mistake, `${id}.mistake`);
    assert.equal(presentDrillInstruction(id, prompt, "en"), prompt);
    const custom = { watch: "Custom observation", mistake: "Custom reminder" };
    assert.deepEqual(presentDrillInstruction(id, custom, "es"), custom);
    assert.equal(JSON.stringify(prompt), before);
  }
  assert.equal(presentDrillInstruction("missing", undefined, "es"), undefined);
});

test("every movement caption translates while diagram geometry stays exact", () => {
  assert.equal(Object.keys(drillMovements).length, 38);
  for (const [id, movement] of Object.entries(drillMovements)) {
    const translated = presentDrillMovement(id, movement, "es")!;
    verifyCopy(movement.caption, translated.caption, id);
    assert.deepEqual({ ...translated, caption: movement.caption }, movement);
    assert.equal(presentDrillMovement(id, movement, "en"), movement);
    const custom = { ...movement, caption: "My diagram" };
    assert.equal(presentDrillMovement(id, custom, "es"), custom);
  }
});

test("keeper safety and timed rest remain explicit in Spanish", () => {
  const hold = presentDrill(keeperDrills[0], "es");
  assert.match(hold.steps[1], /solo hasta la altura de la cara/);
  assert.match(hold.steps[2], /ambos pies en el suelo; sin saltos ni estiradas/);
  assert.match(hold.tip, /Detente si el balón o la superficie resbalan/);
  assert.match(
    hold.variants![0].target,
    /hasta 20 segundos.*descansa 20 segundos.*descansos forman parte del bloque/,
  );
  const roll = presentDrill(keeperDrills[1], "es");
  assert.match(roll.steps[2], /cuando esté parado/);
  assert.match(roll.tip, /Sin tiros, choques ni estiradas/);
});

test("paced Spanish targets reuse domain totals for every stage and partial-round boundary", () => {
  for (const drill of catalog) {
    for (const variant of drill.variants ?? []) {
      const selected = { ...drill, ...variant };
      for (const duration of [1, 29, 30, 44, 45, 46, 75, 90, 180, 2400, 0, Number.NaN]) {
        const english = drillTarget(variant.target, duration)!;
        const spanish = presentDrillTarget(selected, variant.target, duration, "es")!;
        verifyCopy(english, spanish, `${drill.id}/${variant.difficulty}/${duration}`);
        assert.equal(
          presentDrillTarget(selected, variant.target, duration, "en"),
          english,
        );
      }
      const edited = "My own target: 4 passes per block.";
      assert.equal(
        presentDrillTarget(selected, edited, 90, "es"),
        drillTarget(edited, 90),
      );
      assert.equal(
        presentDrillTarget({ ...selected, id: "custom" }, variant.target, 90, "es"),
        drillTarget(variant.target, 90),
      );
      assert.equal(
        presentDrillTarget({ ...selected, version: 999 }, variant.target, 90, "es"),
        drillTarget(variant.target, 90),
      );
    }
  }
  assert.equal(presentDrillTarget(catalog[0], undefined, 90, "es"), undefined);
});

test("runtime weekly guidance and all selected stage steps are localized together without modifying snapshots", async () => {
  const { trainingPrograms } = await import("../src/domain/trainingProgram");
  for (const program of trainingPrograms)
    for (const [index, week] of program.weeks.entries()) {
      const base = catalog.find((d) => d.id === week.ids[0])!;
      const stage = base.variants![1];
      const line = `Program week ${index + 1}: ${week.rule}`;
      const snapshot = { ...base, ...stage, steps: [...stage.steps, line] };
      const before = JSON.stringify(snapshot);
      const rendered = presentDrill(snapshot, "es");
      assert.match(rendered.steps.at(-1)!, /^Semana/);
      assert.ok(rendered.steps.slice(0, -1).every((step, i) => step !== stage.steps[i]));
      assert.equal(JSON.stringify(snapshot), before);
      const privateLine = {
        ...snapshot,
        steps: [...stage.steps, "My private program note"],
      };
      assert.equal(
        presentDrill(privateLine, "es").steps.at(-1),
        "My private program note",
      );
    }
});
