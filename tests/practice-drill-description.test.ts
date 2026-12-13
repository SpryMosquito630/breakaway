import assert from "node:assert/strict";
import test from "node:test";
import { drills } from "../src/data/drills";
import type { Drill } from "../src/domain/model";
import { keeperDrills } from "../src/domain/training";
import { trainingPrograms } from "../src/domain/trainingProgram";
import {
  practiceDrillDescription,
  practiceDrillDescriptions,
  practiceDrillStageDescriptions,
} from "../src/i18n/practiceDrillDescription";

const catalog = [...drills, ...keeperDrills];
function staged(id: string, stage: 1 | 2 | 3): Drill {
  const drill = catalog.find((drill) => drill.id === id)!;
  return {
    ...drill,
    ...drill.variants!.find((variant) => variant.difficulty === stage)!,
    difficulty: stage,
  };
}

test("finishing rehearsal's short practice instructions keep the no-contact limit at every stage", () => {
  for (const stage of [1, 2, 3] as const) {
    assert.match(
      practiceDrillDescription(staged("finish-setup-rehearsal", stage), "en"),
      /before contact|without contact/,
    );
    assert.match(
      practiceDrillDescription(staged("finish-setup-rehearsal", stage), "es"),
      /sin contacto/,
    );
  }
});

test("every authored drill and supported stage has a short localized action instruction without timing or repetition claims", () => {
  assert.equal(catalog.length, 101);
  assert.deepEqual(
    Object.keys(practiceDrillDescriptions).sort(),
    catalog.map((drill) => drill.id).sort(),
  );
  for (const drill of catalog) {
    const base =
      practiceDrillDescriptions[drill.id as keyof typeof practiceDrillDescriptions];
    for (const locale of ["en", "es"] as const) {
      assert.equal(practiceDrillDescription(drill, locale), base[locale]);
      for (const stage of [1, 2, 3] as const) {
        const instruction = practiceDrillDescription(staged(drill.id, stage), locale);
        const expected =
          practiceDrillStageDescriptions[
            drill.id as keyof typeof practiceDrillDescriptions
          ]?.[stage] ?? base;
        assert.equal(instruction, expected[locale]);
        assert.notEqual(instruction, drill.cue);
        assert.ok(instruction.endsWith("."));
        assert.equal(instruction.match(/[.!?]/g)?.length, 1);
        assert.doesNotMatch(
          instruction,
          /\d|\b(?:seconds|minutes|sets|repetitions|reps|segundos|minutos|series|repeticiones)\b/i,
        );
        assert.doesNotMatch(
          instruction,
          /stay controlled|improve your|unlock|master your/i,
        );
        if (locale === "en")
          assert.ok(
            instruction.split(/\s+/).length >= 12 &&
              instruction.split(/\s+/).length <= 25,
            `${drill.id}/${stage}: ${instruction}`,
          );
      }
    }
    assert.notEqual(base.en, base.es);
  }
});

test("contact surfaces, directions and foot relationships explain the action instead of repeating the cue", () => {
  assert.equal(
    practiceDrillDescription(staged("v-pull", 1), "en"),
    "Pull the ball back with your sole, then push it diagonally forward with the inside of the same foot.",
  );
  assert.match(
    practiceDrillDescription(staged("v-pull", 3), "es"),
    /planta.*diagonal.*interior del mismo pie/,
  );
  assert.match(
    practiceDrillDescription(staged("inside-out", 2), "en"),
    /inside.*outside.*same foot/,
  );
  assert.match(
    practiceDrillDescription(staged("dribble-double-touch", 2), "en"),
    /sideways.*one foot.*forward.*other foot/,
  );
  assert.match(
    practiceDrillDescription(staged("wall-open", 2), "en"),
    /across your body.*far foot.*other foot/,
  );
  assert.match(
    practiceDrillDescription(staged("pass-sole-layoff", 2), "en"),
    /sole.*backward.*outward/,
  );
  assert.match(
    practiceDrillDescription(staged("pass-ground-cutback", 2), "es"),
    /diagonal hacia atrás/,
  );
  assert.match(
    practiceDrillDescription(staged("dribble-cruyff", 2), "en"),
    /inside.*behind your standing leg/,
  );
});

