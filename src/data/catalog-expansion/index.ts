import type { Drill } from "../../domain/model";
import type { Movement } from "../drill-movements";
import { receivingDribblingDefinitions } from "./receiving-dribbling";
import { passingDefinitions } from "./passing";
import { finishingDefinitions } from "./finishing";
import { weakerFootDefinitions } from "./weaker-foot";
import { supportDefinitions } from "./defense-fitness-keeper";
import type { Copy } from "./types";
import { professionalDrillReferences } from "../drill-professional-references";

/** Append-only authored content. Legacy IDs, revisions and saved snapshots are unchanged. */
export const expansionDefinitions = [
  ...receivingDribblingDefinitions,
  ...passingDefinitions,
  ...finishingDefinitions,
  ...weakerFootDefinitions,
  ...supportDefinitions,
];
const translations: Record<string, string> = {};
const text = ([en, es]: Copy) => {
  translations[en] = es;
  return en;
};
export const expandedDrills: Drill[] = expansionDefinitions.map((d) => {
  const steps = d.steps.map(text);
  const cue = text(d.cue);
  const tip = text(d.tip);
  return {
    id: d.id,
    name: text(d.name),
    skill: d.skill,
    gear: [...d.gear],
    space: d.space,
    level: d.level,
    ...(d.recommendedPositions ? { recommendedPositions: d.recommendedPositions } : {}),
    version: 4,
    difficulty: 1,
    cue,
    steps,
    tip,
    variants: ([1, 2, 3] as const).map((difficulty, i) => ({
      difficulty,
      label: ["Easier", "Build", "Harder"][i],
      target: text([
        `${d.counts[i]} ${d.unit[0]} per ${d.work}-second work round. Rest ${d.rest} seconds after each round. Slow down or rest sooner whenever control slips.`,
        `${d.counts[i]} ${d.unit[1]} por ronda de ${d.work} segundos de práctica. Descansa ${d.rest} segundos después de cada ronda. Baja el ritmo o descansa antes si pierdes el control.`,
      ]),
      cue,
      steps: [
        ...steps,
        text([
          `Practice for up to ${d.work} seconds, then rest for ${d.rest} seconds. Reset as the movement needs; the block timer includes rests.`,
          `Practica hasta ${d.work} segundos y después descansa ${d.rest} segundos. Vuelve a colocarte cuando lo requiera el movimiento; el temporizador del bloque incluye los descansos.`,
        ]),
        text(d.tasks[i]),
      ],
      tip,
    })),
  };
});
export const expansionDrillContentEs: Readonly<Record<string, string>> = translations;
export const expansionDrillInstructions = Object.fromEntries(
  expansionDefinitions.map((d) => [d.id, { watch: d.watch[0], mistake: d.mistake[0] }]),
);
export const expansionDrillInstructionsEs = Object.fromEntries(
  expansionDefinitions.map((d) => [d.id, { watch: d.watch[1], mistake: d.mistake[1] }]),
);
export const expansionDrillNames = Object.fromEntries(
  expansionDefinitions.map((d) => [d.id, { en: d.name[0], es: d.name[1] }]),
);
export const expansionDrillMovements: Record<string, Movement> = Object.fromEntries(
  expansionDefinitions.flatMap((d) =>
    d.diagram ? [[d.id, { ...d.diagram, caption: d.diagram.caption[0] }]] : [],
  ),
);
export const expansionMovementCaptionsEs = Object.fromEntries(
  expansionDefinitions.flatMap((d) => (d.diagram ? [[d.id, d.diagram.caption[1]]] : [])),
);
/** Auditable coaching sources only. Research is not full-routine verification or media permission. */
export const expansionDrillReferences = Object.fromEntries(
  expansionDefinitions.map((d) => [
    d.id,
    {
      ...d.source,
      reviewedOn: "2026-12-01",
      adaptation:
        "Original app-authored adaptation; setup, work/rest, counts and stages are not source-published routines or official approval.",
      distinction: d.distinction,
      development: d.development,
      video: professionalDrillReferences[d.id]
        ? ("online-core-action-reference" as const)
        : ("unavailable" as const),
      offlineVideo: "unavailable" as const,
      fullRoutineVideo: "unavailable" as const,
      photograph: "unavailable" as const,
      fullRoutineVerified: false as const,
      physicalCoachingTrial: false as const,
    },
  ]),
);
