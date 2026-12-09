import type { Goal, Position } from "../../domain/model";
export type Copy = readonly [en: string, es: string];
export type CatalogSource = {
  publisher: string;
  title: string;
  url: string;
  principle: string;
};
/** Original individual/pair practices, informed by principles rather than copied routines. */
export type ExpansionDefinition = {
  id: string;
  name: Copy;
  skill: Goal;
  gear: ("markers" | "wall" | "partner")[];
  space: "Small space" | "Open space";
  level: "New to training" | "Some experience";
  recommendedPositions?: readonly Position[];
  cue: Copy;
  steps: Copy[];
  tip: Copy;
  tasks: [Copy, Copy, Copy];
  work: number;
  rest: number;
  counts: [number, number, number];
  unit: Copy;
  watch: Copy;
  mistake: Copy;
  source: CatalogSource;
  /** Explains the new learning problem, not just a change of foot/distance. */
  distinction: string;
  /** Practical scope for minors and initial skill selection; no performance benchmark. */
  development: string;
  diagram?: {
    path: string;
    footPath?: string;
    caption: Copy;
    equipment?: "wall" | "partner" | "gate" | "slalom";
  };
};
