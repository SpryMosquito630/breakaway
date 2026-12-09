import { drills } from "../data/drills";
import { drillInstructions, type DrillInstruction } from "../data/drill-instruction";
import { drillMovements, type Movement } from "../data/drill-movements";
import type { Drill } from "../domain/model";
import { drillTarget } from "../domain/targets";
import { keeperDrills } from "../domain/training";
import type { Locale } from "./catalog";
import { presentProgramRuleLine } from "./presentProgram";
import {
  drillContentEs,
  drillInstructionsEs,
  drillMovementCaptionsEs,
} from "./drillContent.es";

const authoredById = new Map([...drills, ...keeperDrills].map((d) => [d.id, d]));
const translate = (value: string, expected: string | undefined) =>
  value === expected ? (drillContentEs[value] ?? value) : value;
const translateSteps = (steps: string[], expected: string[] | undefined) =>
  steps.map((step, index) =>
    index < (expected?.length ?? 0)
      ? translate(step, expected?.[index])
      : presentProgramRuleLine(step, "es"),
  );

/** Render-only copy. Never pass this object to storage, snapshots, or planning.
 * ID, revision, stage and exact authored field matches protect custom and frozen copy.
 * Missing/stale translations deliberately retain the original text.
 */
export function presentDrill(drill: Drill, locale: Locale): Drill {
  if (locale !== "es") return drill;
  const authored = authoredById.get(drill.id);
  if (!authored || (drill.version ?? 1) !== (authored.version ?? 1)) return drill;
  const selected =
    drill.difficulty == null
      ? undefined
      : authored.variants?.find((v) => v.difficulty === drill.difficulty);
  // Base catalog steps are also valid when a default difficulty is attached without adapting.
  const expectedSteps =
    selected &&
    (drill.steps.length === selected.steps.length ||
      drill.steps.length === selected.steps.length + 1)
      ? selected.steps
      : authored.steps;
  const result = {
    ...drill,
    name: translate(drill.name, authored.name),
    cue: translate(drill.cue, selected?.cue ?? authored.cue),
    steps: translateSteps(drill.steps, expectedSteps),
    tip: translate(drill.tip, selected?.tip ?? authored.tip),
    variants: drill.variants?.map((variant) => {
      const expected = authored.variants?.find(
        (v) => v.difficulty === variant.difficulty,
      );
      if (!expected) return variant;
      return {
        ...variant,
        label: translate(variant.label, expected.label),
        target: translate(variant.target, expected.target),
        cue: translate(variant.cue, expected.cue),
        steps: translateSteps(variant.steps, expected.steps),
        tip: translate(variant.tip, expected.tip),
      };
    }),
  };
  // adaptDrill spreads a variant's target/label onto the render object even though
  // these fields are absent from the historical Drill type.
  const extended = result as Drill & { target?: string; label?: string };
  if (extended.target !== undefined)
    extended.target = translate(extended.target, selected?.target);
  if (extended.label !== undefined)
    extended.label = translate(extended.label, selected?.label);
  return result;
}

/** Translate only supplied authored prompts; future/custom prompts stay verbatim. */
export function presentDrillInstruction(
  id: string,
  instruction: DrillInstruction | undefined,
  locale: Locale,
): DrillInstruction | undefined {
  if (
    locale !== "es" ||
    !instruction ||
    !Object.prototype.hasOwnProperty.call(drillInstructionsEs, id)
  )
    return instruction;
  const authored = drillInstructions[id];
  const spanish = drillInstructionsEs[id as keyof typeof drillInstructionsEs];
  return {
    watch: instruction.watch === authored?.watch ? spanish.watch : instruction.watch,
    mistake:
      instruction.mistake === authored?.mistake ? spanish.mistake : instruction.mistake,
  };
}

/** Paths and equipment retain their canonical values; only the caption is presented. */
export function presentDrillMovement(
  id: string,
  movement: Movement | undefined,
  locale: Locale,
): Movement | undefined {
  if (
    locale !== "es" ||
    !movement ||
    !Object.prototype.hasOwnProperty.call(drillMovementCaptionsEs, id)
  )
    return movement;
  return movement.caption === drillMovements[id]?.caption
    ? {
        ...movement,
        caption: drillMovementCaptionsEs[id as keyof typeof drillMovementCaptionsEs],
      }
    : movement;
}

/** Present domain-generated pacing only after the raw authored target passes its guard.
 * Reuse the domain result's counts and elapsed label so display cannot change pacing.
 */
export function presentDrillTarget(
  drill: Drill,
  rawTarget: string | undefined,
  durationSeconds: number,
  locale: Locale,
): string | undefined {
  const displayed = drillTarget(rawTarget, durationSeconds);
  if (locale !== "es" || !rawTarget) return displayed;
  const authored = authoredById.get(drill.id);
  if (!authored || (drill.version ?? 1) !== (authored.version ?? 1)) return displayed;
  const expected = authored.variants?.find(
    (v) => v.difficulty === (drill.difficulty ?? 1),
  );
  if (rawTarget !== expected?.target) return displayed;
  const spanish = drillContentEs[rawTarget];
  if (!spanish) return displayed;
  if (displayed === rawTarget) return spanish;
  const pacing = displayed?.match(
    /^(\d+)s practice \/ (\d+)s rest\. Aim for (\d+) (.+?) each work round(?:; up to (\d+) over ([\d:]+))?\.(.*)$/,
  );
  const translated = spanish.match(
    /^(\d+) (.+?) por ronda de (\d+) segundos de práctica\. Descansa (\d+) segundos después de cada ronda\.(.*)$/,
  );
  if (!pacing || !translated) return displayed;
  const [, work, rest, repetitions, , total, duration] = pacing;
  const [, expectedRepetitions, unit, expectedWork, expectedRest, guidance] = translated;
  if (
    work !== expectedWork ||
    rest !== expectedRest ||
    repetitions !== expectedRepetitions
  )
    return displayed;
  return `${work}s de práctica / ${rest}s de descanso. Intenta hacer ${repetitions} ${unit} por ronda${total ? `; hasta ${total} en ${duration}` : ""}.${guidance}`;
}