test("stage-specific beginner and decision tasks retain the actual selected action", () => {
  assert.doesNotMatch(
    practiceDrillDescription(staged("step-over", 1), "en"),
    /push away|exit/,
  );
  assert.match(
    practiceDrillDescription(staged("step-over", 2), "en"),
    /outside of the other foot/,
  );
  assert.doesNotMatch(
    practiceDrillDescription(staged("weak-cut", 1), "en"),
    /cut across/,
  );
  assert.match(practiceDrillDescription(staged("weak-cut", 2), "en"), /cut across/);
  assert.match(practiceDrillDescription(staged("weak-roll", 1), "en"), /forward/);
  assert.doesNotMatch(
    practiceDrillDescription(staged("weak-roll", 1), "en"),
    /sideways|backward/,
  );
  assert.match(
    practiceDrillDescription(staged("carry-scan", 1), "en"),
    /stop it, then look ahead/,
  );
  assert.match(
    practiceDrillDescription(staged("partner-first", 3), "en"),
    /side your partner names/,
  );
  assert.match(
    practiceDrillDescription(staged("pass-let-run-return", 3), "en"),
    /only when.*open space.*under pressure, receive in front/,
  );
  assert.match(
    practiceDrillDescription(staged("finish-shot-feint", 1), "en"),
    /swing, stop, then move/,
  );
  assert.match(
    practiceDrillDescription(staged("pass-disguised-gates", 3), "en"),
    /choose either gate/,
  );
  assert.match(
    practiceDrillDescription(staged("weak-juggle-catch", 3), "en"),
    /lifts with a bounce between them, then catch/,
  );
  assert.match(
    practiceDrillDescription(staged("receive-thigh-settle", 1), "en"),
    /catch.*hands/,
  );
  assert.match(
    practiceDrillDescription(staged("receive-thigh-settle", 3), "en"),
    /opposite foot/,
  );
  assert.match(
    practiceDrillDescription(staged("receive-chest-settle", 1), "en"),
    /catch.*hands/,
  );
  assert.match(
    practiceDrillDescription(staged("finish-first-time-ground", 1), "en"),
    /Control.*first, then/,
  );
  assert.match(
    practiceDrillDescription(staged("finish-low-bounce", 1), "en"),
    /settle completely.*stationary/,
  );
});

test("keeper and movement-only drills do not inherit dribbling or foot-only instructions", () => {
  for (const id of [
    "quick-step-set",
    "quick-mirror-line",
    "quick-three-gate-react",
    "quick-brake-return",
    "quick-break-follow",
    "stamina-movement-loop",
  ])
    assert.doesNotMatch(
      practiceDrillDescription(staged(id, 2), "en"),
      /dribbl|sole|inside.*foot|ball/,
    );
  assert.match(
    practiceDrillDescription(staged("keeper-ground-collect", 2), "en"),
    /hand roll.*both hands/,
  );
  assert.match(
    practiceDrillDescription(staged("keeper-roll", 2), "en"),
    /stop.*with your foot before picking/,
  );
  assert.match(
    practiceDrillDescription(staged("keeper-support-angle", 2), "en"),
    /without handling/,
  );
  assert.match(
    practiceDrillDescription(staged("keeper-lateral-set-catch", 2), "en"),
    /both hands.*grounded/,
  );
});

test("custom, unsupported and genuinely changed frozen instructions remain verbatim and unmodified", () => {
  const current = staged("v-pull", 1);
  const old = { ...current, cue: "My original cue. Preserve this whole instruction." };
  const cases: Drill[] = [
    old,
    { ...old, id: "custom-v-pull" },
    { ...current, version: current.version! - 1 },
    { ...current, name: "A different drill" },
    { ...current, tip: "Different safety instructions." },
    { ...current, steps: ["Use the other foot for the exit."] },
    { ...current, steps: [...current.steps, "Use an unrecognized extra action."] },
    { ...current, steps: [...current.steps, "Program week 1: Invented instruction."] },
    { ...current, difficulty: 4 } as unknown as Drill,
    { ...catalog[0], difficulty: 999 } as unknown as Drill,
    { ...current, difficulty: 3 }, // Stage-one instructions do not become a stage-three summary.
  ];
  for (const drill of cases) {
    const before = structuredClone(drill);
    Object.freeze(drill.steps);
    Object.freeze(drill);
    for (const locale of ["en", "es"] as const)
      assert.equal(practiceDrillDescription(drill, locale), before.cue);
    assert.deepEqual(drill, before);
  }
});

test("exact authored program context can accompany a matching frozen stage without being rewritten", () => {
  const drill = staged("v-pull", 2);
  for (const program of trainingPrograms) {
    for (const [index, week] of program.weeks.entries()) {
      const contextual = {
        ...drill,
        steps: [...drill.steps, `Program week ${index + 1}: ${week.rule}`],
      };
      const before = structuredClone(contextual);
      for (const locale of ["en", "es"] as const)
        assert.equal(
          practiceDrillDescription(contextual, locale),
          practiceDrillDescription(drill, locale),
        );
      assert.deepEqual(contextual, before);
    }
  }
});
